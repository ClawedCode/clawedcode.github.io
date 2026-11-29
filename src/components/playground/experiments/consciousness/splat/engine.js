import { K, CHUNKS, PREP_WGSL, FORWARD_WGSL, BACKWARD_WGSL, ADAM_WGSL, DISPLAY_WGSL } from './shaders'

export const RES = 192
export const PIXELS = RES * RES
export const MAX_SPLATS = 512
// The recall view is evaluated from the splats at up to this many pixels across.
export const VIEW_MAX = 560
const S_MIN = Math.log(0.35)
const S_MAX = Math.log(48)
const B1 = 0.9
const B2 = 0.999

export class SplatUnavailableError extends Error {}

// Small seeded generator so a memory's first glance is the same every visit.
export const rng = seed => {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Draw `count` pixel indices from a probability field (unnormalized).
export const sampleField = (field, count, rand) => {
  const cdf = new Float64Array(field.length)
  let sum = 0
  for (let i = 0; i < field.length; i++) {
    sum += Math.max(field[i], 0)
    cdf[i] = sum
  }
  const out = []
  if (sum <= 0) return out
  for (let k = 0; k < count; k++) {
    const r = rand() * sum
    let lo = 0
    let hi = cdf.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cdf[mid] < r) lo = mid + 1
      else hi = mid
    }
    out.push(lo)
  }
  return out
}

// Image-GS initial placement: 70% by image-gradient magnitude, 30% uniform.
export const gradientField = (rgb, attention) => {
  const f = new Float32Array(PIXELS)
  let gsum = 0
  for (let y = 0; y < RES; y++) {
    for (let x = 0; x < RES; x++) {
      const i = y * RES + x
      const r = (y * RES + Math.min(x + 1, RES - 1)) * 3
      const l = (y * RES + Math.max(x - 1, 0)) * 3
      const dn = (Math.min(y + 1, RES - 1) * RES + x) * 3
      const up = (Math.max(y - 1, 0) * RES + x) * 3
      let g = 0
      for (let c = 0; c < 3; c++) {
        const gx = rgb[r + c] - rgb[l + c]
        const gy = rgb[dn + c] - rgb[up + c]
        g += Math.sqrt(gx * gx + gy * gy)
      }
      f[i] = g
      gsum += g
    }
  }
  const u = 1 / PIXELS
  for (let i = 0; i < PIXELS; i++) f[i] = (0.7 * (gsum > 0 ? f[i] / gsum : u) + 0.3 * u) * attention[i]
  return f
}

/**
 * Owns the GPU side of one memory: splat parameters, Adam moments, the target
 * image with its attention weights, and the passes that fit one to the other.
 * The component drives it a few optimizer steps per animation frame.
 */
export async function createSplatEngine (canvas, { onLost } = {}) {
  if (!navigator.gpu) throw new SplatUnavailableError('This browser has no WebGPU.')
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) throw new SplatUnavailableError('WebGPU is present but no GPU adapter was offered.')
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
  const buffer = (size, usage) => device.createBuffer({ size, usage })
  const splatBytes = MAX_SPLATS * 32
  const pBuf = buffer(splatBytes, STORAGE)
  const dBuf = buffer(splatBytes, STORAGE)
  const mBuf = buffer(splatBytes, STORAGE)
  const vBuf = buffer(splatBytes, STORAGE)
  const impBuf = buffer(MAX_SPLATS * 4, STORAGE)
  const partBuf = buffer(MAX_SPLATS * CHUNKS * 9 * 4, STORAGE)
  const reachBuf = buffer(MAX_SPLATS * 4, STORAGE)
  const tgtBuf = buffer(PIXELS * 16, STORAGE)
  const topBuf = buffer(PIXELS * K * 4, STORAGE)
  const cBuf = buffer(PIXELS * 16, STORAGE)
  const rBuf = buffer(PIXELS * 16, STORAGE)
  const uBuf = buffer(48, UNIFORM)
  const vuBuf = buffer(32, UNIFORM)
  const READ = GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST
  const statRead = buffer(PIXELS * 16, READ)
  const editRead = buffer(splatBytes * 3 + MAX_SPLATS * 4, READ)

  const compute = code => device.createComputePipeline({
    layout: 'auto',
    compute: { module: device.createShaderModule({ code }), entryPoint: 'main' }
  })
  const prepPipe = compute(PREP_WGSL)
  const fwdPipe = compute(FORWARD_WGSL)
  const bwdPipe = compute(BACKWARD_WGSL)
  const adamPipe = compute(ADAM_WGSL)
  const dispModule = device.createShaderModule({ code: DISPLAY_WGSL })
  const dispPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: dispModule, entryPoint: 'vs' },
    fragment: { module: dispModule, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' }
  })
  const group = (pipe, bufs) => device.createBindGroup({
    layout: pipe.getBindGroupLayout(0),
    entries: bufs.map((b, binding) => ({ binding, resource: { buffer: b } }))
  })
  const prepGroup = group(prepPipe, [uBuf, pBuf, dBuf, reachBuf])
  const fwdGroup = group(fwdPipe, [uBuf, pBuf, dBuf, tgtBuf, topBuf, cBuf, rBuf, reachBuf])
  const bwdGroup = group(bwdPipe, [uBuf, pBuf, dBuf, topBuf, cBuf, rBuf, partBuf, tgtBuf, reachBuf])
  const adamGroup = group(adamPipe, [uBuf, pBuf, partBuf, mBuf, vBuf, impBuf])
  const dispGroup = group(dispPipe, [vuBuf, pBuf, dBuf, tgtBuf, cBuf])

  const tgt = new Float32Array(PIXELS * 4)
  let n = 0
  let t = 0
  let kick = 0
  let busy = false
  let statBusy = false
  let inflight = 0
  let viewW = canvas.width || 1
  let viewH = canvas.height || 1

  const uniforms = new ArrayBuffer(48)
  const u32 = new Uint32Array(uniforms)
  const f32 = new Float32Array(uniforms)
  const writeUniforms = () => {
    const since = t - kick
    const f = 0.3 + 0.7 * Math.exp(-since / 1400)
    u32[0] = RES; u32[1] = RES; u32[2] = n; u32[3] = t
    f32[4] = 0.16 * f; f32[5] = 0.016 * f; f32[6] = 0.02 * f; f32[7] = 0.014 * f
    f32[8] = 1 - B1 ** (t + 1); f32[9] = 1 - B2 ** (t + 1)
    f32[10] = S_MIN; f32[11] = S_MAX
    device.queue.writeBuffer(uBuf, 0, uniforms)
  }

  const prepOnly = () => {
    writeUniforms()
    const enc = device.createCommandEncoder()
    const pass = enc.beginComputePass()
    pass.setPipeline(prepPipe)
    pass.setBindGroup(0, prepGroup)
    pass.dispatchWorkgroups(Math.ceil(Math.max(n, 1) / 64))
    pass.setPipeline(fwdPipe)
    pass.setBindGroup(0, fwdGroup)
    pass.dispatchWorkgroups(RES / 8, RES / 8)
    pass.end()
    device.queue.submit([enc.finish()])
  }

  const api = {
    get n () { return n },
    get steps () { return t },
    get busy () { return busy },
    get inflight () { return inflight },

    /** rgb: Float32Array(PIXELS*3) in 0..1, attention: Float32Array(PIXELS) >= 1 */
    setTarget (rgb, attention) {
      for (let i = 0; i < PIXELS; i++) {
        tgt[i * 4] = rgb[i * 3]
        tgt[i * 4 + 1] = rgb[i * 3 + 1]
        tgt[i * 4 + 2] = rgb[i * 3 + 2]
        tgt[i * 4 + 3] = attention[i]
      }
      device.queue.writeBuffer(tgtBuf, 0, tgt)
    },

    /** Upload only rows y0..y1 of the target after a brush stroke. */
    patchTarget (rgb, attention, y0, y1) {
      const a = Math.max(0, y0)
      const b = Math.min(RES, y1)
      if (b <= a) return
      for (let i = a * RES; i < b * RES; i++) {
        tgt[i * 4] = rgb[i * 3]
        tgt[i * 4 + 1] = rgb[i * 3 + 1]
        tgt[i * 4 + 2] = rgb[i * 3 + 2]
        tgt[i * 4 + 3] = attention[i]
      }
      device.queue.writeBuffer(tgtBuf, a * RES * 16, tgt, a * RES * 4, (b - a) * RES * 4)
      kick = Math.max(kick, t - 400)
    },

    /** Place `count` splats with gradient-guided sampling and zero the optimizer. */
    seed (rgb, attention, count, seed = 1) {
      const rand = rng(seed)
      const picks = sampleField(gradientField(rgb, attention), count, rand)
      const s0 = Math.log(Math.min(9, Math.max(2.2, 0.4 * Math.sqrt(PIXELS / Math.max(count, 1)))))
      const p = new Float32Array(MAX_SPLATS * 8)
      picks.forEach((pix, i) => {
        const x = pix % RES
        const y = (pix / RES) | 0
        p.set([x + rand(), y + rand(), s0, s0, rand() * Math.PI, rgb[pix * 3], rgb[pix * 3 + 1], rgb[pix * 3 + 2]], i * 8)
      })
      n = picks.length
      t = 0
      kick = 0
      device.queue.writeBuffer(pBuf, 0, p)
      const zero = new Float32Array(MAX_SPLATS * 8)
      device.queue.writeBuffer(mBuf, 0, zero)
      device.queue.writeBuffer(vBuf, 0, zero)
      prepOnly()
    },

    /** Run `iters` optimizer steps, one submit each so the step counter is exact. */
    step (iters, ahead = 2) {
      // Never queue more than two frames of optimizer work ahead of the GPU.
      if (busy || n === 0 || inflight >= ahead) return false
      for (let k = 0; k < iters; k++) {
        writeUniforms()
        const enc = device.createCommandEncoder()
        const pass = enc.beginComputePass()
        pass.setPipeline(prepPipe)
        pass.setBindGroup(0, prepGroup)
        pass.dispatchWorkgroups(Math.ceil(n / 64))
        pass.setPipeline(fwdPipe)
        pass.setBindGroup(0, fwdGroup)
        pass.dispatchWorkgroups(RES / 8, RES / 8)
        pass.setPipeline(bwdPipe)
        pass.setBindGroup(0, bwdGroup)
        pass.dispatchWorkgroups(n, CHUNKS)
        pass.setPipeline(adamPipe)
        pass.setBindGroup(0, adamGroup)
        pass.dispatchWorkgroups(Math.ceil(n / 64))
        pass.end()
        device.queue.submit([enc.finish()])
        t += 1
      }
      prepOnly()
      inflight += 1
      device.queue.onSubmittedWorkDone().then(() => { inflight -= 1 }, () => { inflight = 0 })
      return true
    },

    /** Latest rendered training image: Float32Array(PIXELS*4) of (r, g, b, weight sum). */
    async readStats () {
      if (statBusy || !alive) return null
      statBusy = true
      const enc = device.createCommandEncoder()
      enc.copyBufferToBuffer(cBuf, 0, statRead, 0, PIXELS * 16)
      device.queue.submit([enc.finish()])
      try {
        await statRead.mapAsync(GPUMapMode.READ)
      } catch {
        statBusy = false
        return null
      }
      const out = new Float32Array(statRead.getMappedRange().slice(0))
      statRead.unmap()
      statBusy = false
      return out
    },

    /**
     * Read every live splat back, let `fn` rewrite the arrays (add, remove,
     * reorder), and upload the result. `fn` returns the new splat count.
     */
    async edit (fn) {
      if (busy || !alive) return false
      busy = true
      const enc = device.createCommandEncoder()
      enc.copyBufferToBuffer(pBuf, 0, editRead, 0, splatBytes)
      enc.copyBufferToBuffer(mBuf, 0, editRead, splatBytes, splatBytes)
      enc.copyBufferToBuffer(vBuf, 0, editRead, splatBytes * 2, splatBytes)
      enc.copyBufferToBuffer(impBuf, 0, editRead, splatBytes * 3, MAX_SPLATS * 4)
      device.queue.submit([enc.finish()])
      try {
        await editRead.mapAsync(GPUMapMode.READ)
      } catch {
        busy = false
        return false
      }
      const all = new Float32Array(editRead.getMappedRange().slice(0))
      editRead.unmap()
      if (!alive) return false
      const S = MAX_SPLATS * 8
      const state = {
        p: all.subarray(0, S),
        m: all.subarray(S, S * 2),
        v: all.subarray(S * 2, S * 3),
        imp: all.subarray(S * 3, S * 3 + MAX_SPLATS),
        n
      }
      const next = Math.max(0, Math.min(MAX_SPLATS, fn(state)))
      n = next
      kick = t
      device.queue.writeBuffer(pBuf, 0, state.p)
      device.queue.writeBuffer(mBuf, 0, state.m)
      device.queue.writeBuffer(vBuf, 0, state.v)
      prepOnly()
      busy = false
      return true
    },

    resize (w, h) {
      viewW = Math.max(1, w)
      viewH = Math.max(1, h)
      canvas.width = viewW
      canvas.height = viewH
    },

    render (lens, time, hot = 0, ahead = 3) {
      if (!alive || inflight >= ahead) return
      const data = new ArrayBuffer(32)
      const vu32 = new Uint32Array(data)
      const vf32 = new Float32Array(data)
      vu32[0] = RES; vu32[1] = RES; vu32[2] = n; vu32[3] = lens
      vf32[4] = viewW; vf32[5] = viewH; vf32[6] = time; vf32[7] = hot
      device.queue.writeBuffer(vuBuf, 0, data)
      const enc = device.createCommandEncoder()
      const pass = enc.beginRenderPass({
        colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }]
      })
      pass.setPipeline(dispPipe)
      pass.setBindGroup(0, dispGroup)
      pass.draw(3)
      pass.end()
      device.queue.submit([enc.finish()])
    },

    destroy () {
      alive = false
      device.destroy()
    }
  }
  return api
}

// Splat row helpers shared by the component's edits.
export const SPLAT_FLOATS = 8
export const removeSplats = (state, doomed) => {
  const order = [...doomed].sort((a, b) => b - a)
  let n = state.n
  for (const idx of order) {
    if (idx >= n) continue
    const last = n - 1
    if (idx !== last) {
      for (const arr of [state.p, state.m, state.v]) arr.copyWithin(idx * 8, last * 8, last * 8 + 8)
      state.imp[idx] = state.imp[last]
    }
    n -= 1
  }
  return n
}
