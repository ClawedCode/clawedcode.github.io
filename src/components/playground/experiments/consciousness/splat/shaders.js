// WGSL for an Image-GS style fit: every pixel is the normalized, weighted sum
// of its K strongest 2D Gaussians (Zhang et al., "Image-GS: Content-Adaptive
// Image Representation via 2D Gaussians", SIGGRAPH 2025). The backward pass is
// derived by hand, split into row chunks per splat, then reduced into Adam.
//
// The blend C = sum g c / sum g does not change when every weight is scaled
// by the same factor, so each pixel weighs its K nearest splats (smallest
// Mahalanobis distance q) relative to the nearest one. There is no distance
// cutoff: no pixel is ever left empty, so gradient reaches every pixel.
//
// Splat params, two vec4 per splat:
//   p[2i]   = (x, y, log sx, log sy)   in training pixels
//   p[2i+1] = (theta, r, g, b)
// Derived, written by PREP each step:
//   d[2i]   = (x, y, 5 sigma radius, 1 / sx^2)
//   d[2i+1] = (cos theta, sin theta, 1 / sy^2, 0)
// reach[i]: farthest pixel (Chebyshev distance) that holds splat i in its top K.

export const K = 10

const COMMON = /* wgsl */`
const K: u32 = ${K}u;
const BIG: f32 = 1e30;
const NONE: u32 = 0xffffffffu;

struct U {
  w: u32, h: u32, n: u32, step: u32,
  lrPos: f32, lrScale: f32, lrRot: f32, lrCol: f32,
  b1t: f32, b2t: f32, sMin: f32, sMax: f32,
};
`

export const PREP_WGSL = COMMON + /* wgsl */`
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> p: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> d: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> reach: array<atomic<u32>>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= u.n) { return; }
  let a = p[2u * i];
  let b = p[2u * i + 1u];
  let sx = exp(a.z);
  let sy = exp(a.w);
  d[2u * i] = vec4f(a.x, a.y, 5.0 * max(sx, sy), 1.0 / (sx * sx));
  d[2u * i + 1u] = vec4f(cos(b.x), sin(b.x), 1.0 / (sy * sy), 0.0);
  atomicStore(&reach[i], 0u);
}
`

// One thread per training pixel: find the K nearest splats, blend them, store
// their indices for the backward pass, the loss gradient dL/dC, and how far
// each splat's influence reaches.
export const FORWARD_WGSL = COMMON + /* wgsl */`
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> p: array<vec4f>;
@group(0) @binding(2) var<storage, read> d: array<vec4f>;
@group(0) @binding(3) var<storage, read> tgt: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> topk: array<u32>;
@group(0) @binding(5) var<storage, read_write> outC: array<vec4f>;
@group(0) @binding(6) var<storage, read_write> outR: array<vec4f>;
@group(0) @binding(7) var<storage, read_write> reach: array<atomic<u32>>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= u.w || gid.y >= u.h) { return; }
  let pix = gid.y * u.w + gid.x;
  let pos = vec2f(gid.xy) + vec2f(0.5);
  var tq: array<f32, K>;
  var ti: array<u32, K>;
  for (var k = 0u; k < K; k++) { tq[k] = BIG; ti[k] = NONE; }
  for (var i = 0u; i < u.n; i++) {
    let a = d[2u * i];
    let b = d[2u * i + 1u];
    let dd = pos - a.xy;
    let uu = b.x * dd.x + b.y * dd.y;
    let vv = -b.y * dd.x + b.x * dd.y;
    let q = uu * uu * a.w + vv * vv * b.z;
    if (q >= tq[K - 1u]) { continue; }
    var j = K - 1u;
    while (j > 0u && tq[j - 1u] > q) {
      tq[j] = tq[j - 1u];
      ti[j] = ti[j - 1u];
      j--;
    }
    tq[j] = q;
    ti[j] = i;
  }
  var s = 0.0;
  var c = vec3f(0.0);
  for (var k = 0u; k < K; k++) {
    topk[pix * K + k] = ti[k];
    if (ti[k] != NONE) {
      let w = exp(-0.5 * (tq[k] - tq[0]));
      s += w;
      c += w * p[2u * ti[k] + 1u].yzw;
      let dd = abs(pos - d[2u * ti[k]].xy);
      atomicMax(&reach[ti[k]], u32(ceil(max(dd.x, dd.y))) + 1u);
    }
  }
  let col = select(vec3f(0.0), c / max(s, 1e-20), s > 0.0);
  let t = tgt[pix];
  outC[pix] = vec4f(col, s);
  // L = sum w |C - T|^2, so dL/dC = 2 w (C - T). t.w is the attention weight.
  // .w carries the nearest splat's q, the reference the weights are relative to.
  outR[pix] = vec4f(2.0 * t.w * (col - t.rgb), tq[0]);
}
`

// Backward pass. Workgroup (i, c) takes every CHUNKS-th row of the square that
// splat i reaches, keeps only pixels whose top-K list holds the splat, and
// reduces the eight gradients plus an importance score into one partial sum.
// ADAM then adds the chunks and takes one step per splat.
export const CHUNKS = 8

export const BACKWARD_WGSL = COMMON + /* wgsl */`
const CH: u32 = ${CHUNKS}u;
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> p: array<vec4f>;
@group(0) @binding(2) var<storage, read> d: array<vec4f>;
@group(0) @binding(3) var<storage, read> topk: array<u32>;
@group(0) @binding(4) var<storage, read> outC: array<vec4f>;
@group(0) @binding(5) var<storage, read> outR: array<vec4f>;
@group(0) @binding(6) var<storage, read_write> part: array<f32>;
@group(0) @binding(7) var<storage, read> tgt: array<vec4f>;
@group(0) @binding(8) var<storage, read> reach: array<u32>;

const WG: u32 = 64u;
var<workgroup> acc: array<array<f32, 9>, WG>;

@compute @workgroup_size(WG)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_index) lid: u32) {
  let i = wid.x;
  let chunk = wid.y;
  if (i >= u.n) { return; }
  let a = d[2u * i];
  let b = d[2u * i + 1u];
  let col = p[2u * i + 1u].yzw;
  let rr = f32(reach[i]);
  let x0 = u32(clamp(floor(a.x - rr), 0.0, f32(u.w)));
  let x1 = u32(clamp(ceil(a.x + rr), 0.0, f32(u.w)));
  let y0 = u32(clamp(floor(a.y - rr), 0.0, f32(u.h)));
  let y1 = u32(clamp(ceil(a.y + rr), 0.0, f32(u.h)));
  let bw = max(x1, x0) - x0;
  let rows = (max(y1, y0) - y0 + CH - 1u - chunk) / CH;
  let total = bw * rows;
  var g8: array<f32, 9>;
  for (var k = 0u; k < 9u; k++) { g8[k] = 0.0; }
  for (var t = lid; t < total; t += WG) {
    let px = x0 + t % bw;
    let py = y0 + (t / bw) * CH + chunk;
    let pix = py * u.w + px;
    var hit = false;
    for (var k = 0u; k < K; k++) {
      if (topk[pix * K + k] == i) { hit = true; break; }
    }
    if (!hit) { continue; }
    let dd = vec2f(f32(px), f32(py)) + vec2f(0.5) - a.xy;
    let uu = b.x * dd.x + b.y * dd.y;
    let vv = -b.y * dd.x + b.x * dd.y;
    let ia = a.w;
    let ib = b.z;
    let fc = outC[pix];
    let fr = outR[pix];
    let r = fr.xyz;
    let w = exp(-0.5 * (uu * uu * ia + vv * vv * ib - fr.w));
    let share = w / fc.w;
    // C = sum g c / sum g: dC/dc_i = g_i / S, dC/dg_i = (c_i - C) / S, and
    // g_i * dC/dg_i = share * (c_i - C), so dg/dparam reduces to share * dlog g.
    let dLdc = r * share;
    let gg = dot(r, col - fc.xyz) * share;
    g8[0] += gg * (uu * ia * b.x - vv * ib * b.y);
    g8[1] += gg * (uu * ia * b.y + vv * ib * b.x);
    g8[2] += gg * uu * uu * ia;
    g8[3] += gg * vv * vv * ib;
    g8[4] += -gg * uu * vv * (ia - ib);
    g8[5] += dLdc.x;
    g8[6] += dLdc.y;
    g8[7] += dLdc.z;
    // importance: how far this pixel would move, weighted by attention, if the
    // splat were removed and the pixel re-normalized over the rest of its top K
    let sRest = fc.w - w;
    let cRest = select(vec3f(0.0), (fc.xyz * fc.w - w * col) / max(sRest, 1e-20), sRest > 1e-6 * fc.w);
    let dc = fc.xyz - cRest;
    g8[8] += tgt[pix].w * dot(dc, dc);
  }
  for (var k = 0u; k < 9u; k++) { acc[lid][k] = g8[k]; }
  workgroupBarrier();
  for (var s = WG / 2u; s > 0u; s = s / 2u) {
    if (lid < s) {
      for (var k = 0u; k < 9u; k++) { acc[lid][k] += acc[lid + s][k]; }
    }
    workgroupBarrier();
  }
  if (lid < 9u) { part[(i * CH + chunk) * 9u + lid] = acc[0][lid]; }
}
`

export const ADAM_WGSL = COMMON + /* wgsl */`
const CH: u32 = ${CHUNKS}u;
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read_write> p: array<vec4f>;
@group(0) @binding(2) var<storage, read> part: array<f32>;
@group(0) @binding(3) var<storage, read_write> m: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> v: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> imp: array<f32>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= u.n) { return; }
  var g: array<f32, 9>;
  for (var k = 0u; k < 9u; k++) { g[k] = 0.0; }
  for (var c = 0u; c < CH; c++) {
    for (var k = 0u; k < 9u; k++) { g[k] += part[(i * CH + c) * 9u + k]; }
  }
  let gA = vec4f(g[0], g[1], g[2], g[3]);
  let gB = vec4f(g[4], g[5], g[6], g[7]);
  imp[i] = g[8];
  let lrA = vec4f(u.lrPos, u.lrPos, u.lrScale, u.lrScale);
  let lrB = vec4f(u.lrRot, u.lrCol, u.lrCol, u.lrCol);
  let mA = 0.9 * m[2u * i] + 0.1 * gA;
  let mB = 0.9 * m[2u * i + 1u] + 0.1 * gB;
  let vA = 0.999 * v[2u * i] + 0.001 * gA * gA;
  let vB = 0.999 * v[2u * i + 1u] + 0.001 * gB * gB;
  m[2u * i] = mA;
  m[2u * i + 1u] = mB;
  v[2u * i] = vA;
  v[2u * i + 1u] = vB;
  let stepA = lrA * (mA / u.b1t) / (sqrt(vA / u.b2t) + vec4f(1e-12));
  let stepB = lrB * (mB / u.b1t) / (sqrt(vB / u.b2t) + vec4f(1e-12));
  let nA = p[2u * i] - stepA;
  let nB = p[2u * i + 1u] - stepB;
  p[2u * i] = vec4f(
    clamp(nA.x, 0.0, f32(u.w)), clamp(nA.y, 0.0, f32(u.h)),
    clamp(nA.z, u.sMin, u.sMax), clamp(nA.w, u.sMin, u.sMax));
  p[2u * i + 1u] = vec4f(nB.x, clamp(nB.yzw, vec3f(-0.2), vec3f(1.2)));
}
`

// Full-screen view. Lenses: 0 recall, 1 splat x-ray, 2 owners, 3 error.
// The recall lens re-evaluates the splats per screen pixel rather than
// sampling the training grid: the memory holds no pixels.
export const DISPLAY_WGSL = COMMON + /* wgsl */`
struct V {
  w: u32, h: u32, n: u32, lens: u32,
  viewW: f32, viewH: f32, time: f32, hot: f32,
};
@group(0) @binding(0) var<uniform> vu: V;
@group(0) @binding(1) var<storage, read> p: array<vec4f>;
@group(0) @binding(2) var<storage, read> d: array<vec4f>;
@group(0) @binding(3) var<storage, read> tgt: array<vec4f>;
@group(0) @binding(4) var<storage, read> outC: array<vec4f>;

struct VSOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f };

@vertex
fn vs(@builtin(vertex_index) vi: u32) -> VSOut {
  var xy = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  var o: VSOut;
  o.pos = vec4f(xy[vi], 0.0, 1.0);
  o.uv = vec2f(xy[vi].x * 0.5 + 0.5, 0.5 - xy[vi].y * 0.5);
  return o;
}

fn hue(h: f32) -> vec3f {
  let k = vec3f(0.0, 0.333, 0.667);
  return 0.55 + 0.4 * cos(6.2831 * (h + k));
}

fn hash(i: u32) -> f32 {
  var x = i * 747796405u + 2891336453u;
  x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
  return f32((x >> 22u) ^ x) / 4294967295.0;
}

fn magma(t: f32) -> vec3f {
  let x = clamp(t, 0.0, 1.0);
  return clamp(vec3f(
    -0.02 + 2.2 * x - 1.1 * x * x,
    -0.05 + 0.25 * x + 0.85 * x * x * x,
    0.12 + 1.6 * x - 2.4 * x * x + 1.1 * x * x * x), vec3f(0.0), vec3f(1.0));
}

const BG: vec3f = vec3f(0.035, 0.024, 0.06);

@fragment
fn fs(in: VSOut) -> @location(0) vec4f {
  let pos = in.uv * vec2f(f32(vu.w), f32(vu.h));
  let pxScale = f32(vu.w) / vu.viewW;
  if (vu.lens == 3u) {
    let ip = vec2u(clamp(pos, vec2f(0.0), vec2f(f32(vu.w) - 1.0, f32(vu.h) - 1.0)));
    let pix = ip.y * vu.w + ip.x;
    let t = tgt[pix];
    let e = length(outC[pix].rgb - t.rgb);
    let lum = dot(t.rgb, vec3f(0.3, 0.55, 0.15));
    var c = magma(pow(max(e * 1.8, 1e-6), 0.75)) + vec3f(lum * 0.1);
    let attn = clamp((t.w - 1.0) / 6.0, 0.0, 1.0);
    let stripe = step(0.5, fract((pos.x + pos.y) * 0.18 - vu.time * 0.4));
    c = mix(c, vec3f(0.55, 0.95, 0.85), attn * 0.28 * stripe);
    return vec4f(c, 1.0);
  }
  var tq: array<f32, K>;
  var ti: array<u32, K>;
  for (var k = 0u; k < K; k++) { tq[k] = BIG; ti[k] = NONE; }
  var ring = 0.0;
  var ringCol = vec3f(0.0);
  for (var i = 0u; i < vu.n; i++) {
    let a = d[2u * i];
    let b = d[2u * i + 1u];
    let dd = pos - a.xy;
    let uu = b.x * dd.x + b.y * dd.y;
    let vv = -b.y * dd.x + b.x * dd.y;
    let q = uu * uu * a.w + vv * vv * b.z;
    if (vu.lens == 1u && q < 4.0) {
      // 1-sigma contour about one screen pixel wide, and the centre dot
      let smin = min(inverseSqrt(a.w), inverseSqrt(b.z));
      let wpx = abs(sqrt(q) - 1.0) * smin / pxScale;
      let line = 1.0 - smoothstep(0.4, 1.4, wpx);
      if (line > ring) { ring = line; ringCol = p[2u * i + 1u].yzw; }
      let dot0 = 1.0 - smoothstep(1.0, 2.2, length(dd) / pxScale);
      if (dot0 > ring) { ring = dot0; ringCol = vec3f(1.0); }
    }
    if (q >= tq[K - 1u]) { continue; }
    var j = K - 1u;
    while (j > 0u && tq[j - 1u] > q) {
      tq[j] = tq[j - 1u];
      ti[j] = ti[j - 1u];
      j--;
    }
    tq[j] = q;
    ti[j] = i;
  }
  if (ti[0] == NONE) { return vec4f(BG, 1.0); }
  var s = 0.0;
  var c = vec3f(0.0);
  for (var k = 0u; k < K; k++) {
    if (ti[k] != NONE) {
      let w = exp(-0.5 * (tq[k] - tq[0]));
      s += w;
      c += w * p[2u * ti[k] + 1u].yzw;
    }
  }
  var col = clamp(c / s, vec3f(0.0), vec3f(1.0));
  if (vu.lens == 1u) {
    col = col * 0.5 + BG * 0.3;
    let rc = mix(ringCol, vec3f(1.0), 0.35) * 1.15;
    col = mix(col, rc, ring * 0.95);
  } else if (vu.lens == 2u) {
    let ownShare = 1.0 / s;
    var own = hue(hash(ti[0]));
    // darken where the runner-up nearly ties: the seams between owners
    let tie = select(0.0, exp(-0.5 * (tq[1] - tq[0])), ti[1] != NONE);
    own = own * (0.35 + 0.65 * ownShare) * (1.0 - 0.55 * smoothstep(0.7, 1.0, tie));
    col = mix(own, col, 0.18);
  }
  return vec4f(col + vec3f(vu.hot * 0.06), 1.0);
}
`
