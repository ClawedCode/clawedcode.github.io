import{r as p,j as r}from"./react-vendor-CDf3ejbn.js";import{E as Lt}from"./ExperimentNav-B-56-whG.js";import"./experiments-DDEUtnMs.js";import"./router-vendor-DTE_yBIO.js";const Ve=10,ze=`
const K: u32 = ${Ve}u;
const BIG: f32 = 1e30;
const NONE: u32 = 0xffffffffu;

struct U {
  w: u32, h: u32, n: u32, step: u32,
  lrPos: f32, lrScale: f32, lrRot: f32, lrCol: f32,
  b1t: f32, b2t: f32, sMin: f32, sMax: f32,
};
`,Kt=ze+`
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
`,Vt=ze+`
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
`,He=8,Ht=ze+`
const CH: u32 = ${He}u;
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
`,Yt=ze+`
const CH: u32 = ${He}u;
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
`,Xt=ze+`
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
`,s=192,_=s*s,J=512,Je=560,Jt=Math.log(.35),Qt=Math.log(48),Zt=.9,er=.999;class rt extends Error{}const $e=e=>{let l=e>>>0;return()=>{l=l+1831565813>>>0;let c=l;return c=Math.imul(c^c>>>15,c|1),c^=c+Math.imul(c^c>>>7,c|61),((c^c>>>14)>>>0)/4294967296}},Tt=(e,l,c)=>{const i=new Float64Array(e.length);let u=0;for(let m=0;m<e.length;m++)u+=Math.max(e[m],0),i[m]=u;const d=[];if(u<=0)return d;for(let m=0;m<l;m++){const f=c()*u;let b=0,S=i.length-1;for(;b<S;){const N=b+S>>1;i[N]<f?b=N+1:S=N}d.push(b)}return d},qt=(e,l)=>{const c=new Float32Array(_);let i=0;for(let d=0;d<s;d++)for(let m=0;m<s;m++){const f=d*s+m,b=(d*s+Math.min(m+1,s-1))*3,S=(d*s+Math.max(m-1,0))*3,N=(Math.min(d+1,s-1)*s+m)*3,R=(Math.max(d-1,0)*s+m)*3;let A=0;for(let q=0;q<3;q++){const T=e[b+q]-e[S+q],re=e[N+q]-e[R+q];A+=Math.sqrt(T*T+re*re)}c[f]=A,i+=A}const u=1/_;for(let d=0;d<_;d++)c[d]=(.7*(i>0?c[d]/i:u)+.3*u)*l[d];return c};async function tr(e,{onLost:l}={}){if(!navigator.gpu)throw new rt("This browser has no WebGPU.");const c=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!c)throw new rt("WebGPU is present but no GPU adapter was offered.");const i=await c.requestDevice();let u=!0;i.lost.then(y=>{u&&y.reason!=="destroyed"&&l?.(y.message||"GPU device lost")});const d=e.getContext("webgpu"),m=navigator.gpu.getPreferredCanvasFormat();d.configure({device:i,format:m,alphaMode:"opaque"});const f=GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC,b=GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST,S=(y,w)=>i.createBuffer({size:y,usage:w}),N=J*32,R=S(N,f),A=S(N,f),q=S(N,f),T=S(N,f),re=S(J*4,f),xe=S(J*He*9*4,f),Te=S(J*4,f),U=S(_*16,f),Me=S(_*Ve*4,f),ce=S(_*16,f),Se=S(_*16,f),ne=S(48,b),qe=S(32,b),Q=GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST,he=S(_*16,Q),Z=S(N*3+J*4,Q),ge=y=>i.createComputePipeline({layout:"auto",compute:{module:i.createShaderModule({code:y}),entryPoint:"main"}}),ue=ge(Kt),me=ge(Vt),je=ge(Ht),ye=ge(Yt),ae=i.createShaderModule({code:Xt}),Re=i.createRenderPipeline({layout:"auto",vertex:{module:ae,entryPoint:"vs"},fragment:{module:ae,entryPoint:"fs",targets:[{format:m}]},primitive:{topology:"triangle-list"}}),V=(y,w)=>i.createBindGroup({layout:y.getBindGroupLayout(0),entries:w.map((C,B)=>({binding:B,resource:{buffer:C}}))}),be=V(ue,[ne,R,A,Te]),Ce=V(me,[ne,R,A,U,Me,ce,Se,Te]),De=V(je,[ne,R,A,Me,ce,Se,xe,U,Te]),Ye=V(ye,[ne,R,xe,q,T,re]),Ge=V(Re,[qe,R,A,U,ce]),H=new Float32Array(_*4);let W=0,Y=0,de=0,se=!1,Pe=!1,j=0,Ne=e.width||1,ie=e.height||1;const Be=new ArrayBuffer(48),ve=new Uint32Array(Be),ee=new Float32Array(Be),O=()=>{const y=Y-de,w=.3+.7*Math.exp(-y/1400);ve[0]=s,ve[1]=s,ve[2]=W,ve[3]=Y,ee[4]=.16*w,ee[5]=.016*w,ee[6]=.02*w,ee[7]=.014*w,ee[8]=1-Zt**(Y+1),ee[9]=1-er**(Y+1),ee[10]=Jt,ee[11]=Qt,i.queue.writeBuffer(ne,0,Be)},z=()=>{O();const y=i.createCommandEncoder(),w=y.beginComputePass();w.setPipeline(ue),w.setBindGroup(0,be),w.dispatchWorkgroups(Math.ceil(Math.max(W,1)/64)),w.setPipeline(me),w.setBindGroup(0,Ce),w.dispatchWorkgroups(s/8,s/8),w.end(),i.queue.submit([y.finish()])};return{get n(){return W},get steps(){return Y},get busy(){return se},get inflight(){return j},setTarget(y,w){for(let C=0;C<_;C++)H[C*4]=y[C*3],H[C*4+1]=y[C*3+1],H[C*4+2]=y[C*3+2],H[C*4+3]=w[C];i.queue.writeBuffer(U,0,H)},patchTarget(y,w,C,B){const M=Math.max(0,C),$=Math.min(s,B);if(!($<=M)){for(let E=M*s;E<$*s;E++)H[E*4]=y[E*3],H[E*4+1]=y[E*3+1],H[E*4+2]=y[E*3+2],H[E*4+3]=w[E];i.queue.writeBuffer(U,M*s*16,H,M*s*4,($-M)*s*4),de=Math.max(de,Y-400)}},seed(y,w,C,B=1){const M=$e(B),$=Tt(qt(y,w),C,M),E=Math.log(Math.min(9,Math.max(2.2,.4*Math.sqrt(_/Math.max(C,1))))),oe=new Float32Array(J*8);$.forEach((te,Oe)=>{const fe=te%s,Xe=te/s|0;oe.set([fe+M(),Xe+M(),E,E,M()*Math.PI,y[te*3],y[te*3+1],y[te*3+2]],Oe*8)}),W=$.length,Y=0,de=0,i.queue.writeBuffer(R,0,oe);const X=new Float32Array(J*8);i.queue.writeBuffer(q,0,X),i.queue.writeBuffer(T,0,X),z()},step(y,w=2){if(se||W===0||j>=w)return!1;for(let C=0;C<y;C++){O();const B=i.createCommandEncoder(),M=B.beginComputePass();M.setPipeline(ue),M.setBindGroup(0,be),M.dispatchWorkgroups(Math.ceil(W/64)),M.setPipeline(me),M.setBindGroup(0,Ce),M.dispatchWorkgroups(s/8,s/8),M.setPipeline(je),M.setBindGroup(0,De),M.dispatchWorkgroups(W,He),M.setPipeline(ye),M.setBindGroup(0,Ye),M.dispatchWorkgroups(Math.ceil(W/64)),M.end(),i.queue.submit([B.finish()]),Y+=1}return z(),j+=1,i.queue.onSubmittedWorkDone().then(()=>{j-=1},()=>{j=0}),!0},async readStats(){if(Pe||!u)return null;Pe=!0;const y=i.createCommandEncoder();y.copyBufferToBuffer(ce,0,he,0,_*16),i.queue.submit([y.finish()]);try{await he.mapAsync(GPUMapMode.READ)}catch{return Pe=!1,null}const w=new Float32Array(he.getMappedRange().slice(0));return he.unmap(),Pe=!1,w},async edit(y){if(se||!u)return!1;se=!0;const w=i.createCommandEncoder();w.copyBufferToBuffer(R,0,Z,0,N),w.copyBufferToBuffer(q,0,Z,N,N),w.copyBufferToBuffer(T,0,Z,N*2,N),w.copyBufferToBuffer(re,0,Z,N*3,J*4),i.queue.submit([w.finish()]);try{await Z.mapAsync(GPUMapMode.READ)}catch{return se=!1,!1}const C=new Float32Array(Z.getMappedRange().slice(0));if(Z.unmap(),!u)return!1;const B=J*8,M={p:C.subarray(0,B),m:C.subarray(B,B*2),v:C.subarray(B*2,B*3),imp:C.subarray(B*3,B*3+J),n:W};return W=Math.max(0,Math.min(J,y(M))),de=Y,i.queue.writeBuffer(R,0,M.p),i.queue.writeBuffer(q,0,M.m),i.queue.writeBuffer(T,0,M.v),z(),se=!1,!0},resize(y,w){Ne=Math.max(1,y),ie=Math.max(1,w),e.width=Ne,e.height=ie},render(y,w,C=0,B=3){if(!u||j>=B)return;const M=new ArrayBuffer(32),$=new Uint32Array(M),E=new Float32Array(M);$[0]=s,$[1]=s,$[2]=W,$[3]=y,E[4]=Ne,E[5]=ie,E[6]=w,E[7]=C,i.queue.writeBuffer(qe,0,M);const oe=i.createCommandEncoder(),X=oe.beginRenderPass({colorAttachments:[{view:d.getCurrentTexture().createView(),loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:1}}]});X.setPipeline(Re),X.setBindGroup(0,Ge),X.draw(3),X.end(),i.queue.submit([oe.finish()])},destroy(){u=!1,i.destroy()}}}const wt=(e,l)=>{const c=[...l].sort((u,d)=>d-u);let i=e.n;for(const u of c){if(u>=i)continue;const d=i-1;if(u!==d){for(const m of[e.p,e.m,e.v])m.copyWithin(u*8,d*8,d*8+8);e.imp[u]=e.imp[d]}i-=1}return i},nt=4,kt=s*nt,Gt=()=>{const e=document.createElement("canvas");e.width=kt,e.height=kt;const l=e.getContext("2d");return l.scale(nt,nt),{c:e,ctx:l}},Qe=e=>{const l=document.createElement("canvas");l.width=s,l.height=s;const c=l.getContext("2d",{willReadFrequently:!0});c.imageSmoothingEnabled=!0,c.imageSmoothingQuality="high",c.drawImage(e,0,0,s,s);const i=c.getImageData(0,0,s,s).data,u=new Float32Array(_*3);for(let d=0;d<_;d++)u[d*3]=i[d*4]/255,u[d*3+1]=i[d*4+1]/255,u[d*3+2]=i[d*4+2]/255;return u},It=(e,l,c,i)=>{e.lineCap="round";for(let u=0;u<c;u++){const d=l()*s,m=l()*s,f=-1.2+l()*.5+Math.sin(d*.03)*.3,b=4+l()*7;e.strokeStyle=i(l()),e.lineWidth=.35+l()*.5,e.beginPath(),e.moveTo(d,m),e.quadraticCurveTo(d+Math.cos(f)*b*.5+1,m+Math.sin(f)*b*.5,d+Math.cos(f)*b,m+Math.sin(f)*b),e.stroke()}};function rr(e){const l=$e(7),c=e.createRadialGradient(96,104,10,96,104,150);c.addColorStop(0,"#2a2236"),c.addColorStop(1,"#09070d"),e.fillStyle=c,e.fillRect(0,0,s,s),It(e,l,900,m=>`rgba(${120+m*60}, ${110+m*50}, ${150+m*60}, ${.07+m*.1})`);const i=()=>{e.beginPath(),e.moveTo(22,104),e.bezierCurveTo(50,50,142,46,172,98),e.bezierCurveTo(144,150,52,156,22,104),e.closePath()};e.save(),i(),e.clip();const u=e.createRadialGradient(98,101,4,98,101,52);u.addColorStop(0,"#fff1a0"),u.addColorStop(.35,"#e7d457"),u.addColorStop(.72,"#93ad35"),u.addColorStop(1,"#2d4214"),e.fillStyle="#1c2410",e.fillRect(0,0,s,s),e.fillStyle=u,e.beginPath(),e.arc(98,101,50,0,Math.PI*2),e.fill();for(let m=0;m<90;m++){const f=l()*Math.PI*2,b=12+l()*8,S=30+l()*18;e.strokeStyle=`rgba(${90+l()*60}, ${70+l()*60}, 20, ${.18+l()*.2})`,e.lineWidth=.6,e.beginPath(),e.moveTo(98+Math.cos(f)*b,101+Math.sin(f)*b),e.lineTo(98+Math.cos(f)*S,101+Math.sin(f)*S),e.stroke()}e.fillStyle="rgba(20, 28, 8, 0.85)",e.beginPath(),e.arc(98,101,50,0,Math.PI*2),e.arc(98,101,46,0,Math.PI*2,!0),e.fill(),e.fillStyle="#040306",e.beginPath(),e.ellipse(98,101,5.2,38,0,0,Math.PI*2),e.fill();const d=e.createRadialGradient(118,80,0,118,80,14);d.addColorStop(0,"rgba(255,255,240,0.5)"),d.addColorStop(1,"rgba(255,255,240,0)"),e.fillStyle=d,e.beginPath(),e.arc(118,80,14,0,Math.PI*2),e.fill(),e.fillStyle="#fffbea",e.beginPath(),e.roundRect(111,73.5,14,13,2),e.fill(),e.fillStyle="rgba(70, 80, 30, 0.95)",e.fillRect(117.2,73.5,1.6,13),e.fillRect(111,79.2,14,1.6),e.restore(),i(),e.strokeStyle="#030205",e.lineWidth=3.2,e.stroke()}function nr(e){const l=$e(11);e.fillStyle="#1f1424",e.fillRect(0,0,s,s),It(e,l,260,u=>`rgba(${70+u*40}, ${40+u*30}, ${80+u*40}, 0.12)`);const c=e.createLinearGradient(0,22,0,140);c.addColorStop(0,"#0b1240"),c.addColorStop(.7,"#33286b"),c.addColorStop(1,"#7a4b7c"),e.fillStyle=c,e.fillRect(30,22,132,118);for(let u=0;u<26;u++){const d=32+l()*128,m=24+l()*80;e.fillStyle=`rgba(255, 245, 220, ${.35+l()*.6})`,e.beginPath(),e.arc(d,m,.5+l()*.7,0,Math.PI*2),e.fill()}const i=e.createRadialGradient(132,52,14,132,52,40);i.addColorStop(0,"rgba(255, 236, 190, 0.35)"),i.addColorStop(1,"rgba(255, 236, 190, 0)"),e.fillStyle=i,e.fillRect(30,22,132,118),e.fillStyle="#f6ecd0",e.beginPath(),e.arc(132,52,15,0,Math.PI*2),e.fill(),e.fillStyle="rgba(170, 150, 120, 0.45)";for(const[u,d,m]of[[127,47,3.5],[137,58,2.6],[139,46,1.8]])e.beginPath(),e.arc(u,d,m,0,Math.PI*2),e.fill();e.fillStyle="#0a0a1c",e.beginPath(),e.moveTo(30,140),e.lineTo(30,118),e.lineTo(52,118),e.lineTo(52,106),e.lineTo(70,96),e.lineTo(88,106),e.lineTo(88,122),e.lineTo(112,122),e.lineTo(112,112),e.lineTo(162,112),e.lineTo(162,140),e.fill(),e.fillStyle="#ffcf6a",e.fillRect(60,110,4,5),e.fillRect(140,118,4,4),e.fillStyle="#3a2418",e.fillRect(26,18,140,5),e.fillRect(26,18,5,126),e.fillRect(161,18,5,126),e.fillRect(94,18,4,126),e.fillRect(26,78,140,4),e.fillStyle="#6b4a35",e.fillRect(18,140,156,10),e.fillStyle="#2a1a12",e.fillRect(18,150,156,4),e.fillStyle="#050407",e.beginPath(),e.moveTo(52,141),e.bezierCurveTo(46,120,52,100,62,92),e.lineTo(60,78),e.lineTo(68,86),e.bezierCurveTo(72,84,76,84,80,86),e.lineTo(88,78),e.lineTo(86,93),e.bezierCurveTo(96,102,98,124,92,141),e.closePath(),e.fill(),e.lineWidth=4,e.strokeStyle="#050407",e.lineCap="round",e.beginPath(),e.moveTo(90,140),e.bezierCurveTo(112,142,118,128,108,120),e.stroke(),e.fillStyle="#e8f06a",e.beginPath(),e.ellipse(68.5,93,2.2,1.4,0,0,Math.PI*2),e.ellipse(79.5,93,2.2,1.4,0,0,Math.PI*2),e.fill()}function xt(e){e.fillStyle="#efe6d6",e.fillRect(0,0,s,s);const l=$e(3);for(let c=0;c<500;c++)e.fillStyle=`rgba(120, 100, 70, ${l()*.05})`,e.fillRect(l()*s,l()*s,1+l()*2,1);e.strokeStyle="#2b1d3a",e.lineCap="round",e.lineJoin="round",e.lineWidth=3,e.beginPath(),e.moveTo(60,120),e.bezierCurveTo(56,92,64,74,72,66),e.lineTo(70,46),e.lineTo(84,60),e.bezierCurveTo(92,57,100,57,108,60),e.lineTo(122,46),e.lineTo(120,66),e.bezierCurveTo(130,76,136,96,130,120),e.stroke(),e.fillStyle="#2b1d3a",e.beginPath(),e.arc(84,84,3,0,Math.PI*2),e.arc(108,84,3,0,Math.PI*2),e.fill()}const Mt=[{id:"void",label:"void ink",color:"#2b1d3a"},{id:"ember",label:"ember ink",color:"#e0582a"},{id:"tide",label:"tide ink",color:"#1d8f8a"},{id:"paper",label:"paper (erase)",color:"#efe6d6"}],K=[{id:"eye",title:"the eye",budget:36,goal:22,line:"the first thing a void cat keeps is an eye. it gets 36 splats to hold it with. the slit and the little window caught in the cornea are the parts it cannot lose.",hint:"new splats grow where the error is worst, and fur is all error. paint attention on the slit and the reflection so their error counts for more, then begin again: the new seed follows your attention. forget splats spent on fur.",keepsakes:[{id:"slit",label:"slit pupil",x:98,y:101,r:20,db:26,lx:98,ly:129,anchor:"middle"},{id:"glint",label:"window in the eye",x:118,y:80,r:10,db:23,lx:118,ly:65,anchor:"middle"}],draw:rr},{id:"window",title:"the window",budget:44,goal:25,line:"the window it saw in the eye. a moon, a roofline, someone small on the sill. 44 splats. the moon is easy. two lit eyes the size of a fingernail are not.",hint:"eyes this small drown in the dark around them. a splat has to land on each one and shrink to fit. use attention to pull the sampler there.",keepsakes:[{id:"eyes",label:"eyes on the sill",x:74,y:93,r:9,db:26,lx:86,ly:104,anchor:"start"},{id:"ears",label:"ears against the sky",x:74,y:82,r:14,db:25,lx:74,ly:64,anchor:"middle"},{id:"moon",label:"the moon",x:132,y:52,r:18,db:20,lx:132,ly:80,anchor:"middle"}],draw:nr},{id:"mark",title:"your mark",budget:128,goal:30,line:"now give it something of yours. ink on the paper, or drop in a picture: it never leaves this page. 128 splats chase every stroke while you draw.",hint:"ink while it recalls. each stroke is new error, and new splats grow into it. draw more than 128 splats can follow and it blurs, so forget what you can spare.",keepsakes:[],needsInk:!0,draw:xt},{id:"forget",title:"forgetting",budget:128,goal:null,finale:!0,line:"every memory costs numbers, eight per splat. turn the keep dial down and the least important splats are forgotten first. the rest move to cover for them.",hint:"a splat is important when it carries a lot of the picture inside its pixels' top ten. paint attention on what you want to survive, then keep 24 or fewer.",keepsakes:[],keepGoal:24,draw:xt}],St=e=>{const{c:l,ctx:c}=Gt();return e.draw(c),l},ar=e=>{const{c:l,ctx:c}=Gt(),i=Math.max(s/e.width,s/e.height),u=e.width*i,d=e.height*i;return c.drawImage(e,(s-u)/2,(s-d)/2,u,d),l},sr=e=>{const l=[];for(let c=Math.floor(e.y-e.r);c<=Math.ceil(e.y+e.r);c++)for(let i=Math.floor(e.x-e.r);i<=Math.ceil(e.x+e.r);i++)i<0||c<0||i>=s||c>=s||(i+.5-e.x)**2+(c+.5-e.y)**2<=e.r*e.r&&l.push(c*s+i);return l},jt=(e,l,c)=>{let i=0,u=0;const d=f=>{for(let b=0;b<3;b++){const N=Math.min(1,Math.max(0,l[f*4+b]))-e[f*3+b];i+=N*N}u+=3};if(c)c.forEach(d);else for(let f=0;f<_;f++)d(f);const m=i/Math.max(u,1);return m<=1e-10?60:Math.min(60,-10*Math.log10(m))};function ir(){let e=null,l=null,c=null,i=[],u=!1;const d=()=>{if(e)return e;const f=window.AudioContext||window.webkitAudioContext;if(!f)return null;e=new f,l=e.createGain(),l.gain.value=u?0:.5,l.connect(e.destination),c=e.createBiquadFilter(),c.type="lowpass",c.frequency.value=260,c.Q.value=4;const b=e.createGain();return b.gain.value=.07,c.connect(b).connect(l),i=[55,82.4,110.2].map((S,N)=>{const R=e.createOscillator();return R.type=N===1?"triangle":"sawtooth",R.frequency.value=S,R.detune.value=(N-1)*6,R.connect(c),R.start(),R}),e},m=(f,b=.5,S=.12,N="sine")=>{if(!e||u)return;const R=e.currentTime,A=e.createOscillator(),q=e.createGain();A.type=N,A.frequency.setValueAtTime(f,R),q.gain.setValueAtTime(0,R),q.gain.linearRampToValueAtTime(S,R+.01),q.gain.exponentialRampToValueAtTime(1e-4,R+b),A.connect(q).connect(l),A.start(R),A.stop(R+b+.05)};return{wake(){const f=d();f&&f.state==="suspended"&&f.resume()},setMuted(f){u=f,l&&l.gain.setTargetAtTime(f?0:.5,e.currentTime,.05)},fidelity(f){e&&c.frequency.setTargetAtTime(220+2400*Math.max(0,Math.min(1,f))**2,e.currentTime,.25)},grow(f){const b=[0,3,5,7,10,12,15];m(440*2**(b[f%b.length]/12),.35,.07,"triangle")},forget(){if(!e||u)return;const f=e.currentTime,b=Math.floor(e.sampleRate*.25),S=e.createBuffer(1,b,e.sampleRate),N=S.getChannelData(0);for(let T=0;T<b;T++)N[T]=(Math.random()*2-1)*(1-T/b);const R=e.createBufferSource();R.buffer=S;const A=e.createBiquadFilter();A.type="bandpass",A.frequency.value=1800;const q=e.createGain();q.gain.setValueAtTime(.08,f),R.connect(A).connect(q).connect(l),R.start(f)},keep(){[523.3,659.3,784].forEach((f,b)=>setTimeout(()=>m(f,1.2,.07),b*90))},destroy(){i.forEach(f=>{try{f.stop()}catch{}}),e?.close(),e=null}}}const Et="splat-recall-v1",or=4,Rt=110,lr=16,cr=6,Ct=9,ur=140,Pt=[{id:"recall",label:"recall",key:"1",tip:"the memory itself: every pixel is the normalized blend of its ten strongest splats, evaluated fresh at screen resolution. there are no pixels stored."},{id:"splats",label:"splats",key:"2",tip:"x-ray: each gaussian drawn at one sigma in its own colour, centre dotted. watch them stretch, rotate and crowd the detail."},{id:"owners",label:"owners",key:"3",tip:"which splat carries the most weight at each pixel. dark seams are where two splats nearly tie, the blend at work."},{id:"error",label:"error",key:"4",tip:"what the optimizer is fighting: brighter is wrong. striped teal is your attention, which weighs the loss and pulls new splats in."}],Ze=[{id:"attend",label:"attend",key:"A",tip:"paint attention: the loss weighs these pixels up to 9x, and new splats are sampled here."},{id:"forget",label:"forget",key:"F",tip:"forget the splats under the brush. the budget they free regrows wherever error and attention are highest."},{id:"ink",label:"ink",key:"I",tip:"ink on the memory itself. the splats chase the new error live."}],Nt=()=>{try{const e=window.localStorage.getItem(Et),l=e?JSON.parse(e):null;return!l||typeof l!="object"?{kept:{},at:0}:{kept:l.kept&&typeof l.kept=="object"?l.kept:{},at:Number(l.at)||0}}catch{return{kept:{},at:0}}},Bt=e=>{try{window.localStorage.setItem(Et,JSON.stringify(e))}catch{}},At=e=>{let l=1;for(let c=0;c<K.length-1&&e[K[c].id];c++)l=c+2;return Math.min(l,K.length)},et=e=>e==null?"--":(Math.floor(e*10)/10).toFixed(1),tt=()=>new Float32Array(_).fill(1);function gr({category:e,experiment:l}){const[c,i]=p.useState(Nt),[u,d]=p.useState(()=>{const t=Nt();return Math.max(0,Math.min(t.at,At(t.kept)-1))}),[m,f]=p.useState("intro"),[b,S]=p.useState("loading"),[N,R]=p.useState(""),[A,q]=p.useState(0),[T,re]=p.useState(()=>K[u]?.needsInk?"ink":"attend"),[xe,Te]=p.useState(0),[U,Me]=p.useState(10),[ce,Se]=p.useState(!0),[ne,qe]=p.useState(!1),[Q,he]=p.useState(null),[Z,ge]=p.useState([]),[ue,me]=p.useState(null),[je,ye]=p.useState(K[K.length-1].budget),[ae,Re]=p.useState(null),[V,be]=p.useState(null),[Ce,De]=p.useState(!1),[Ye,Ge]=p.useState([]),[H,W]=p.useState([]),[Y,de]=p.useState(!1),[se,Pe]=p.useState(()=>window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??!1),j=K[u],Ne=p.useRef(null),ie=p.useRef(null),Be=p.useRef(null),ve=p.useRef(null),ee=p.useRef(null),O=p.useRef(null),z=p.useRef(null),F=p.useRef(null),y=p.useRef(tt()),w=p.useRef(null),C=p.useRef(null),B=p.useRef(0),M=p.useRef(!1),$=p.useRef(0),E=p.useRef(0),oe=p.useRef(0),X=p.useRef(null),te=p.useRef([]),Oe=p.useRef(0),fe=p.useRef({}),Xe=p.useMemo(()=>j.keepsakes.map(sr),[j]),Ie=j.finale?Math.min(je,j.budget):j.budget;fe.current={memIndex:u,memory:j,running:ce,lens:A,budget:Ie,masks:Xe,phase:m,reduced:se,ending:ae,inked:Y},p.useEffect(()=>{const t=window.matchMedia?.("(prefers-reduced-motion: reduce)");if(!t)return;const n=()=>Pe(t.matches);return t.addEventListener("change",n),()=>t.removeEventListener("change",n)},[]),p.useEffect(()=>(z.current=ir(),()=>z.current?.destroy()),[]);const Ue=p.useCallback(()=>{const t=Be.current;if(!t)return;const n=t.getContext("2d"),a=n.createImageData(s,s),h=y.current;for(let o=0;o<_;o++){const v=Math.min(1,(h[o]-1)/(Ct-1));a.data[o*4]=110,a.data[o*4+1]=255,a.data[o*4+2]=220,a.data[o*4+3]=Math.round(v*120)}n.putImageData(a,0,0)},[]),Ee=p.useCallback(()=>{const t=ve.current,n=F.current;if(!t||!n)return;const a=t.getContext("2d"),h=a.createImageData(s,s);for(let o=0;o<_;o++)h.data[o*4]=n[o*3]*255,h.data[o*4+1]=n[o*3+1]*255,h.data[o*4+2]=n[o*3+2]*255,h.data[o*4+3]=255;a.putImageData(h,0,0)},[]),we=p.useCallback((t,{rgb:n,keepAttention:a=!1}={})=>{const h=K[t];let o=n;o||(o=h.finale&&C.current?C.current.slice():Qe(St(h))),F.current=o,a||(y.current=tt()),w.current=null,B.current=0,M.current=!1,$.current=0,E.current=0,oe.current=0,te.current=[],ge([]),he(null),me(null),Re(null),Ge([]),h.finale&&ye(h.budget);const v=O.current;v&&(v.setTarget(o,y.current),v.seed(o,y.current,Math.ceil(h.budget/2),17+t)),Ue(),Ee()},[Ue,Ee]);p.useEffect(()=>{let t=!1,n=null;return tr(Ne.current,{onLost:a=>{S("lost"),R(a)}}).then(a=>{if(t){a.destroy();return}n=a,O.current=a;const h=ie.current?.getBoundingClientRect(),o=Math.min(window.devicePixelRatio||1,2);h&&a.resize(Math.min(Je,Math.round(h.width*o)),Math.min(Je,Math.round(h.width*o))),S("ok"),we(fe.current.memIndex)}).catch(a=>{t||(S(a instanceof rt?"unavailable":"lost"),R(a.message||String(a)),F.current=Qe(St(K[fe.current.memIndex])),Ee())}),()=>{t=!0,O.current=null,n?.destroy()}},[we,Ee]),p.useEffect(()=>{const t=ie.current;if(!t||typeof ResizeObserver>"u")return;const n=new ResizeObserver(([a])=>{const h=Math.min(window.devicePixelRatio||1,2),o=Math.min(Je,Math.round(a.contentRect.width*h));O.current?.resize(o,o)});return n.observe(t),()=>n.disconnect()},[]);const at=p.useCallback(t=>{const n=O.current,a=F.current;if(!n||!a||t<=0)return;const h=w.current,o=y.current;let v;if(h){v=new Float32Array(_);for(let k=0;k<_;k++){const P=Math.abs(h[k*4]-a[k*3])+Math.abs(h[k*4+1]-a[k*3+1])+Math.abs(h[k*4+2]-a[k*3+2]);v[k]=P*P*o[k]*o[k]}}else v=qt(a,o);const g=$e(n.steps*31+7),G=Tt(v,t,g),D=[];n.edit(k=>{let P=k.n;for(const x of G){if(P>=J)break;const I=x%s,L=x/s|0,pe=Math.log(2.4);k.p.set([I+g(),L+g(),pe,pe,g()*Math.PI,a[x*3],a[x*3+1],a[x*3+2]],P*8),k.m.fill(0,P*8,P*8+8),k.v.fill(0,P*8,P*8+8),D.push({x:I+.5,y:L+.5}),P+=1}return P}).then(k=>{if(!k||!D.length||(E.current+=1,z.current?.grow(E.current),fe.current.reduced))return;const P=++Oe.current;Ge(x=>[...x.slice(-3),{id:P,pts:D.slice(0,48)}]),setTimeout(()=>Ge(x=>x.filter(I=>I.id!==P)),1100)})},[]),st=p.useCallback((t,n)=>{const a=O.current;if(!a||!t.length)return;let h=0;a.edit(o=>{const v=[];for(let g=0;g<o.n;g++){const G=o.p[g*8],D=o.p[g*8+1];t.some(k=>(k.x-G)**2+(k.y-D)**2<=n*n)&&v.push(g)}return h=v.length,wt(o,v)}).then(o=>{o&&h&&(z.current?.forget(),$.current=a.steps-Rt+40)})},[]),it=p.useCallback(t=>{const n=O.current;n&&n.edit(a=>{if(a.n<=t)return a.n;const h=Math.min(a.n-t,Math.max(1,Math.ceil(a.n*.03))),o=Array.from({length:a.n},(v,g)=>g).sort((v,g)=>a.imp[v]-a.imp[g]);return wt(a,o.slice(0,h))}).then(a=>{a&&(z.current?.forget(),oe.current=n.steps,B.current=0)})},[]);p.useEffect(()=>{let t=0,n=0,a=0,h=2;const o=performance.now(),v=()=>{t=requestAnimationFrame(v);const g=O.current;if(!g)return;const G=fe.current,D=G.ending;if(G.running&&!D){if(te.current.length&&!g.busy){const x=te.current;te.current=[],st(x.map(I=>({x:I.x,y:I.y})),x[0].r)}const P=g.inflight===0;g.step(h)?P&&h<or&&(h+=1):h>1&&(h-=1),g.n<G.budget&&g.steps-$.current>=Rt&&!g.busy?($.current=g.steps,at(Math.min(G.budget-g.n,Math.ceil(G.memory.budget/8)))):g.n>G.budget&&!g.busy&&g.steps-oe.current>=lr&&it(G.budget)}const k=performance.now();k-a>=15&&(a=k,g.render(G.lens,(k-o)/1e3,0)),k-n>130&&(n=k,g.readStats().then(P=>{if(!P||!F.current||O.current!==g)return;w.current=P;const x=fe.current,I=jt(F.current,P),L=x.memory.keepsakes.map((le,Ke)=>{const _e=jt(F.current,P,x.masks[Ke]);return{id:le.id,db:_e,ok:_e>=le.db}}),pe={db:I,zones:L,n:g.n,steps:g.steps};if(he(pe),ge(le=>[...le.slice(-139),I]),z.current?.fidelity((I-12)/20),x.ending||M.current&&!x.memory.finale)return;const Ae=x.memory.finale?g.n<=x.memory.keepGoal:g.n>=x.memory.budget,Le=x.memory.finale?g.steps-oe.current>260:!0,ke=Ae&&Le&&(x.memory.goal==null||I>=x.memory.goal)&&L.every(le=>le.ok)&&(!x.memory.needsInk||x.inked);if(B.current=ke?B.current+1:0,B.current>=cr){B.current=0,M.current=!0,z.current?.keep(),x.memory.id==="mark"&&(C.current=F.current.slice());const le={db:Math.round(I*10)/10,n:g.n,steps:g.steps};i(Ke=>{const _e={...Ke,kept:{...Ke.kept,[x.memory.id]:le}};return Bt(_e),_e}),x.memory.finale?Re(le):me(le)}}))};return t=requestAnimationFrame(v),()=>cancelAnimationFrame(t)},[at,st,it]);const ot=p.useCallback(t=>{d(t),i(n=>{const a={...n,at:t};return Bt(a),a}),de(!1),re(K[t].needsInk?"ink":"attend"),q(0),Se(!0),we(t)},[we]),lt=t=>{const n=ie.current.getBoundingClientRect();return{x:(t.clientX-n.left)/n.width*s,y:(t.clientY-n.top)/n.height*s}},_t=(t,n,a=1)=>{const h=y.current,o=U,v=Math.max(1,Math.ceil(Math.hypot(n.x-t.x,n.y-t.y)/2));let g=s,G=0;for(let D=0;D<=v;D++){const k=t.x+(n.x-t.x)*D/v,P=t.y+(n.y-t.y)*D/v;for(let x=Math.max(0,Math.floor(P-o));x<Math.min(s,Math.ceil(P+o));x++)for(let I=Math.max(0,Math.floor(k-o));I<Math.min(s,Math.ceil(k+o));I++){const L=Math.hypot(I+.5-k,x+.5-P)/o;if(L>=1)continue;const pe=x*s+I,Ae=1.2*(1-L*L)*a;h[pe]=Math.max(1,Math.min(Ct,h[pe]+Ae))}g=Math.min(g,Math.floor(P-o)),G=Math.max(G,Math.ceil(P+o))}O.current?.patchTarget(F.current,h,g,G),Ue()},zt=(t,n)=>{const a=F.current,h=Mt[xe].color,o=[1,3,5].map(k=>parseInt(h.slice(k,k+2),16)/255),v=Math.max(1.5,U*.45),g=Math.max(1,Math.ceil(Math.hypot(n.x-t.x,n.y-t.y)));let G=s,D=0;for(let k=0;k<=g;k++){const P=t.x+(n.x-t.x)*k/g,x=t.y+(n.y-t.y)*k/g;for(let I=Math.max(0,Math.floor(x-v-1));I<Math.min(s,Math.ceil(x+v+1));I++)for(let L=Math.max(0,Math.floor(P-v-1));L<Math.min(s,Math.ceil(P+v+1));L++){const pe=Math.hypot(L+.5-P,I+.5-x),Ae=Math.max(0,Math.min(1,v-pe+.5));if(Ae<=0)continue;const Le=I*s+L;for(let ke=0;ke<3;ke++)a[Le*3+ke]+=(o[ke]-a[Le*3+ke])*Ae}G=Math.min(G,Math.floor(x-v-1)),D=Math.max(D,Math.ceil(x+v+1))}O.current?.patchTarget(a,y.current,G,D),Ee(),Y||de(!0)},We=(t,n,a)=>{if(T==="attend")_t(t,n,a?.altKey||a?.button===2?-1:1);else if(T==="ink")zt(t,n);else if(T==="forget"&&(te.current.push({x:n.x,y:n.y,r:U}),!se)){const h=++Oe.current;W(o=>[...o.slice(-6),{id:h,x:n.x,y:n.y,r:U}]),setTimeout(()=>W(o=>o.filter(v=>v.id!==h)),600)}},$t=t=>{if(b!=="ok"||m!=="play"||t.target.closest?.(".sr-card, .sr-intro, .sr-fallback, button"))return;t.preventDefault(),z.current?.wake(),t.currentTarget.setPointerCapture?.(t.pointerId);const n=lt(t);X.current={last:n,id:t.pointerId},We(n,n,t)},Dt=t=>{const n=lt(t);be(n);const a=X.current;!a||a.id!==t.pointerId||T==="forget"&&Math.hypot(n.x-a.last.x,n.y-a.last.y)<U*.5||(We(a.last,n,t),a.last=n)},ct=t=>{X.current?.id===t.pointerId&&(X.current=null)},Ot=()=>{y.current=tt(),O.current?.patchTarget(F.current,y.current,0,s),Ue()},ut=async t=>{if(!t||!t.type?.startsWith("image/"))return;const n=await createImageBitmap(t),a=Qe(ar(n));n.close?.(),de(!0),we(u,{rgb:a})},dt=t=>{ye(t),B.current=0},ft=t=>{re(t),t==="forget"&&A===0&&q(1)};p.useEffect(()=>{const t=n=>{if(n.target?.closest?.("input, textarea, select"))return;const a=n.key.toLowerCase(),h=fe.current;if(n.target===ie.current&&h.phase==="play"&&b==="ok"){const o={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]};if(o[a]){n.preventDefault();const v=n.shiftKey?12:4,g=V||{x:s/2,y:s/2},G={x:Math.max(0,Math.min(s,g.x+o[a][0]*v)),y:Math.max(0,Math.min(s,g.y+o[a][1]*v))};be(G),Ce&&We(g,G);return}if(a==="enter"){n.preventDefault(),z.current?.wake();const v=V||{x:s/2,y:s/2};V||be(v),Ce||We(v,v),De(g=>!g);return}}if(h.phase!=="play"){(a==="enter"||a===" ")&&(n.preventDefault(),pt());return}a===" "?(n.preventDefault(),Se(o=>!o)):["1","2","3","4"].includes(a)?q(Number(a)-1):a==="a"?re("attend"):a==="f"?ft("forget"):a==="i"&&h.memory.needsInk?re("ink"):a==="["?Me(o=>Math.max(3,o-2)):a==="]"?Me(o=>Math.min(28,o+2)):a==="r"?we(h.memIndex,{keepAttention:!0,rgb:F.current}):a==="m"?(z.current?.wake(),qe(o=>(z.current?.setMuted(!o),!o))):h.memory.finale&&(a==="arrowleft"||a==="arrowdown")?(n.preventDefault(),ye(o=>Math.max(8,o-8))):h.memory.finale&&(a==="arrowright"||a==="arrowup")&&(n.preventDefault(),ye(o=>Math.min(h.memory.budget,o+8)))};return window.addEventListener("keydown",t),()=>window.removeEventListener("keydown",t)});const pt=()=>{z.current?.wake(),f("play")},Ut=At(c.kept),ht=Pt[A],Wt=Ze.filter(t=>t.id!=="ink"||j.needsInk),gt=Ze.find(t=>t.id===T)||Ze[0],Fe=Q?.n??0,Ft=Array.from({length:j.finale?j.budget:Ie},(t,n)=>n),mt=p.useMemo(()=>{if(Z.length<2)return"";const t=8,n=40;return Z.map((a,h)=>`${(h/(ur-1)*200).toFixed(1)},${(60-(Math.min(n,Math.max(t,a))-t)/(n-t)*60).toFixed(1)}`).join(" ")},[Z]),yt=60-((j.goal??8)-8)/32*60,bt=ae?ae.n*8*2:0,vt=_*3;return r.jsxs("div",{className:`sr-root ${se?"is-reduced":""}`,"data-testid":"splat-recall-root","data-psnr":Q?Q.db.toFixed(2):"","data-splats":Fe,"data-steps":Q?.steps??0,children:[r.jsxs("header",{className:"sr-top",children:[r.jsx("div",{className:"sr-nav",children:r.jsx(Lt,{currentCategory:e?.slug,currentExperiment:l?.slug})}),r.jsxs("div",{className:"sr-title",children:[r.jsx("span",{className:"sr-name",children:"splat.recall()"}),r.jsx("span",{className:"sr-sub",children:"a void cat remembers in gaussians"})]}),r.jsx("nav",{className:"sr-memories","aria-label":"Memories",children:K.map((t,n)=>r.jsxs("button",{type:"button",className:`sr-mem ${n===u?"is-on":""} ${c.kept[t.id]?"is-kept":""}`,disabled:n>=Ut,onClick:()=>ot(n),"aria-current":n===u?"true":void 0,"data-playground-action":`memory-${n}`,"data-testid":`sr-memory-${n}`,children:[r.jsx("span",{className:"sr-mem-i",children:n+1}),r.jsx("span",{className:"sr-mem-t",children:t.title})]},t.id))})]}),r.jsxs("main",{className:"sr-main",children:[r.jsxs("section",{className:"sr-stage-wrap",children:[r.jsxs("div",{ref:ie,className:`sr-stage tool-${T}`,"data-playground-surface":!0,"data-testid":"sr-stage",onPointerDown:$t,onPointerMove:Dt,onPointerUp:ct,onPointerCancel:ct,onPointerLeave:()=>{document.activeElement!==ie.current&&be(null)},onBlur:()=>De(!1),tabIndex:0,onContextMenu:t=>t.preventDefault(),onDragOver:t=>{j.needsInk&&t.preventDefault()},onDrop:t=>{j.needsInk&&(t.preventDefault(),ut(t.dataTransfer.files?.[0]))},role:"application","aria-label":`Memory canvas: ${j.title}. ${gt.tip} With the canvas focused, arrow keys move the brush and Enter puts it down or lifts it.`,children:[r.jsx("canvas",{ref:Ne,className:"sr-canvas"}),r.jsx("canvas",{ref:Be,width:s,height:s,className:`sr-attn ${T==="attend"||A===3?"is-on":""}`,"aria-hidden":"true"}),r.jsxs("svg",{className:"sr-overlay",viewBox:`0 0 ${s} ${s}`,"aria-hidden":"true",children:[j.keepsakes.map((t,n)=>{const a=Q?.zones[n];return r.jsxs("g",{className:`sr-keepsake ${a?.ok?"is-ok":""}`,"data-testid":`sr-keepsake-${t.id}`,"data-db":a?a.db.toFixed(1):"",children:[r.jsx("circle",{cx:t.x,cy:t.y,r:t.r}),r.jsxs("text",{x:t.lx,y:t.ly,textAnchor:t.anchor,children:[t.label," ",et(a?.db),"/",t.db]})]},t.id)}),Ye.map(t=>r.jsx("g",{className:"sr-sprout",children:t.pts.map((n,a)=>r.jsx("circle",{cx:n.x,cy:n.y,r:"3"},a))},t.id)),H.map(t=>r.jsx("circle",{className:"sr-flash",cx:t.x,cy:t.y,r:t.r},t.id)),V&&m==="play"&&r.jsx("circle",{className:`sr-cursor is-${T} ${Ce?"is-down":""}`,cx:V.x,cy:V.y,r:T==="ink"?Math.max(1.5,U*.45):U})]}),b==="unavailable"||b==="lost"?r.jsxs("div",{className:"sr-fallback","data-testid":"sr-fallback",children:[r.jsx("img",{src:"/playground/splat-recall/still.jpg",alt:"A cat's eye rebuilt from soft coloured ellipses"}),r.jsxs("div",{className:"sr-fallback-card",children:[r.jsx("strong",{children:b==="lost"?"the GPU let go of this memory":"this browser cannot run the optimizer"}),r.jsxs("p",{children:["splat.recall() fits dozens of 2D gaussians to a picture with WebGPU compute shaders, several gradient steps every frame. ",b==="lost"?"Reload to try again.":"Open it in a browser with WebGPU (recent Chrome, Edge or Safari) to train it yourself."," Above: a memory it kept on a machine that could."]}),N&&r.jsx("small",{children:N})]})]}):null,m==="intro"&&b!=="unavailable"&&r.jsxs("div",{className:"sr-intro","data-testid":"sr-intro",children:[r.jsx("h1",{children:"splat.recall()"}),r.jsx("p",{children:"a void cat keeps nothing as pixels. it keeps a few dozen soft ellipses and moves them until they look like what it saw."}),r.jsx("p",{className:"sr-intro-small",children:"that is Image-GS, 2D gaussian splatting fit by gradient descent, running live on your GPU. you decide what it pays attention to, and what it forgets."}),r.jsx("button",{type:"button",className:"sr-begin",onClick:pt,"data-playground-primary":!0,"data-testid":"sr-begin",children:"begin recall"})]}),ue&&r.jsxs("div",{className:"sr-card","data-testid":"sr-held",children:[r.jsx("strong",{children:"kept."}),r.jsxs("span",{children:[j.title,": ",ue.db," dB in ",ue.n," splats, ",ue.n*8," numbers, after ",ue.steps," steps."]}),u+1<K.length&&r.jsxs("button",{type:"button",className:"sr-btn is-hot",onClick:()=>ot(u+1),"data-testid":"sr-next",children:["next memory: ",K[u+1].title]}),r.jsx("button",{type:"button",className:"sr-btn",onClick:()=>me(null),"data-testid":"sr-stay",children:"stay and look"})]}),ae&&r.jsxs("div",{className:"sr-card is-ending","data-testid":"sr-ending",children:[r.jsx("strong",{children:"what survives"}),r.jsxs("span",{children:[ae.n," splats. ",ae.n*8," numbers. ",bt.toLocaleString()," bytes at half precision, against ",vt.toLocaleString()," bytes of pixels: ",Math.round(vt/bt),"x smaller, ",ae.db," dB."]}),r.jsx("span",{className:"sr-ending-line",children:"nothing here was stored as an image. it was argued into place, one gradient at a time, and you chose what it was allowed to forget."}),r.jsx("button",{type:"button",className:"sr-btn",onClick:()=>{Re(null),dt(j.budget)},"data-testid":"sr-again",children:"remember more"})]})]}),r.jsxs("p",{className:"sr-lens-tip","aria-live":"polite",children:[r.jsx("b",{children:ht.label})," ",ht.tip]})]}),r.jsxs("aside",{className:"sr-ledger","aria-label":"Recall ledger",children:[r.jsxs("div",{className:"sr-block sr-memory",children:[r.jsxs("div",{className:"sr-kicker",children:["memory ",u+1," of ",K.length]}),r.jsx("h2",{children:j.title}),r.jsx("p",{children:j.line}),r.jsx("p",{className:"sr-hint",children:j.hint})]}),r.jsxs("div",{className:"sr-block sr-fidelity",children:[r.jsxs("div",{className:"sr-db","data-testid":"sr-db",children:[r.jsx("span",{className:"sr-db-v",children:et(Q?.db)}),r.jsx("span",{className:"sr-db-u",children:"dB"}),r.jsx("span",{className:"sr-db-goal",children:j.goal==null?`keep ${j.keepGoal} or fewer`:`hold ${j.goal}+`})]}),r.jsxs("svg",{className:"sr-chart",viewBox:"0 0 200 60",preserveAspectRatio:"none","aria-hidden":"true",children:[j.goal!=null&&r.jsx("line",{x1:"0",x2:"200",y1:yt,y2:yt,className:"sr-chart-goal"}),mt&&r.jsx("polyline",{points:mt})]}),r.jsx("div",{className:"sr-pips","aria-label":`${Fe} of ${Ie} splats placed`,"data-testid":"sr-pips",children:Ft.map(t=>r.jsx("i",{className:`${t<Fe?"is-on":""} ${t>=Ie?"is-cut":""}`},t))}),r.jsxs("div",{className:"sr-count",children:[Fe," / ",Ie," splats · ",Q?.steps??0," steps · K = ",Ve]}),j.keepsakes.length>0&&r.jsx("ul",{className:"sr-zones",children:j.keepsakes.map((t,n)=>{const a=Q?.zones[n],h=a?Math.max(0,Math.min(1,(a.db-10)/(t.db-10))):0;return r.jsxs("li",{className:a?.ok?"is-ok":"",children:[r.jsx("span",{children:t.label}),r.jsx("span",{className:"sr-zone-bar",children:r.jsx("i",{style:{width:`${h*100}%`}})}),r.jsxs("span",{className:"sr-zone-v",children:[et(a?.db)," / ",t.db]})]},t.id)})}),j.finale&&r.jsxs("label",{className:"sr-keep",children:[r.jsxs("span",{children:["keep ",r.jsx("b",{children:je})," splats ",r.jsxs("small",{children:["(goal ",j.keepGoal," or fewer)"]})]}),r.jsx("input",{type:"range",min:"8",max:j.budget,step:"1",value:je,onChange:t=>dt(Number(t.target.value)),"data-playground-action":"keep","data-testid":"sr-keep"})]})]}),r.jsxs("div",{className:"sr-block sr-tools",children:[r.jsx("div",{className:"sr-row",role:"group","aria-label":"Brush",children:Wt.map(t=>r.jsxs("button",{type:"button",className:`sr-btn tool ${T===t.id?"is-on":""}`,onClick:()=>ft(t.id),"aria-pressed":T===t.id,"data-playground-action":`tool-${t.id}`,"data-testid":`sr-tool-${t.id}`,children:[t.label," ",r.jsx("kbd",{children:t.key})]},t.id))}),r.jsx("p",{className:"sr-tool-tip",children:gt.tip}),T==="ink"&&r.jsx("div",{className:"sr-row sr-inks",role:"group","aria-label":"Ink",children:Mt.map((t,n)=>r.jsx("button",{type:"button",className:`sr-ink ${xe===n?"is-on":""}`,style:{"--ink":t.color},onClick:()=>Te(n),"aria-label":t.label,"aria-pressed":xe===n,"data-testid":`sr-ink-${t.id}`},t.id))}),r.jsxs("label",{className:"sr-size",children:[r.jsxs("span",{children:["brush ",r.jsx("kbd",{children:"["}),r.jsx("kbd",{children:"]"})]}),r.jsx("input",{type:"range",min:"3",max:"28",value:U,onChange:t=>Me(Number(t.target.value)),"data-testid":"sr-brush"})]}),r.jsxs("div",{className:"sr-row",children:[r.jsx("button",{type:"button",className:"sr-btn",onClick:Ot,"data-testid":"sr-clear-attention",children:"clear attention"}),j.needsInk&&r.jsxs(r.Fragment,{children:[r.jsx("button",{type:"button",className:"sr-btn",onClick:()=>ee.current?.click(),"data-testid":"sr-bring",children:"bring a picture"}),r.jsx("input",{ref:ee,type:"file",accept:"image/*",hidden:!0,onChange:t=>ut(t.target.files?.[0])})]})]})]}),r.jsxs("div",{className:"sr-block sr-lenses",children:[r.jsx("div",{className:"sr-row",role:"group","aria-label":"Lens",children:Pt.map((t,n)=>r.jsxs("button",{type:"button",className:`sr-btn lens ${A===n?"is-on":""}`,onClick:()=>q(n),"aria-pressed":A===n,"data-playground-action":`lens-${t.id}`,"data-testid":`sr-lens-${t.id}`,children:[t.label," ",r.jsx("kbd",{children:t.key})]},t.id))}),r.jsxs("div",{className:"sr-row",children:[r.jsxs("button",{type:"button",className:`sr-btn is-hot ${ce?"":"is-paused"}`,onClick:()=>{z.current?.wake(),Se(t=>!t)},"aria-pressed":ce,"data-testid":"sr-run",children:[ce?"pause":"recall"," ",r.jsx("kbd",{children:"space"})]}),r.jsxs("button",{type:"button",className:"sr-btn",onClick:()=>we(u,{keepAttention:!0,rgb:F.current}),"data-playground-action":"begin-again","data-testid":"sr-reset",children:["begin again ",r.jsx("kbd",{children:"R"})]}),r.jsxs("button",{type:"button",className:`sr-btn ${ne?"":"is-on"}`,"aria-pressed":!ne,onClick:()=>{z.current?.wake(),z.current?.setMuted(!ne),qe(!ne)},"data-testid":"sr-sound",children:["sound ",r.jsx("kbd",{children:"M"})]})]})]}),r.jsxs("div",{className:"sr-block sr-reference",children:[r.jsx("canvas",{ref:ve,width:s,height:s,"aria-label":"What it saw: the target picture",role:"img"}),r.jsxs("ol",{className:"sr-how",children:[r.jsxs("li",{children:[r.jsx("b",{children:"seed"})," half the budget where the picture's gradient is steep"]}),r.jsxs("li",{children:[r.jsx("b",{children:"blend"})," each pixel from its ",Ve," strongest splats, normalized"]}),r.jsxs("li",{children:[r.jsx("b",{children:"descend"})," eight numbers per splat with Adam, from a hand-derived backward pass"]}),r.jsxs("li",{children:[r.jsx("b",{children:"grow"})," new splats where error × your attention is highest"]})]})]}),r.jsx("p",{className:"sr-credit",children:"after Image-GS: Zhang et al., content-adaptive image representation via 2D gaussians, SIGGRAPH 2025. squared loss here, WebGPU compute."})]})]})]})}export{gr as default};
