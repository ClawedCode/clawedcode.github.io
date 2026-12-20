// The dreamer: a small convolutional world model. It reads the last two
// frames and one action and returns, for every pixel of the next frame, a
// score for each of the seven palette colours. Nothing else about the room
// is known to it. Two backends share one weight layout: WGSL compute on the
// GPU, and a plain loop on the CPU for browsers without WebGPU.

import { W, H, K, NA } from './world.js'

const HW = W * H
const IN = 2 * K + NA

/** Parse an LFWM file: a header, then every weight as float16. */
export function parseModel (buffer) {
  const view = new DataView(buffer)
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3))
  if (magic !== 'LFWM') throw new Error('not a world-model file')
  const C = view.getUint32(8, true)
  const nBlocks = view.getUint32(12, true)
  const count = view.getUint32(16, true)
  const dil = []
  for (let i = 0; i < nBlocks; i++) dil.push(view.getUint32(20 + i * 4, true))
  const start = 20 + nBlocks * 4
  const half = new Uint16Array(buffer, start, count)
  const f = new Float32Array(count)
  for (let i = 0; i < count; i++) f[i] = halfToFloat(half[i])
  let o = 0
  const take = n => {
    const a = f.subarray(o, o + n)
    o += n
    return a
  }
  const w0 = take(C * IN)
  const b0 = take(C)
  const blocks = dil.map(d => {
    const w = take(C * C * 9)
    const b = take(C)
    // [co][ci][tap] -> [tap][ci][co] so the inner loop runs over outputs
    const wt = new Float32Array(9 * C * C)
    for (let co = 0; co < C; co++) {
      for (let ci = 0; ci < C; ci++) {
        for (let t = 0; t < 9; t++) wt[(t * C + ci) * C + co] = w[(co * C + ci) * 9 + t]
      }
    }
    return { d, wt, b }
  })
  const wout = take(K * C)
  const bout = take(K)
  // input weights transposed to [in][co]
  const w0t = new Float32Array(IN * C)
  for (let c = 0; c < C; c++) for (let i = 0; i < IN; i++) w0t[i * C + c] = w0[c * IN + i]
  const params = blocks.reduce((s, b) => s + b.wt.length + b.b.length, w0.length + b0.length + wout.length + bout.length)
  return { C, dil, w0t, b0, blocks, wout, bout, params }
}

function halfToFloat (h) {
  const s = (h & 0x8000) ? -1 : 1
  const e = (h >> 10) & 0x1f
  const m = h & 0x3ff
  if (e === 0) return s * Math.pow(2, -14) * (m / 1024)
  if (e === 31) return m ? NaN : s * Infinity
  return s * Math.pow(2, e - 15) * (1 + m / 1024)
}

/** CPU forward pass. Returns logits laid out [pixel][K]. */
export function createCpuDreamer (model) {
  const { C } = model
  let x = new Float32Array(HW * C)
  let y = new Float32Array(HW * C)
  const acc = new Float32Array(C)
  const logits = new Float32Array(HW * K)
  const run = (prev, cur, action) => {
    const { w0t, b0 } = model
    const aOff = (2 * K + action) * C
    for (let p = 0; p < HW; p++) {
      const o = p * C
      const pOff = prev[p] * C
      const cOff = (K + cur[p]) * C
      for (let c = 0; c < C; c++) x[o + c] = b0[c] + w0t[pOff + c] + w0t[cOff + c] + w0t[aOff + c]
    }
    for (const { d, wt, b } of model.blocks) {
      for (let py = 0; py < H; py++) {
        for (let px = 0; px < W; px++) {
          acc.set(b)
          for (let t = 0; t < 9; t++) {
            const qx = px + ((t % 3) - 1) * d
            const qy = py + (((t / 3) | 0) - 1) * d
            if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue
            const q = (qy * W + qx) * C
            const tOff = t * C * C
            for (let ci = 0; ci < C; ci++) {
              const v = x[q + ci]
              if (v === 0) continue
              const wOff = tOff + ci * C
              for (let co = 0; co < C; co++) acc[co] += wt[wOff + co] * v
            }
          }
          const o = (py * W + px) * C
          for (let c = 0; c < C; c++) y[o + c] = x[o + c] + (acc[c] > 0 ? acc[c] : 0)
        }
      }
      const s = x
      x = y
      y = s
    }
    const { wout, bout } = model
    for (let p = 0; p < HW; p++) {
      const o = p * C
      for (let k = 0; k < K; k++) {
        let s = bout[k]
        const wk = k * C
        for (let c = 0; c < C; c++) {
          const v = x[o + c]
          if (v > 0) s += wout[wk + c] * v
        }
        logits[p * K + k] = s
      }
    }
    return logits
  }
  return { kind: 'cpu', run: async (prev, cur, action) => run(prev, cur, action), destroy () {} }
}

const wgsl = C => /* wgsl */`
struct U { action: u32, dil: u32, wOff: u32, bOff: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> wts: array<f32>;
@group(0) @binding(2) var<storage, read> src: array<f32>;
@group(0) @binding(3) var<storage, read_write> dst: array<f32>;
@group(0) @binding(4) var<storage, read> frames: array<u32>;
const C: u32 = ${C}u;
const W: i32 = ${W};
const H: i32 = ${H};
const K: u32 = ${K}u;

// embed: one-hot inputs make the first 1x1 layer a sum of three columns
@compute @workgroup_size(64)
fn embed(@builtin(global_invocation_id) g: vec3<u32>) {
  let p = g.x;
  if (p >= u32(W * H)) { return; }
  let a = frames[p];
  let b = frames[u32(W * H) + p];
  for (var c = 0u; c < C; c++) {
    dst[p * C + c] = wts[u.bOff + c] + wts[u.wOff + a * C + c] + wts[u.wOff + (K + b) * C + c] + wts[u.wOff + (2u * K + u.action) * C + c];
  }
}

// one dilated 3x3 residual block: x + relu(conv(x))
@compute @workgroup_size(64)
fn block(@builtin(global_invocation_id) g: vec3<u32>) {
  let p = g.x;
  if (p >= u32(W * H)) { return; }
  let px = i32(p) % W;
  let py = i32(p) / W;
  let d = i32(u.dil);
  var acc: array<f32, ${C}>;
  for (var c = 0u; c < C; c++) { acc[c] = wts[u.bOff + c]; }
  for (var t = 0; t < 9; t++) {
    let qx = px + (t % 3 - 1) * d;
    let qy = py + (t / 3 - 1) * d;
    if (qx < 0 || qy < 0 || qx >= W || qy >= H) { continue; }
    let q = u32(qy * W + qx) * C;
    let tOff = u.wOff + u32(t) * C * C;
    for (var ci = 0u; ci < C; ci++) {
      let v = src[q + ci];
      if (v == 0.0) { continue; }
      let wOff = tOff + ci * C;
      for (var co = 0u; co < C; co++) { acc[co] += wts[wOff + co] * v; }
    }
  }
  for (var c = 0u; c < C; c++) { dst[p * C + c] = src[p * C + c] + max(acc[c], 0.0); }
}

// read-out: relu then a 1x1 layer to K colour scores
@compute @workgroup_size(64)
fn head(@builtin(global_invocation_id) g: vec3<u32>) {
  let p = g.x;
  if (p >= u32(W * H)) { return; }
  for (var k = 0u; k < K; k++) {
    var s = wts[u.bOff + k];
    for (var c = 0u; c < C; c++) { s += wts[u.wOff + k * C + c] * max(src[p * C + c], 0.0); }
    dst[p * K + k] = s;
  }
}
`

/** WebGPU forward pass: same maths, one command buffer per predicted frame. */
export async function createGpuDreamer (device, model) {
  const { C } = model
  // pack every weight into one storage buffer
  const parts = [model.w0t, model.b0]
  for (const blk of model.blocks) parts.push(blk.wt, blk.b)
  parts.push(model.wout, model.bout)
  const total = parts.reduce((s, a) => s + a.length, 0)
  const packed = new Float32Array(total)
  const offs = []
  let o = 0
  for (const a of parts) {
    offs.push(o)
    packed.set(a, o)
    o += a.length
  }
  const S = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC
  const made = []
  const buffer = (size, usage) => {
    const b = device.createBuffer({ size: Math.ceil(size / 16) * 16, usage })
    made.push(b)
    return b
  }
  const wBuf = buffer(packed.byteLength, S)
  device.queue.writeBuffer(wBuf, 0, packed)
  const actA = buffer(HW * C * 4, S)
  const actB = buffer(HW * C * 4, S)
  const logitBuf = buffer(HW * K * 4, S)
  const frameBuf = buffer(HW * 2 * 4, S)
  const readBuf = buffer(HW * K * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST)
  const nLayers = model.blocks.length + 2
  const uBufs = Array.from({ length: nLayers }, () => buffer(16, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST))

  device.pushErrorScope('validation')
  const module = device.createShaderModule({ code: wgsl(C) })
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
      { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }
    ]
  })
  const pl = device.createPipelineLayout({ bindGroupLayouts: [layout] })
  const pipe = entryPoint => device.createComputePipeline({ layout: pl, compute: { module, entryPoint } })
  const pEmbed = pipe('embed')
  const pBlock = pipe('block')
  const pHead = pipe('head')
  const err = await device.popErrorScope()
  if (err) throw new Error(err.message)

  // layer i reads ping, writes pong; the embed reads nothing but frames
  const groups = []
  const bind = (u, src, dst) => device.createBindGroup({
    layout,
    entries: [
      { binding: 0, resource: { buffer: u } },
      { binding: 1, resource: { buffer: wBuf } },
      { binding: 2, resource: { buffer: src } },
      { binding: 3, resource: { buffer: dst } },
      { binding: 4, resource: { buffer: frameBuf } }
    ]
  })
  groups.push(bind(uBufs[0], actB, actA))
  let cur = actA
  let other = actB
  model.blocks.forEach((blk, i) => {
    groups.push(bind(uBufs[i + 1], cur, other))
    const s = cur
    cur = other
    other = s
  })
  groups.push(bind(uBufs[nLayers - 1], cur, logitBuf))
  const blockU = model.blocks.map((blk, i) => new Uint32Array([0, blk.d, offs[2 + i * 2], offs[3 + i * 2]]))
  blockU.forEach((u, i) => device.queue.writeBuffer(uBufs[i + 1], 0, u))
  device.queue.writeBuffer(uBufs[nLayers - 1], 0, new Uint32Array([0, 0, offs[offs.length - 2], offs[offs.length - 1]]))

  const frameData = new Uint32Array(HW * 2)
  const logits = new Float32Array(HW * K)
  const wg = Math.ceil(HW / 64)
  let busy = false
  const run = async (prev, cur2, action) => {
    if (busy) return null
    busy = true
    for (let p = 0; p < HW; p++) {
      frameData[p] = prev[p]
      frameData[HW + p] = cur2[p]
    }
    device.queue.writeBuffer(frameBuf, 0, frameData)
    device.queue.writeBuffer(uBufs[0], 0, new Uint32Array([action, 0, offs[0], offs[1]]))
    const enc = device.createCommandEncoder()
    const pass = enc.beginComputePass()
    pass.setPipeline(pEmbed)
    pass.setBindGroup(0, groups[0])
    pass.dispatchWorkgroups(wg)
    pass.setPipeline(pBlock)
    for (let i = 0; i < model.blocks.length; i++) {
      pass.setBindGroup(0, groups[i + 1])
      pass.dispatchWorkgroups(wg)
    }
    pass.setPipeline(pHead)
    pass.setBindGroup(0, groups[nLayers - 1])
    pass.dispatchWorkgroups(wg)
    pass.end()
    enc.copyBufferToBuffer(logitBuf, 0, readBuf, 0, HW * K * 4)
    device.queue.submit([enc.finish()])
    try {
      await readBuf.mapAsync(GPUMapMode.READ)
      logits.set(new Float32Array(readBuf.getMappedRange()))
      readBuf.unmap()
    } finally {
      busy = false
    }
    return logits
  }
  return {
    kind: 'gpu',
    run,
    destroy () {
      for (const b of made) b.destroy()
    }
  }
}

/**
 * Turn scores into a frame. temperature 0 takes the most likely colour;
 * above 0 every pixel draws its own colour, independently of its neighbours.
 * Also returns the per-pixel uncertainty (entropy over log K) and the
 * confidence of the colour that was drawn.
 */
export function decode (logits, temperature, rand, out, unsure, conf) {
  const lnK = Math.log(K)
  const pr = new Float32Array(K)
  let total = 0
  for (let p = 0; p < HW; p++) {
    const o = p * K
    let m = -Infinity
    let best = 0
    for (let k = 0; k < K; k++) {
      if (logits[o + k] > m) {
        m = logits[o + k]
        best = k
      }
    }
    let z = 0
    for (let k = 0; k < K; k++) {
      pr[k] = Math.exp(logits[o + k] - m)
      z += pr[k]
    }
    let ent = 0
    for (let k = 0; k < K; k++) {
      const q = pr[k] / z
      if (q > 1e-9) ent -= q * Math.log(q)
    }
    let pick = best
    if (temperature > 0) {
      let zt = 0
      for (let k = 0; k < K; k++) {
        pr[k] = Math.exp((logits[o + k] - m) / temperature)
        zt += pr[k]
      }
      let r = rand() * zt
      pick = K - 1
      for (let k = 0; k < K; k++) {
        r -= pr[k]
        if (r <= 0) {
          pick = k
          break
        }
      }
    }
    out[p] = pick
    const u = ent / lnK
    unsure[p] = u
    total += u
    conf[p] = Math.exp(logits[o + pick] - m) / z
  }
  return total / HW
}
