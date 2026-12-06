// MeanFlow (Geng, Deng, Bai, Kolter, He, 2025) on a small MLP, in plain
// JavaScript. This is the reference the WGSL passes mirror, and the engine
// browsers without WebGPU run, slower and with a smaller batch.
//
// The network predicts the AVERAGE velocity u(z, r, t) of the flow between
// times r <= t, where z_t = (1 - t) x + t e carries data x (t = 0) to noise
// e (t = 1). Training uses the MeanFlow identity
//   u(z, r, t) = v(z, t) - (t - r) d/dt u(z, r, t),
//   d/dt u = v . dz u + dt u,
// whose total derivative is one forward-mode JVP with tangent (v, 0, 1) on
// (z, r, t), and regresses u against that target with a stop-gradient, so
// the backward pass is an ordinary MLP backward on u alone. Sampling in one
// step is x = e - u(e, 0, 1).

export const FREQS = 28
export const D0 = 64
export const H = 128
export const LAYERS = [[D0, H], [H, H], [H, H], [H, 2]]
export const OFFSETS = (() => {
  const out = []
  let o = 0
  for (const [i, n] of LAYERS) {
    out.push({ w: o, b: o + i * n, in: i, out: n })
    o += i * n + n
  }
  return out
})()
export const PARAMS = OFFSETS.at(-1).b + 2

// Fourier directions for z: magnitudes rise geometrically. A ceiling of 5
// rad per unit keeps the one-step map smooth enough to fit live; higher
// ceilings sharpen the instant field but fray the single jump into threads.
const FMIN = 0.5
const FMAX = 5
const GOLDEN = Math.PI * (3 - Math.sqrt(5))
export const WAVES = (() => {
  const w = new Float32Array(FREQS * 2)
  for (let k = 0; k < FREQS; k++) {
    const f = FMIN * Math.pow(FMAX / FMIN, k / (FREQS - 1))
    w[k * 2] = f * Math.cos(k * GOLDEN)
    w[k * 2 + 1] = f * Math.sin(k * GOLDEN)
  }
  return w
})()

export const DEFAULTS = {
  lr: 3e-3,
  beta1: 0.9,
  beta2: 0.99,
  power: 0.75, // adaptive loss weight w = 1 / (|d|^2 + c)^p
  c: 1e-3,
  mix: 0.75, // share of samples with r != t; 0 is plain flow matching
  muT: -1.2, // (r, t) is a sorted pair drawn from logit-normal(muT, sigmaT)
  sigmaT: 1.6,
  ema: 0.995
}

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

export const gauss = rand => {
  const u = Math.max(rand(), 1e-7)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand())
}

export const initParams = (seed = 7) => {
  const rand = rng(seed)
  const p = new Float32Array(PARAMS)
  OFFSETS.forEach((L, li) => {
    const last = li === OFFSETS.length - 1
    const a = Math.sqrt(6 / L.in) * (last ? 0.05 : 1)
    for (let k = 0; k < L.in * L.out; k++) p[L.w + k] = (rand() * 2 - 1) * a
  })
  return p
}

// Input features and their tangent along (dz = v, dr = 0, dt = 1).
export const featurize = (zx, zy, r, t, vx, vy, x0, t0) => {
  x0[0] = zx; x0[1] = zy
  if (t0) { t0[0] = vx; t0[1] = vy }
  for (let k = 0; k < FREQS; k++) {
    const wx = WAVES[k * 2]
    const wy = WAVES[k * 2 + 1]
    const ph = wx * zx + wy * zy
    const s = Math.sin(ph)
    const c = Math.cos(ph)
    x0[2 + k] = s
    x0[2 + FREQS + k] = c
    if (t0) {
      const dph = wx * vx + wy * vy
      t0[2 + k] = c * dph
      t0[2 + FREQS + k] = -s * dph
    }
  }
  const b = 2 + FREQS * 2
  const h = t - r
  x0[b] = t; x0[b + 1] = h
  x0[b + 2] = Math.cos(Math.PI * t); x0[b + 3] = Math.cos(Math.PI * h)
  x0[b + 4] = Math.sin(Math.PI * t); x0[b + 5] = Math.sin(Math.PI * h)
  if (t0) {
    t0[b] = 1; t0[b + 1] = 1
    t0[b + 2] = -Math.PI * Math.sin(Math.PI * t); t0[b + 3] = -Math.PI * Math.sin(Math.PI * h)
    t0[b + 4] = Math.PI * Math.cos(Math.PI * t); t0[b + 5] = Math.PI * Math.cos(Math.PI * h)
  }
}

const sig = a => 1 / (1 + Math.exp(-a))

/** u(z, r, t) for a batch: q is [zx, zy, r, t] * n, out is [ux, uy] * n. */
export const query = (params, q, n, out) => {
  const x0 = new Float32Array(D0)
  let a = new Float32Array(H)
  let b = new Float32Array(H)
  for (let s = 0; s < n; s++) {
    featurize(q[s * 4], q[s * 4 + 1], q[s * 4 + 2], q[s * 4 + 3], 0, 0, x0, null)
    let input = x0
    for (let li = 0; li < OFFSETS.length; li++) {
      const L = OFFSETS[li]
      const last = li === OFFSETS.length - 1
      const dst = last ? out : b
      for (let o = 0; o < L.out; o++) {
        let acc = params[L.b + o]
        const row = L.w + o * L.in
        for (let i = 0; i < L.in; i++) acc += params[row + i] * input[i]
        if (last) dst[s * 2 + o] = acc
        else dst[o] = acc * sig(acc)
      }
      if (!last) { input = b; const tmp = a; a = b; b = tmp }
    }
  }
  return out
}

// Draw (t, r): two logit-normal times sorted so r <= t; a share (1 - mix)
// then collapses to r = t, the plain flow-matching case.
export const sampleTimes = (rand, opts) => {
  const ln = () => sig(opts.muT + opts.sigmaT * gauss(rand))
  let t = ln()
  let r = ln()
  if (r > t) { const k = r; r = t; t = k }
  if (rand() >= opts.mix) r = t
  return [r, t]
}

/**
 * CPU trainer: owns params and Adam moments. step() draws a batch from the
 * data points, runs forward + JVP, builds the stop-gradient MeanFlow target
 * and takes one Adam step. Returns the mean unweighted loss.
 */
export const createCpuTrainer = (params, opts = {}) => {
  const o = { ...DEFAULTS, ...opts }
  const m = new Float32Array(PARAMS)
  const v = new Float32Array(PARAMS)
  const g = new Float32Array(PARAMS)
  const rand = rng(o.seed ?? 1234)
  let step = 0
  let cap = 0
  let X = []
  let T = []
  const ensure = B => {
    if (B <= cap) return
    cap = B
    X = [new Float32Array(B * D0), ...OFFSETS.slice(0, -1).map(L => new Float32Array(B * L.out))]
    T = [new Float32Array(B * D0), ...OFFSETS.slice(0, -1).map(L => new Float32Array(B * L.out))]
  }
  // Pre-activations of hidden layers are kept in A; X[l+1] = silu(A[l]).
  let A = []
  let G = []
  return {
    params,
    opts: o,
    get steps () { return step },
    reset () { m.fill(0); v.fill(0); step = 0 },
    step (data, count, B = 64) {
      if (count === 0) return 0
      ensure(B)
      if (A.length === 0 || A[0].length < B * H) {
        A = OFFSETS.slice(0, -1).map(L => new Float32Array(B * L.out))
        G = OFFSETS.slice(0, -1).map(L => new Float32Array(B * L.out))
      }
      const vt = new Float32Array(B * 2)
      const tr = new Float32Array(B)
      const gout = new Float32Array(B * 2)
      const x0 = new Float32Array(D0)
      const t0 = new Float32Array(D0)
      for (let s = 0; s < B; s++) {
        const di = Math.floor(rand() * count)
        const dx = data[di * 2]
        const dy = data[di * 2 + 1]
        const ex = gauss(rand)
        const ey = gauss(rand)
        const [r, t] = sampleTimes(rand, o)
        const zx = (1 - t) * dx + t * ex
        const zy = (1 - t) * dy + t * ey
        const vx = ex - dx
        const vy = ey - dy
        vt[s * 2] = vx; vt[s * 2 + 1] = vy; tr[s] = t - r
        featurize(zx, zy, r, t, vx, vy, x0, t0)
        X[0].set(x0, s * D0)
        T[0].set(t0, s * D0)
      }
      // forward + JVP
      let loss = 0
      for (let li = 0; li < OFFSETS.length; li++) {
        const L = OFFSETS[li]
        const last = li === OFFSETS.length - 1
        const xin = X[li]
        const tin = T[li]
        for (let s = 0; s < B; s++) {
          for (let k = 0; k < L.out; k++) {
            let acc = params[L.b + k]
            let tac = 0
            const row = L.w + k * L.in
            const base = s * L.in
            for (let i = 0; i < L.in; i++) {
              const w = params[row + i]
              acc += w * xin[base + i]
              tac += w * tin[base + i]
            }
            if (last) {
              // u and du/dt for this output component
              const u = acc
              const target = vt[s * 2 + k] - tr[s] * tac
              gout[s * 2 + k] = u - target
            } else {
              const sg = sig(acc)
              A[li][s * L.out + k] = acc
              X[li + 1][s * L.out + k] = acc * sg
              T[li + 1][s * L.out + k] = tac * sg * (1 + acc * (1 - sg))
            }
          }
        }
      }
      for (let s = 0; s < B; s++) {
        const dx = gout[s * 2]
        const dy = gout[s * 2 + 1]
        const d2 = dx * dx + dy * dy
        loss += d2
        const w = 1 / Math.pow(d2 + o.c, o.power)
        gout[s * 2] = 2 * w * dx / B
        gout[s * 2 + 1] = 2 * w * dy / B
      }
      // backward on u only (target is stop-gradient)
      g.fill(0)
      let gin = gout
      for (let li = OFFSETS.length - 1; li >= 0; li--) {
        const L = OFFSETS[li]
        const xin = X[li]
        for (let s = 0; s < B; s++) {
          for (let k = 0; k < L.out; k++) {
            const gk = gin[s * L.out + k]
            if (gk === 0) continue
            g[L.b + k] += gk
            const row = L.w + k * L.in
            const base = s * L.in
            for (let i = 0; i < L.in; i++) g[row + i] += gk * xin[base + i]
          }
        }
        if (li === 0) break
        const prev = OFFSETS[li - 1]
        const gp = G[li - 1]
        const ap = A[li - 1]
        for (let s = 0; s < B; s++) {
          for (let i = 0; i < L.in; i++) {
            let acc = 0
            for (let k = 0; k < L.out; k++) acc += params[L.w + k * L.in + i] * gin[s * L.out + k]
            const a = ap[s * prev.out + i]
            const sg = sig(a)
            gp[s * prev.out + i] = acc * sg * (1 + a * (1 - sg))
          }
        }
        gin = gp
      }
      step++
      const c1 = 1 - Math.pow(o.beta1, step)
      const c2 = 1 - Math.pow(o.beta2, step)
      for (let k = 0; k < PARAMS; k++) {
        m[k] = o.beta1 * m[k] + (1 - o.beta1) * g[k]
        v[k] = o.beta2 * v[k] + (1 - o.beta2) * g[k] * g[k]
        params[k] -= o.lr * (m[k] / c1) / (Math.sqrt(v[k] / c2) + 1e-8)
      }
      return loss / B
    },
    // exposed for gradient checks
    _grad: g
  }
}

/** Sliced Wasserstein-1 distance between two 2D point sets (equal counts). */
export const slicedW = (a, b, n, dirs = 24) => {
  const pa = new Float32Array(n)
  const pb = new Float32Array(n)
  let sum = 0
  for (let d = 0; d < dirs; d++) {
    const th = (d / dirs) * Math.PI
    const cx = Math.cos(th)
    const cy = Math.sin(th)
    for (let i = 0; i < n; i++) {
      pa[i] = a[i * 2] * cx + a[i * 2 + 1] * cy
      pb[i] = b[i * 2] * cx + b[i * 2 + 1] * cy
    }
    pa.sort(); pb.sort()
    let acc = 0
    for (let i = 0; i < n; i++) acc += Math.abs(pa[i] - pb[i])
    sum += acc / n
  }
  return sum / dirs
}
