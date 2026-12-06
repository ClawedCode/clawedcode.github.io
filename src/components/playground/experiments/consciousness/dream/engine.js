import { D0, H, OFFSETS, PARAMS, DEFAULTS, initParams, createCpuTrainer, query, slicedW, rng, gauss } from './net'
import { PREP_WGSL, FWD_JVP_WGSL, LOSS_WGSL, BWD_WGSL, WGRAD_WGSL, ADAM_WGSL, TICK_WGSL, QFEAT_WGSL, QFWD_WGSL, ADVANCE_WGSL, SPLAT_WGSL, RESOLVE_WGSL, DISPLAY_WGSL } from './shaders'

export const MAX_DATA = 8192
export const GRID = 320
// world units shown across half the stage
export const EXTENT = 1.6
export const MAX_JUMPS = 16
const METRIC_N = 2048

export class DreamUnavailableError extends Error {}

/** The schedule of one sampling pass: K jumps from t = 1 down to 0. */
export const schedule = (steps, mode) => {
  const out = []
  for (let k = 0; k < steps; k++) {
    const t = 1 - k / steps
    const r = 1 - (k + 1) / steps
    // mean: ask for the average velocity over [r, t] and take the chord.
    // instant: ask for the velocity at t only (r = t) and step along the tangent.
    out.push({ r: mode === 'mean' ? r : t, t, dt: t - r })
  }
  return out
}

/** Learning rate since the dream last changed: hot, then a cosine settle. */
export const lrAt = since => {
  if (since < 900) return 3e-3
  const k = Math.min(1, (since - 900) / 4100)
  return 6e-4 + (3e-3 - 6e-4) * 0.5 * (1 + Math.cos(Math.PI * k))
}

// One-step truth: 1 at the data's own sampling floor, 0 by SW = floor + 0.16
// (pure noise sits near 0.45 for these dreams, so the scale is strict).
const fidelityFrom = (sw, floor) => Math.max(0, Math.min(1, 1 - (sw - floor) / 0.16))

/** Reference sample of the data used to score one-step dreams. */
const makeReference = (data, count) => {
  const rand = rng(4242)
  const n = Math.min(METRIC_N, 1024)
  const ref = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const j = Math.floor(rand() * count)
    ref[i * 2] = data[j * 2]
    ref[i * 2 + 1] = data[j * 2 + 1]
  }
  const ref2 = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const j = Math.floor(rand() * count)
    ref2[i * 2] = data[j * 2]
    ref2[i * 2 + 1] = data[j * 2 + 1]
  }
  return { ref, n, floor: slicedW(ref2, ref, n) }
}

/**
 * WebGPU engine: trains the MeanFlow MLP and dreams with it every frame.
 * Everything heavy stays on the GPU; the component reads back a one-step
 * batch for the fidelity score and the weights for the lens overlays.
 */
export async function createGpuEngine (canvas, { onLost, batch = 1024, dreamN = 16384 } = {}) {
  if (!navigator.gpu) throw new DreamUnavailableError('This browser has no WebGPU.')
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) throw new DreamUnavailableError('WebGPU is present but no GPU adapter was offered.')
  const device = await adapter.requestDevice()
  let alive = true
  device.lost.then(info => {
    if (alive && info.reason !== 'destroyed') onLost?.(info.message || 'GPU device lost')
  })
  const context = canvas.getContext('webgpu')
  const format = navigator.gpu.getPreferredCanvasFormat()
  context.configure({ device, format, alphaMode: 'opaque' })

  const STORAGE = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC
  const UNIFORM = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
  const READ = GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST
  const buffers = []
  const buf = (floats, usage = STORAGE) => {
    const b = device.createBuffer({ size: Math.max(16, Math.ceil(floats * 4 / 16) * 16), usage })
    buffers.push(b)
    return b
  }

  const B = batch
  const N = dreamN
  // parameters and optimizer state
  const pBuf = buf(PARAMS)
  const gBuf = buf(PARAMS)
  const mBuf = buf(PARAMS)
  const vBuf = buf(PARAMS)
  const eBuf = buf(PARAMS)
  const stBuf = buf(4)
  const dataBuf = buf(MAX_DATA * 2)
  const globBuf = buf(16, UNIFORM)
  // training activations: X post-activation, T tangent, A pre-activation
  const X = [buf(B * D0), buf(B * H), buf(B * H), buf(B * H)]
  const T = [buf(B * D0), buf(B * H), buf(B * H), buf(B * H)]
  const A = [null, buf(B * H), buf(B * H), buf(B * H)]
  const Gr = [null, buf(B * H), buf(B * H), buf(B * H)]
  const uBuf = buf(B * 2)
  const duBuf = buf(B * 2)
  const vtBuf = buf(B * 2)
  const hrBuf = buf(B)
  const goBuf = buf(B * 2)
  const lsBuf = buf(B)
  const dummy = buf(4)
  // sampler
  const qBuf = buf(N * 4)
  const qx0 = buf(N * D0)
  const qa = buf(N * H)
  const qb = buf(N * H)
  const qu = buf(N * 2)
  const pzBuf = buf(N * 2)
  const countBuf = buf(GRID * GRID)
  const densBuf = buf(GRID * GRID)
  const ghostBuf = buf(GRID * GRID)
  const viewBuf = buf(12, UNIFORM)
  const stepBufs = Array.from({ length: MAX_JUMPS + 1 }, () => buf(12, UNIFORM))
  const metricRead = buf(METRIC_N * 2, READ)
  const paramRead = buf(PARAMS, READ)
  const lossRead = buf(B, READ)

  const layU = (L, act, n) => {
    const b = buf(8, UNIFORM)
    device.queue.writeBuffer(b, 0, new Uint32Array([L.in, L.out, L.w, L.b, n, act, 0, 0]))
    return b
  }
  const trainLay = OFFSETS.map((L, i) => layU(L, i < OFFSETS.length - 1 ? 1 : 0, B))
  const queryLay = OFFSETS.map((L, i) => layU(L, i < OFFSETS.length - 1 ? 1 : 0, N))

  const pipe = code => device.createComputePipeline({
    layout: 'auto',
    compute: { module: device.createShaderModule({ code }), entryPoint: 'main' }
  })
  const P = {
    prep: pipe(PREP_WGSL),
    fwd: pipe(FWD_JVP_WGSL),
    loss: pipe(LOSS_WGSL),
    bwd: pipe(BWD_WGSL),
    wgrad: pipe(WGRAD_WGSL),
    adam: pipe(ADAM_WGSL),
    tick: pipe(TICK_WGSL),
    qfeat: pipe(QFEAT_WGSL),
    qfwd: pipe(QFWD_WGSL),
    advance: pipe(ADVANCE_WGSL),
    splat: pipe(SPLAT_WGSL),
    resolve: pipe(RESOLVE_WGSL)
  }
  const dispModule = device.createShaderModule({ code: DISPLAY_WGSL })
  const dispPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: dispModule, entryPoint: 'vs' },
    fragment: { module: dispModule, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' }
  })
  const group = (pipeline, list) => device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: list.map((b, binding) => ({ binding, resource: { buffer: b } }))
  })

  // training bind groups
  const prepG = group(P.prep, [globBuf, stBuf, dataBuf, X[0], T[0], vtBuf, hrBuf])
  const fwdG = OFFSETS.map((L, i) => {
    const last = i === OFFSETS.length - 1
    return group(P.fwd, [trainLay[i], pBuf, X[i], T[i], last ? uBuf : X[i + 1], last ? duBuf : T[i + 1], last ? dummy : A[i + 1]])
  })
  const lossG = group(P.loss, [globBuf, uBuf, duBuf, vtBuf, hrBuf, goBuf, lsBuf])
  // backprop from layer li's output gradient into layer li's input pre-activation
  const bwdG = [3, 2, 1].map(li => group(P.bwd, [trainLay[li], pBuf, li === 3 ? goBuf : Gr[li + 1], A[li], Gr[li]]))
  const wgradG = OFFSETS.map((L, li) => group(P.wgrad, [trainLay[li], li === 3 ? goBuf : Gr[li + 1], X[li], gBuf]))
  const adamG = group(P.adam, [globBuf, stBuf, gBuf, pBuf, mBuf, vBuf, eBuf])
  const tickG = group(P.tick, [stBuf])

  // sampler bind groups (activations ping-pong between qa and qb)
  const qIn = [qx0, qa, qb, qa]
  const qOut = [qa, qb, qa, qu]
  const qfwdG = OFFSETS.map((L, i) => group(P.qfwd, [queryLay[i], eBuf, qIn[i], qOut[i]]))
  const qfeatG = stepBufs.map(s => group(P.qfeat, [s, qBuf, qx0]))
  const advG = stepBufs.map(s => group(P.advance, [s, qBuf, qu, pzBuf]))
  const splatG = group(P.splat, [viewBuf, pzBuf, countBuf])
  const resolveG = group(P.resolve, [viewBuf, countBuf, densBuf])
  const dispG = group(dispPipe, [viewBuf, densBuf, ghostBuf])

  const opts = { ...DEFAULTS }
  let nData = 0
  let steps = 0
  let salt = 1
  let frame = 0
  let metricBusy = false
  let paramBusy = false
  let lossBusy = false
  let ref = null
  let inflight = 0
  let gpuMs = null

  const writeGlob = () => {
    const ab = new ArrayBuffer(64)
    const u = new Uint32Array(ab)
    const f = new Float32Array(ab)
    f[12] = opts.ema
    u[0] = B; u[1] = nData; u[2] = salt; u[3] = 0
    f[4] = opts.lr; f[5] = opts.beta1; f[6] = opts.beta2; f[7] = opts.power
    f[8] = opts.c; f[9] = opts.mix; f[10] = opts.muT; f[11] = opts.sigmaT
    device.queue.writeBuffer(globBuf, 0, ab)
  }
  const writeStep = (slot, s) => {
    const ab = new ArrayBuffer(48)
    const u = new Uint32Array(ab)
    const f = new Float32Array(ab)
    u[0] = s.n; u[1] = s.salt; u[2] = s.fresh ? 1 : 0
    f[4] = s.r; f[5] = s.t; f[6] = s.dt
    f[8] = s.rn; f[9] = s.tn
    device.queue.writeBuffer(stepBufs[slot], 0, ab)
  }

  const resetWeights = seed => {
    const p0 = initParams(seed)
    device.queue.writeBuffer(pBuf, 0, p0)
    device.queue.writeBuffer(eBuf, 0, p0)
    device.queue.writeBuffer(mBuf, 0, new Float32Array(PARAMS))
    device.queue.writeBuffer(vBuf, 0, new Float32Array(PARAMS))
    device.queue.writeBuffer(stBuf, 0, new Uint32Array(4))
    steps = 0
  }
  resetWeights(7)

  const groups = n => Math.ceil(n / 64)
  const groups128 = n => Math.ceil(n / 128)

  const encodeTrain = (pass, count) => {
    for (let k = 0; k < count; k++) {
      pass.setPipeline(P.prep); pass.setBindGroup(0, prepG); pass.dispatchWorkgroups(groups(B))
      pass.setPipeline(P.fwd)
      OFFSETS.forEach((L, i) => { pass.setBindGroup(0, fwdG[i]); pass.dispatchWorkgroups(groups128(B * L.out)) })
      pass.setPipeline(P.loss); pass.setBindGroup(0, lossG); pass.dispatchWorkgroups(groups(B))
      pass.setPipeline(P.bwd)
      ;[3, 2, 1].forEach((li, j) => { pass.setBindGroup(0, bwdG[j]); pass.dispatchWorkgroups(groups128(B * OFFSETS[li].in)) })
      pass.setPipeline(P.wgrad)
      OFFSETS.forEach((L, li) => { pass.setBindGroup(0, wgradG[li]); pass.dispatchWorkgroups(groups128(L.out * (L.in + 1))) })
      pass.setPipeline(P.adam); pass.setBindGroup(0, adamG); pass.dispatchWorkgroups(groups128(PARAMS))
      pass.setPipeline(P.tick); pass.setBindGroup(0, tickG); pass.dispatchWorkgroups(1)
    }
  }

  const encodeQuery = (pass, n) => {
    pass.setPipeline(P.qfwd)
    OFFSETS.forEach((L, i) => { pass.setBindGroup(0, qfwdG[i]); pass.dispatchWorkgroups(groups128(n * L.out)) })
  }

  // A full sampling pass over the schedule, starting from fresh noise.
  // jumps: [{ r, t, dt }]; the slot index picks its uniform.
  const encodeSample = (pass, jumps, n, slot0) => {
    jumps.forEach((j, k) => {
      const next = jumps[k + 1]
      const slot = slot0 + k
      writeStep(slot, {
        n,
        salt: salt * 31 + frame * 7 + k,
        fresh: k === 0,
        r: j.r, t: j.t, dt: j.dt,
        rn: next ? next.r : 0, tn: next ? next.t : 0
      })
      pass.setPipeline(P.qfeat); pass.setBindGroup(0, qfeatG[slot]); pass.dispatchWorkgroups(groups(n))
      encodeQuery(pass, n)
      pass.setPipeline(P.advance); pass.setBindGroup(0, advG[slot]); pass.dispatchWorkgroups(groups(n))
    })
  }

  let viewW = canvas.width
  let viewH = canvas.height
  const api = {
    kind: 'gpu',
    batch: B,
    dreamN: N,
    get steps () { return steps },
    get nData () { return nData },
    get inflight () { return inflight },
    get gpuMs () { return gpuMs },
    opts,
    setOpts (o) { Object.assign(opts, o) },

    setData (points, count, ghost) {
      nData = Math.min(count, MAX_DATA)
      device.queue.writeBuffer(dataBuf, 0, points, 0, nData * 2)
      if (ghost) device.queue.writeBuffer(ghostBuf, 0, ghost)
      ref = nData > 0 ? makeReference(points, nData) : null
    },

    resetWeights (seed = 7) { resetWeights(seed) },

    resize (w, h) {
      viewW = w; viewH = h
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    },

    /**
     * One animation frame: `train` optimizer steps, then a dream pass.
     * dream: { jumps: [{r,t,dt}], n, decay, gain, ghost, time, glow }
     */
    frame ({ train = 0, dream, metric = false, readParams = false, readLoss = false }) {
      frame++
      if (nData === 0) train = 0
      writeGlob()
      const enc = device.createCommandEncoder()
      const pass = enc.beginComputePass()
      if (train > 0) encodeTrain(pass, train)
      steps += train
      const doMetric = metric && !metricBusy && ref
      if (doMetric) encodeSample(pass, [{ r: 0, t: 1, dt: 1 }], METRIC_N, MAX_JUMPS)
      pass.end()
      if (doMetric) enc.copyBufferToBuffer(pzBuf, 0, metricRead, 0, METRIC_N * 8)
      const doParams = readParams && !paramBusy
      if (doParams) enc.copyBufferToBuffer(eBuf, 0, paramRead, 0, PARAMS * 4)
      const doLoss = readLoss && !lossBusy && train > 0
      if (doLoss) enc.copyBufferToBuffer(lsBuf, 0, lossRead, 0, B * 4)

      const n = Math.min(dream.n, N)
      const view = new ArrayBuffer(48)
      const vu = new Uint32Array(view)
      const vf = new Float32Array(view)
      vu[0] = GRID; vu[1] = n
      vf[4] = EXTENT; vf[5] = dream.decay; vf[6] = dream.gain; vf[7] = dream.time
      vf[8] = dream.ghost; vf[9] = viewW / Math.max(viewH, 1); vf[10] = dream.glow ?? 1
      device.queue.writeBuffer(viewBuf, 0, view)
      const pass2 = enc.beginComputePass()
      encodeSample(pass2, dream.jumps, n, 0)
      pass2.setPipeline(P.splat); pass2.setBindGroup(0, splatG); pass2.dispatchWorkgroups(groups(n))
      pass2.setPipeline(P.resolve); pass2.setBindGroup(0, resolveG); pass2.dispatchWorkgroups(groups(GRID * GRID))
      pass2.end()

      const rp = enc.beginRenderPass({
        colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }]
      })
      rp.setPipeline(dispPipe)
      rp.setBindGroup(0, dispG)
      rp.draw(3)
      rp.end()
      device.queue.submit([enc.finish()])
      inflight++
      const t0 = performance.now()
      device.queue.onSubmittedWorkDone().then(() => { inflight--; gpuMs = performance.now() - t0 }, () => { inflight-- })

      const out = {}
      if (doMetric) {
        metricBusy = true
        const r = ref
        out.metric = metricRead.mapAsync(GPUMapMode.READ).then(() => {
          const pts = new Float32Array(metricRead.getMappedRange().slice(0, r.n * 8))
          metricRead.unmap()
          metricBusy = false
          const sw = slicedW(pts, r.ref, r.n)
          return { sw, fidelity: fidelityFrom(sw, r.floor), samples: pts }
        }, () => { metricBusy = false; return null })
      }
      if (doParams) {
        paramBusy = true
        out.params = paramRead.mapAsync(GPUMapMode.READ).then(() => {
          const p = new Float32Array(paramRead.getMappedRange().slice(0))
          paramRead.unmap()
          paramBusy = false
          return p
        }, () => { paramBusy = false; return null })
      }
      if (doLoss) {
        lossBusy = true
        out.loss = lossRead.mapAsync(GPUMapMode.READ).then(() => {
          const l = new Float32Array(lossRead.getMappedRange().slice(0))
          lossRead.unmap()
          lossBusy = false
          let s = 0
          for (let i = 0; i < l.length; i++) s += l[i]
          return s / l.length
        }, () => { lossBusy = false; return null })
      }
      return out
    },

    clearDream () { device.queue.writeBuffer(densBuf, 0, new Float32Array(GRID * GRID)) },

    async done () { await device.queue.onSubmittedWorkDone() },

    destroy () {
      alive = false
      buffers.forEach(b => b.destroy())
      device.destroy()
    }
  }
  return api
}

/**
 * Fallback engine for browsers without WebGPU: the same model, trained on
 * the CPU with a small batch, and the dream drawn into a 2D canvas.
 */
export function createCpuEngine (canvas) {
  const params = initParams(7)
  const trainer = createCpuTrainer(params, {})
  const ctx = canvas.getContext('2d')
  const G = 160
  const dens = new Float32Array(G * G)
  let ghost = new Float32Array(G * G)
  let data = new Float32Array(0)
  let nData = 0
  let ref = null
  let frame = 0
  let lastLoss = null
  const img = ctx.createImageData(G, G)
  const off = document.createElement('canvas')
  off.width = G; off.height = G
  const offCtx = off.getContext('2d')
  const rand = rng(99)

  const api = {
    kind: 'cpu',
    batch: 48,
    dreamN: 384,
    get steps () { return trainer.steps },
    get nData () { return nData },
    opts: trainer.opts,
    setOpts (o) { Object.assign(trainer.opts, o) },
    setData (points, count, ghostGrid) {
      nData = Math.min(count, MAX_DATA)
      data = points
      ref = nData > 0 ? makeReference(points, nData) : null
      if (ghostGrid) {
        ghost = new Float32Array(G * G)
        const s = GRID / G
        for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) ghost[y * G + x] = ghostGrid[Math.floor(y * s) * GRID + Math.floor(x * s)]
      }
    },
    resetWeights (seed = 7) { params.set(initParams(seed)); trainer.reset() },
    resize (w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h } },
    frame ({ train = 0, dream, metric = false, readParams = false, readLoss = false }) {
      frame++
      let loss = null
      if (nData > 0) for (let k = 0; k < Math.min(train, 2); k++) loss = trainer.step(data, nData, 48)
      if (loss != null) lastLoss = loss
      const n = Math.max(48, Math.floor(384 / dream.jumps.length))
      const q = new Float32Array(n * 4)
      const u = new Float32Array(n * 2)
      for (let i = 0; i < n; i++) { q[i * 4] = gauss(rand); q[i * 4 + 1] = gauss(rand) }
      dream.jumps.forEach(j => {
        for (let i = 0; i < n; i++) { q[i * 4 + 2] = j.r; q[i * 4 + 3] = j.t }
        query(params, q, n, u)
        for (let i = 0; i < n; i++) { q[i * 4] -= j.dt * u[i * 2]; q[i * 4 + 1] -= j.dt * u[i * 2 + 1] }
      })
      const decay = Math.pow(dream.decay, 0.5)
      for (let i = 0; i < G * G; i++) dens[i] *= decay
      const gain = dream.gain * (dream.n / n) * 0.25
      for (let i = 0; i < n; i++) {
        const x = Math.floor((q[i * 4] / EXTENT * 0.5 + 0.5) * G)
        const y = Math.floor((q[i * 4 + 1] / EXTENT * 0.5 + 0.5) * G)
        if (x >= 0 && y >= 0 && x < G && y < G) dens[y * G + x] += gain
      }
      for (let i = 0; i < G * G; i++) {
        const ink = 1 - Math.exp(-dens[i] * 1.6)
        const g = ghost[i] * dream.ghost
        let r = 11 + 61 * g; let gg = 7 + 56 * g; let b = 16 + 132 * g
        const a = Math.min(1, ink * 1.15) * 0.85
        r = r + (250 - r) * a; gg = gg + (189 - gg) * a; b = b + (107 - b) * a
        img.data[i * 4] = r; img.data[i * 4 + 1] = gg; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255
      }
      offCtx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height)
      const out = {}
      if (metric && ref && frame % 4 === 0) {
        const m = 256
        const qm = new Float32Array(m * 4)
        const um = new Float32Array(m * 2)
        for (let i = 0; i < m; i++) { qm[i * 4] = gauss(rand); qm[i * 4 + 1] = gauss(rand); qm[i * 4 + 2] = 0; qm[i * 4 + 3] = 1 }
        query(params, qm, m, um)
        const pts = new Float32Array(m * 2)
        for (let i = 0; i < m; i++) { pts[i * 2] = qm[i * 4] - um[i * 2]; pts[i * 2 + 1] = qm[i * 4 + 1] - um[i * 2 + 1] }
        const sub = ref.ref.subarray(0, m * 2)
        const sw = slicedW(pts, sub, m)
        // small batches sit higher on the floor: rescale with the reference floor
        out.metric = Promise.resolve({ sw, fidelity: fidelityFrom(sw, ref.floor * 1.6), samples: pts })
      }
      if (readParams) out.params = Promise.resolve(params)
      if (readLoss && lastLoss != null) out.loss = Promise.resolve(lastLoss)
      return out
    },
    clearDream () { dens.fill(0) },
    async done () {},
    destroy () {}
  }
  return api
}
