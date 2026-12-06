// WGSL for the MeanFlow trainer and sampler. Every pass mirrors net.js:
// featurize -> 3 SiLU layers -> linear head, with a forward-mode tangent
// carried alongside the activations while training.
import { FREQS, D0, WAVES } from './net'

const waves = Array.from({ length: FREQS }, (_, k) => `vec2f(${WAVES[k * 2].toFixed(6)}, ${WAVES[k * 2 + 1].toFixed(6)})`).join(', ')

const COMMON = /* wgsl */`
const FREQS = ${FREQS}u;
const D0 = ${D0}u;
const PI = 3.14159265;
const WAVES = array<vec2f, ${FREQS}>(${waves});

fn pcg (v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn unit (h: u32) -> f32 { return (f32(h >> 8u) + 0.5) / 16777216.0; }
fn gauss2 (h: u32) -> vec2f {
  let a = unit(pcg(h));
  let b = unit(pcg(h ^ 0x9e3779b9u));
  let r = sqrt(-2.0 * log(a));
  return vec2f(r * cos(2.0 * PI * b), r * sin(2.0 * PI * b));
}
fn sig (a: f32) -> f32 { return 1.0 / (1.0 + exp(-a)); }

// features of (z, r, t) and, when wanted, their tangent along (v, 0, 1)
fn feat (z: vec2f, r: f32, t: f32, v: vec2f, k: u32) -> vec2f {
  // returns (value, tangent) of feature k
  if (k < 2u) { return vec2f(z[k], v[k]); }
  if (k < 2u + 2u * FREQS) {
    let j = (k - 2u) % FREQS;
    let w = WAVES[j];
    let ph = dot(w, z);
    let dph = dot(w, v);
    if (k < 2u + FREQS) { return vec2f(sin(ph), cos(ph) * dph); }
    return vec2f(cos(ph), -sin(ph) * dph);
  }
  let h = t - r;
  switch (k - 2u - 2u * FREQS) {
    case 0u: { return vec2f(t, 1.0); }
    case 1u: { return vec2f(h, 1.0); }
    case 2u: { return vec2f(cos(PI * t), -PI * sin(PI * t)); }
    case 3u: { return vec2f(cos(PI * h), -PI * sin(PI * h)); }
    case 4u: { return vec2f(sin(PI * t), PI * cos(PI * t)); }
    default: { return vec2f(sin(PI * h), PI * cos(PI * h)); }
  }
}
`

// Hyper-parameters shared by the training passes.
const GLOB = /* wgsl */`
struct Glob {
  batch: u32, nData: u32, salt: u32, pad0: u32,
  lr: f32, b1: f32, b2: f32, power: f32,
  c: f32, mix: f32, muT: f32, sigT: f32,
  ema: f32, q0: f32, q1: f32, q2: f32,
};
struct State { step: u32, p0: u32, p1: u32, p2: u32 };
`

const LAY = /* wgsl */`
struct Lay { inDim: u32, outDim: u32, wOff: u32, bOff: u32, batch: u32, act: u32, p0: u32, p1: u32 };
`

/** One training sample per thread: data point, noise, (r, t), features and tangent. */
export const PREP_WGSL = COMMON + GLOB + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Glob;
@group(0) @binding(1) var<storage, read> S: State;
@group(0) @binding(2) var<storage, read> data: array<vec2f>;
@group(0) @binding(3) var<storage, read_write> X0: array<f32>;
@group(0) @binding(4) var<storage, read_write> T0: array<f32>;
@group(0) @binding(5) var<storage, read_write> V: array<vec2f>;
@group(0) @binding(6) var<storage, read_write> HR: array<f32>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let s = gid.x;
  if (s >= G.batch) { return; }
  let h0 = pcg(s * 9781u + S.step * 6271u + G.salt * 104729u);
  let x = data[pcg(h0) % max(G.nData, 1u)];
  let e = gauss2(h0 ^ 0x51ed270bu);
  let n = gauss2(h0 ^ 0x2545f491u);
  var t = sig(G.muT + G.sigT * n.x);
  var r = sig(G.muT + G.sigT * n.y);
  if (r > t) { let k = r; r = t; t = k; }
  if (unit(pcg(h0 ^ 0x7f4a7c15u)) >= G.mix) { r = t; }
  let z = (1.0 - t) * x + t * e;
  let v = e - x;
  V[s] = v;
  HR[s] = t - r;
  for (var k = 0u; k < D0; k++) {
    let f = feat(z, r, t, v, k);
    X0[s * D0 + k] = f.x;
    T0[s * D0 + k] = f.y;
  }
}
`

/** Layer forward + JVP. One thread per (sample, output unit). */
export const FWD_JVP_WGSL = LAY + /* wgsl */`
@group(0) @binding(0) var<uniform> L: Lay;
@group(0) @binding(1) var<storage, read> P: array<f32>;
@group(0) @binding(2) var<storage, read> xin: array<f32>;
@group(0) @binding(3) var<storage, read> tin: array<f32>;
@group(0) @binding(4) var<storage, read_write> xout: array<f32>;
@group(0) @binding(5) var<storage, read_write> tout: array<f32>;
@group(0) @binding(6) var<storage, read_write> aout: array<f32>;

@compute @workgroup_size(128)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  let s = idx / L.outDim;
  let k = idx % L.outDim;
  if (s >= L.batch) { return; }
  var a = P[L.bOff + k];
  var ta = 0.0;
  let row = L.wOff + k * L.inDim;
  let base = s * L.inDim;
  for (var i = 0u; i < L.inDim; i++) {
    let w = P[row + i];
    a += w * xin[base + i];
    ta += w * tin[base + i];
  }
  let o = s * L.outDim + k;
  if (L.act == 1u) {
    let sg = 1.0 / (1.0 + exp(-a));
    aout[o] = a;
    xout[o] = a * sg;
    tout[o] = ta * sg * (1.0 + a * (1.0 - sg));
  } else {
    xout[o] = a;
    tout[o] = ta;
  }
}
`

/** MeanFlow target with stop-gradient and adaptive weight; writes dL/du. */
export const LOSS_WGSL = GLOB + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Glob;
@group(0) @binding(1) var<storage, read> U: array<vec2f>;
@group(0) @binding(2) var<storage, read> DU: array<vec2f>;
@group(0) @binding(3) var<storage, read> V: array<vec2f>;
@group(0) @binding(4) var<storage, read> HR: array<f32>;
@group(0) @binding(5) var<storage, read_write> GO: array<vec2f>;
@group(0) @binding(6) var<storage, read_write> LS: array<f32>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let s = gid.x;
  if (s >= G.batch) { return; }
  let tgt = V[s] - HR[s] * DU[s];
  let d = U[s] - tgt;
  let d2 = dot(d, d);
  let w = 1.0 / pow(d2 + G.c, G.power);
  GO[s] = 2.0 * w * d / f32(G.batch);
  LS[s] = d2;
}
`

/** Backprop through one linear layer into the previous SiLU pre-activation. */
export const BWD_WGSL = LAY + /* wgsl */`
@group(0) @binding(0) var<uniform> L: Lay;
@group(0) @binding(1) var<storage, read> P: array<f32>;
@group(0) @binding(2) var<storage, read> gin: array<f32>;
@group(0) @binding(3) var<storage, read> apre: array<f32>;
@group(0) @binding(4) var<storage, read_write> gout: array<f32>;

@compute @workgroup_size(128)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  let s = idx / L.inDim;
  let i = idx % L.inDim;
  if (s >= L.batch) { return; }
  var acc = 0.0;
  for (var k = 0u; k < L.outDim; k++) {
    acc += P[L.wOff + k * L.inDim + i] * gin[s * L.outDim + k];
  }
  let a = apre[s * L.inDim + i];
  let sg = 1.0 / (1.0 + exp(-a));
  gout[s * L.inDim + i] = acc * sg * (1.0 + a * (1.0 - sg));
}
`

/** Weight and bias gradients: one thread per parameter, summed over the batch. */
export const WGRAD_WGSL = LAY + /* wgsl */`
@group(0) @binding(0) var<uniform> L: Lay;
@group(0) @binding(1) var<storage, read> gin: array<f32>;
@group(0) @binding(2) var<storage, read> xin: array<f32>;
@group(0) @binding(3) var<storage, read_write> grad: array<f32>;

@compute @workgroup_size(128)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  let cols = L.inDim + 1u;
  let k = idx / cols;
  let i = idx % cols;
  if (k >= L.outDim) { return; }
  var acc = 0.0;
  if (i == L.inDim) {
    for (var s = 0u; s < L.batch; s++) { acc += gin[s * L.outDim + k]; }
    grad[L.bOff + k] = acc;
  } else {
    for (var s = 0u; s < L.batch; s++) { acc += gin[s * L.outDim + k] * xin[s * L.inDim + i]; }
    grad[L.wOff + k * L.inDim + i] = acc;
  }
}
`

export const ADAM_WGSL = GLOB + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Glob;
@group(0) @binding(1) var<storage, read> S: State;
@group(0) @binding(2) var<storage, read> grad: array<f32>;
@group(0) @binding(3) var<storage, read_write> P: array<f32>;
@group(0) @binding(4) var<storage, read_write> M: array<f32>;
@group(0) @binding(5) var<storage, read_write> Vv: array<f32>;
@group(0) @binding(6) var<storage, read_write> EM: array<f32>;

@compute @workgroup_size(128)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let k = gid.x;
  if (k >= arrayLength(&P)) { return; }
  let g = grad[k];
  let n = f32(S.step + 1u);
  let m = G.b1 * M[k] + (1.0 - G.b1) * g;
  let v = G.b2 * Vv[k] + (1.0 - G.b2) * g * g;
  M[k] = m;
  Vv[k] = v;
  let c1 = 1.0 - pow(G.b1, n);
  let c2 = 1.0 - pow(G.b2, n);
  let p = P[k] - G.lr * (m / c1) / (sqrt(v / c2) + 1e-8);
  P[k] = p;
  // the sampler dreams with an exponential moving average of the weights
  EM[k] = mix(p, EM[k], G.ema);
}
`

export const TICK_WGSL = GLOB + /* wgsl */`
@group(0) @binding(0) var<storage, read_write> S: State;
@compute @workgroup_size(1)
fn main () { S.step = S.step + 1u; }
`

// ---- sampler ------------------------------------------------------------

const STEP = /* wgsl */`
struct Step {
  n: u32, salt: u32, fresh: u32, p0: u32,
  r: f32, t: f32, dt: f32, p1: f32,
  rn: f32, tn: f32, p2: f32, p3: f32,
};
`

/** Seed queries from fresh noise at (r, t), or keep the carried positions. */
export const QFEAT_WGSL = COMMON + STEP + /* wgsl */`
@group(0) @binding(0) var<uniform> S: Step;
@group(0) @binding(1) var<storage, read_write> Q: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> X0: array<f32>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let s = gid.x;
  if (s >= S.n) { return; }
  var q = Q[s];
  if (S.fresh == 1u) {
    q = vec4f(gauss2(pcg(s * 7919u + S.salt * 15485863u)), S.r, S.t);
    Q[s] = q;
  }
  for (var k = 0u; k < D0; k++) {
    X0[s * D0 + k] = feat(q.xy, q.z, q.w, vec2f(0.0), k).x;
  }
}
`

export const QFWD_WGSL = LAY + /* wgsl */`
@group(0) @binding(0) var<uniform> L: Lay;
@group(0) @binding(1) var<storage, read> P: array<f32>;
@group(0) @binding(2) var<storage, read> xin: array<f32>;
@group(0) @binding(3) var<storage, read_write> xout: array<f32>;

@compute @workgroup_size(128)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  let s = idx / L.outDim;
  let k = idx % L.outDim;
  if (s >= L.batch) { return; }
  var a = P[L.bOff + k];
  let row = L.wOff + k * L.inDim;
  let base = s * L.inDim;
  for (var i = 0u; i < L.inDim; i++) { a += P[row + i] * xin[base + i]; }
  if (L.act == 1u) { a = a / (1.0 + exp(-a)); }
  xout[s * L.outDim + k] = a;
}
`

/** z <- z - dt * u, then re-arm the query for the next jump. */
export const ADVANCE_WGSL = STEP + /* wgsl */`
@group(0) @binding(0) var<uniform> S: Step;
@group(0) @binding(1) var<storage, read_write> Q: array<vec4f>;
@group(0) @binding(2) var<storage, read> U: array<vec2f>;
@group(0) @binding(3) var<storage, read_write> Pz: array<vec2f>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let s = gid.x;
  if (s >= S.n) { return; }
  let z = Q[s].xy - S.dt * U[s];
  Pz[s] = z;
  Q[s] = vec4f(z, S.rn, S.tn);
}
`

const VIEW = /* wgsl */`
struct View {
  grid: u32, n: u32, p0: u32, p1: u32,
  extent: f32, decay: f32, gain: f32, time: f32,
  ghost: f32, aspect: f32, glow: f32, p2: f32,
};
`

export const SPLAT_WGSL = VIEW + /* wgsl */`
@group(0) @binding(0) var<uniform> W: View;
@group(0) @binding(1) var<storage, read> Pz: array<vec2f>;
@group(0) @binding(2) var<storage, read_write> count: array<atomic<u32>>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let s = gid.x;
  if (s >= W.n) { return; }
  let p = (Pz[s] / W.extent * 0.5 + 0.5) * f32(W.grid);
  if (p.x < 0.0 || p.y < 0.0 || p.x >= f32(W.grid) || p.y >= f32(W.grid)) { return; }
  let c = vec2u(p);
  atomicAdd(&count[c.y * W.grid + c.x], 1u);
}
`

export const RESOLVE_WGSL = VIEW + /* wgsl */`
@group(0) @binding(0) var<uniform> W: View;
@group(0) @binding(1) var<storage, read_write> count: array<atomic<u32>>;
@group(0) @binding(2) var<storage, read_write> dens: array<f32>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= W.grid * W.grid) { return; }
  let c = f32(atomicExchange(&count[i], 0u));
  dens[i] = dens[i] * W.decay + c * W.gain;
}
`

export const DISPLAY_WGSL = VIEW + /* wgsl */`
@group(0) @binding(0) var<uniform> W: View;
@group(0) @binding(1) var<storage, read> dens: array<f32>;
@group(0) @binding(2) var<storage, read> ghost: array<f32>;

struct VOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f };

@vertex
fn vs (@builtin(vertex_index) i: u32) -> VOut {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  var o: VOut;
  o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
  o.uv = vec2f(p.x, 1.0 - p.y);
  return o;
}

fn cell (buf: u32, x: i32, y: i32) -> f32 {
  let g = i32(W.grid);
  if (x < 0 || y < 0 || x >= g || y >= g) { return 0.0; }
  let i = u32(y * g + x);
  if (buf == 0u) { return dens[i]; }
  return ghost[i];
}

fn sampleBuf (buf: u32, uv: vec2f) -> f32 {
  let p = uv * f32(W.grid) - 0.5;
  let b = floor(p);
  let f = p - b;
  let x = i32(b.x);
  let y = i32(b.y);
  let a = mix(cell(buf, x, y), cell(buf, x + 1, y), f.x);
  let c = mix(cell(buf, x, y + 1), cell(buf, x + 1, y + 1), f.x);
  return mix(a, c, f.y);
}

fn hash (p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(12.9898, 78.233))) * 43758.5453); }

@fragment
fn fs (in: VOut) -> @location(0) vec4f {
  let uv = in.uv;
  let px = 1.0 / f32(W.grid);
  var d = sampleBuf(0u, uv) * 0.4;
  d += (sampleBuf(0u, uv + vec2f(px, 0.0)) + sampleBuf(0u, uv - vec2f(px, 0.0)) + sampleBuf(0u, uv + vec2f(0.0, px)) + sampleBuf(0u, uv - vec2f(0.0, px))) * 0.15;
  let halo = (sampleBuf(0u, uv + vec2f(3.0 * px, 0.0)) + sampleBuf(0u, uv - vec2f(3.0 * px, 0.0)) + sampleBuf(0u, uv + vec2f(0.0, 3.0 * px)) + sampleBuf(0u, uv - vec2f(0.0, 3.0 * px))) * 0.25;
  let g = sampleBuf(1u, uv);
  let ink = 1.0 - exp(-d * 1.6);
  let glow = 1.0 - exp(-halo * 0.5);
  // night paper: deep plum ground with a faint vignette and grain
  let q = uv - 0.5;
  let vig = 1.0 - dot(q, q) * 1.1;
  var col = vec3f(0.043, 0.027, 0.063) * vig;
  col += (hash(uv * 977.0 + W.time) - 0.5) * 0.018;
  // the target the void is shown, a cold violet ghost
  col += vec3f(0.24, 0.22, 0.52) * g * W.ghost;
  // the dream: ember glow into bone white
  col += vec3f(0.55, 0.16, 0.05) * glow * W.glow;
  col = mix(col, vec3f(0.98, 0.74, 0.42), clamp(ink * 1.15, 0.0, 1.0) * 0.85);
  col = mix(col, vec3f(1.0, 0.97, 0.9), smoothstep(0.55, 1.0, ink));
  return vec4f(col, 1.0);
}
`
