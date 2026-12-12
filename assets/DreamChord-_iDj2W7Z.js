import{r as b,j as r}from"./react-vendor-CDf3ejbn.js";import{E as pn}from"./ExperimentNav-B-56-whG.js";import"./experiments-DDEUtnMs.js";import"./router-vendor-DTE_yBIO.js";const Le=28,Se=64,J=128,hn=[[Se,J],[J,J],[J,J],[J,2]],z=(()=>{const e=[];let o=0;for(const[a,s]of hn)e.push({w:o,b:o+a*s,in:a,out:s}),o+=a*s+s;return e})(),pe=z.at(-1).b+2,Xt=.5,gn=5,Ht=Math.PI*(3-Math.sqrt(5)),Ft=(()=>{const e=new Float32Array(Le*2);for(let o=0;o<Le;o++){const a=Xt*Math.pow(gn/Xt,o/(Le-1));e[o*2]=a*Math.cos(o*Ht),e[o*2+1]=a*Math.sin(o*Ht)}return e})(),Ct={lr:.003,beta1:.9,beta2:.99,power:.75,c:.001,mix:.75,muT:-1.2,sigmaT:1.6,ema:.995},ft=e=>{let o=e>>>0;return()=>{o=o+1831565813>>>0;let a=o;return a=Math.imul(a^a>>>15,a|1),a^=a+Math.imul(a^a>>>7,a|61),((a^a>>>14)>>>0)/4294967296}},et=e=>{const o=Math.max(e(),1e-7);return Math.sqrt(-2*Math.log(o))*Math.cos(2*Math.PI*e())},Ut=(e=7)=>{const o=ft(e),a=new Float32Array(pe);return z.forEach((s,u)=>{const l=u===z.length-1,m=Math.sqrt(6/s.in)*(l?.05:1);for(let c=0;c<s.in*s.out;c++)a[s.w+c]=(o()*2-1)*m}),a},sn=(e,o,a,s,u,l,m,c)=>{m[0]=e,m[1]=o,c&&(c[0]=u,c[1]=l);for(let p=0;p<Le;p++){const x=Ft[p*2],j=Ft[p*2+1],f=x*e+j*o,v=Math.sin(f),D=Math.cos(f);if(m[2+p]=v,m[2+Le+p]=D,c){const W=x*u+j*l;c[2+p]=D*W,c[2+Le+p]=-v*W}}const h=2+Le*2,g=s-a;m[h]=s,m[h+1]=g,m[h+2]=Math.cos(Math.PI*s),m[h+3]=Math.cos(Math.PI*g),m[h+4]=Math.sin(Math.PI*s),m[h+5]=Math.sin(Math.PI*g),c&&(c[h]=1,c[h+1]=1,c[h+2]=-Math.PI*Math.sin(Math.PI*s),c[h+3]=-Math.PI*Math.sin(Math.PI*g),c[h+4]=Math.PI*Math.cos(Math.PI*s),c[h+5]=Math.PI*Math.cos(Math.PI*g))},_t=e=>1/(1+Math.exp(-e)),jt=(e,o,a,s)=>{const u=new Float32Array(Se);let l=new Float32Array(J),m=new Float32Array(J);for(let c=0;c<a;c++){sn(o[c*4],o[c*4+1],o[c*4+2],o[c*4+3],0,0,u,null);let h=u;for(let g=0;g<z.length;g++){const p=z[g],x=g===z.length-1,j=x?s:m;for(let f=0;f<p.out;f++){let v=e[p.b+f];const D=p.w+f*p.in;for(let W=0;W<p.in;W++)v+=e[D+W]*h[W];x?j[c*2+f]=v:j[f]=v*_t(v)}if(!x){h=m;const f=l;l=m,m=f}}}return s},on=(e,o)=>{const a=()=>_t(o.muT+o.sigmaT*et(e));let s=a(),u=a();if(u>s){const l=u;u=s,s=l}return e()>=o.mix&&(u=s),[u,s]},mn=(e,o={})=>{const a={...Ct,...o},s=new Float32Array(pe),u=new Float32Array(pe),l=new Float32Array(pe),m=ft(a.seed??1234);let c=0,h=0,g=[],p=[];const x=v=>{v<=h||(h=v,g=[new Float32Array(v*Se),...z.slice(0,-1).map(D=>new Float32Array(v*D.out))],p=[new Float32Array(v*Se),...z.slice(0,-1).map(D=>new Float32Array(v*D.out))])};let j=[],f=[];return{params:e,opts:a,get steps(){return c},reset(){s.fill(0),u.fill(0),c=0},step(v,D,W=64){if(D===0)return 0;x(W),(j.length===0||j[0].length<W*J)&&(j=z.slice(0,-1).map(M=>new Float32Array(W*M.out)),f=z.slice(0,-1).map(M=>new Float32Array(W*M.out)));const U=new Float32Array(W*2),te=new Float32Array(W),Z=new Float32Array(W*2),he=new Float32Array(Se),Q=new Float32Array(Se);for(let M=0;M<W;M++){const L=Math.floor(m()*D),ee=v[L*2],P=v[L*2+1],N=et(m),q=et(m),[R,F]=on(m,a),K=(1-F)*ee+F*N,C=(1-F)*P+F*q,se=N-ee,I=q-P;U[M*2]=se,U[M*2+1]=I,te[M]=F-R,sn(K,C,R,F,se,I,he,Q),g[0].set(he,M*Se),p[0].set(Q,M*Se)}let ae=0;for(let M=0;M<z.length;M++){const L=z[M],ee=M===z.length-1,P=g[M],N=p[M];for(let q=0;q<W;q++)for(let R=0;R<L.out;R++){let F=e[L.b+R],K=0;const C=L.w+R*L.in,se=q*L.in;for(let I=0;I<L.in;I++){const Ee=e[C+I];F+=Ee*P[se+I],K+=Ee*N[se+I]}if(ee){const I=F,Ee=U[q*2+R]-te[q]*K;Z[q*2+R]=I-Ee}else{const I=_t(F);j[M][q*L.out+R]=F,g[M+1][q*L.out+R]=F*I,p[M+1][q*L.out+R]=K*I*(1+F*(1-I))}}}for(let M=0;M<W;M++){const L=Z[M*2],ee=Z[M*2+1],P=L*L+ee*ee;ae+=P;const N=1/Math.pow(P+a.c,a.power);Z[M*2]=2*N*L/W,Z[M*2+1]=2*N*ee/W}l.fill(0);let $=Z;for(let M=z.length-1;M>=0;M--){const L=z[M],ee=g[M];for(let R=0;R<W;R++)for(let F=0;F<L.out;F++){const K=$[R*L.out+F];if(K===0)continue;l[L.b+F]+=K;const C=L.w+F*L.in,se=R*L.in;for(let I=0;I<L.in;I++)l[C+I]+=K*ee[se+I]}if(M===0)break;const P=z[M-1],N=f[M-1],q=j[M-1];for(let R=0;R<W;R++)for(let F=0;F<L.in;F++){let K=0;for(let I=0;I<L.out;I++)K+=e[L.w+I*L.in+F]*$[R*L.out+I];const C=q[R*P.out+F],se=_t(C);N[R*P.out+F]=K*se*(1+C*(1-se))}$=N}c++;const X=1-Math.pow(a.beta1,c),ge=1-Math.pow(a.beta2,c);for(let M=0;M<pe;M++)s[M]=a.beta1*s[M]+(1-a.beta1)*l[M],u[M]=a.beta2*u[M]+(1-a.beta2)*l[M]*l[M],e[M]-=a.lr*(s[M]/X)/(Math.sqrt(u[M]/ge)+1e-8);return ae/W},_grad:l}},zt=(e,o,a,s=24)=>{const u=new Float32Array(a),l=new Float32Array(a);let m=0;for(let c=0;c<s;c++){const h=c/s*Math.PI,g=Math.cos(h),p=Math.sin(h);for(let j=0;j<a;j++)u[j]=e[j*2]*g+e[j*2+1]*p,l[j]=o[j*2]*g+o[j*2+1]*p;u.sort(),l.sort();let x=0;for(let j=0;j<a;j++)x+=Math.abs(u[j]-l[j]);m+=x/a}return m/s},yn=Array.from({length:Le},(e,o)=>`vec2f(${Ft[o*2].toFixed(6)}, ${Ft[o*2+1].toFixed(6)})`).join(", "),cn=`
const FREQS = ${Le}u;
const D0 = ${Se}u;
const PI = 3.14159265;
const WAVES = array<vec2f, ${Le}>(${yn});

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
`,Bt=`
struct Glob {
  batch: u32, nData: u32, salt: u32, pad0: u32,
  lr: f32, b1: f32, b2: f32, power: f32,
  c: f32, mix: f32, muT: f32, sigT: f32,
  ema: f32, q0: f32, q1: f32, q2: f32,
};
struct State { step: u32, p0: u32, p1: u32, p2: u32 };
`,Wt=`
struct Lay { inDim: u32, outDim: u32, wOff: u32, bOff: u32, batch: u32, act: u32, p0: u32, p1: u32 };
`,wn=cn+Bt+`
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
`,bn=Wt+`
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
`,xn=Bt+`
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
`,vn=Wt+`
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
`,kn=Wt+`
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
`,Mn=Bt+`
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
`,jn=Bt+`
@group(0) @binding(0) var<storage, read_write> S: State;
@compute @workgroup_size(1)
fn main () { S.step = S.step + 1u; }
`,ln=`
struct Step {
  n: u32, salt: u32, fresh: u32, p0: u32,
  r: f32, t: f32, dt: f32, p1: f32,
  rn: f32, tn: f32, p2: f32, p3: f32,
};
`,Pn=cn+ln+`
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
`,Sn=Wt+`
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
`,An=ln+`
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
`,Vt=`
struct View {
  grid: u32, n: u32, p0: u32, p1: u32,
  extent: f32, decay: f32, gain: f32, time: f32,
  ghost: f32, aspect: f32, glow: f32, p2: f32,
};
`,Nn=Vt+`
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
`,Tn=Vt+`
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
`,Rn=Vt+`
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
`,Pt=8192,H=320,ie=1.6,Yt=16,Et=2048;class Kt extends Error{}const Jt=(e,o)=>{const a=[];for(let s=0;s<e;s++){const u=1-s/e,l=1-(s+1)/e;a.push({r:o==="mean"?l:u,t:u,dt:u-l})}return a},Gn=e=>{if(e<900)return .003;const o=Math.min(1,(e-900)/4100);return 6e-4+(.003-6e-4)*.5*(1+Math.cos(Math.PI*o))},un=(e,o)=>Math.max(0,Math.min(1,1-(e-o)/.16)),dn=(e,o)=>{const a=ft(4242),s=Math.min(Et,1024),u=new Float32Array(s*2);for(let m=0;m<s;m++){const c=Math.floor(a()*o);u[m*2]=e[c*2],u[m*2+1]=e[c*2+1]}const l=new Float32Array(s*2);for(let m=0;m<s;m++){const c=Math.floor(a()*o);l[m*2]=e[c*2],l[m*2+1]=e[c*2+1]}return{ref:u,n:s,floor:zt(l,u,s)}};async function Dn(e,{onLost:o,batch:a=1024,dreamN:s=16384}={}){if(!navigator.gpu)throw new Kt("This browser has no WebGPU.");const u=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!u)throw new Kt("WebGPU is present but no GPU adapter was offered.");const l=await u.requestDevice();let m=!0;l.lost.then(d=>{m&&d.reason!=="destroyed"&&o?.(d.message||"GPU device lost")});const c=e.getContext("webgpu"),h=navigator.gpu.getPreferredCanvasFormat();c.configure({device:l,format:h,alphaMode:"opaque"});const g=GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC,p=GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST,x=GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST,j=[],f=(d,y=g)=>{const G=l.createBuffer({size:Math.max(16,Math.ceil(d*4/16)*16),usage:y});return j.push(G),G},v=a,D=s,W=f(pe),U=f(pe),te=f(pe),Z=f(pe),he=f(pe),Q=f(4),ae=f(Pt*2),$=f(16,p),X=[f(v*Se),f(v*J),f(v*J),f(v*J)],ge=[f(v*Se),f(v*J),f(v*J),f(v*J)],M=[null,f(v*J),f(v*J),f(v*J)],L=[null,f(v*J),f(v*J),f(v*J)],ee=f(v*2),P=f(v*2),N=f(v*2),q=f(v),R=f(v*2),F=f(v),K=f(4),C=f(D*4),se=f(D*Se),I=f(D*J),Ee=f(D*J),Fe=f(D*2),tt=f(D*2),Te=f(H*H),nt=f(H*H),ze=f(H*H),rt=f(12,p),Oe=Array.from({length:Yt+1},()=>f(12,p)),Ve=f(Et*2,x),at=f(pe,x),Qe=f(v,x),Re=(d,y,G)=>{const V=f(8,p);return l.queue.writeBuffer(V,0,new Uint32Array([d.in,d.out,d.w,d.b,G,y,0,0])),V},st=z.map((d,y)=>Re(d,y<z.length-1?1:0,v)),ot=z.map((d,y)=>Re(d,y<z.length-1?1:0,D)),me=d=>l.createComputePipeline({layout:"auto",compute:{module:l.createShaderModule({code:d}),entryPoint:"main"}}),T={prep:me(wn),fwd:me(bn),loss:me(xn),bwd:me(vn),wgrad:me(kn),adam:me(Mn),tick:me(jn),qfeat:me(Pn),qfwd:me(Sn),advance:me(An),splat:me(Nn),resolve:me(Tn)},ke=l.createShaderModule({code:Rn}),pt=l.createRenderPipeline({layout:"auto",vertex:{module:ke,entryPoint:"vs"},fragment:{module:ke,entryPoint:"fs",targets:[{format:h}]},primitive:{topology:"triangle-list"}}),ce=(d,y)=>l.createBindGroup({layout:d.getBindGroupLayout(0),entries:y.map((G,V)=>({binding:V,resource:{buffer:G}}))}),ht=ce(T.prep,[$,Q,ae,X[0],ge[0],N,q]),St=z.map((d,y)=>{const G=y===z.length-1;return ce(T.fwd,[st[y],W,X[y],ge[y],G?ee:X[y+1],G?P:ge[y+1],G?K:M[y+1]])}),gt=ce(T.loss,[$,ee,P,N,q,R,F]),Me=[3,2,1].map(d=>ce(T.bwd,[st[d],W,d===3?R:L[d+1],M[d],L[d]])),xe=z.map((d,y)=>ce(T.wgrad,[st[y],y===3?R:L[y+1],X[y],U])),mt=ce(T.adam,[$,Q,U,W,te,Z,he]),it=ce(T.tick,[Q]),yt=[se,I,Ee,I],ct=[I,Ee,I,Fe],lt=z.map((d,y)=>ce(T.qfwd,[ot[y],he,yt[y],ct[y]])),wt=Oe.map(d=>ce(T.qfeat,[d,C,se])),Xe=Oe.map(d=>ce(T.advance,[d,C,Fe,tt])),bt=ce(T.splat,[rt,tt,Te]),At=ce(T.resolve,[rt,Te,nt]),xt=ce(pt,[rt,nt,ze]),ne={...Ct};let Ce=0,Ge=0,_e=1,$e=0,He=!1,Ye=!1,Ke=!1,ut=null,le=0,dt=null;const vt=()=>{const d=new ArrayBuffer(64),y=new Uint32Array(d),G=new Float32Array(d);G[12]=ne.ema,y[0]=v,y[1]=Ce,y[2]=_e,y[3]=0,G[4]=ne.lr,G[5]=ne.beta1,G[6]=ne.beta2,G[7]=ne.power,G[8]=ne.c,G[9]=ne.mix,G[10]=ne.muT,G[11]=ne.sigmaT,l.queue.writeBuffer($,0,d)},qt=(d,y)=>{const G=new ArrayBuffer(48),V=new Uint32Array(G),re=new Float32Array(G);V[0]=y.n,V[1]=y.salt,V[2]=y.fresh?1:0,re[4]=y.r,re[5]=y.t,re[6]=y.dt,re[8]=y.rn,re[9]=y.tn,l.queue.writeBuffer(Oe[d],0,G)},Nt=d=>{const y=Ut(d);l.queue.writeBuffer(W,0,y),l.queue.writeBuffer(he,0,y),l.queue.writeBuffer(te,0,new Float32Array(pe)),l.queue.writeBuffer(Z,0,new Float32Array(pe)),l.queue.writeBuffer(Q,0,new Uint32Array(4)),Ge=0};Nt(7);const Be=d=>Math.ceil(d/64),Je=d=>Math.ceil(d/128),It=(d,y)=>{for(let G=0;G<y;G++)d.setPipeline(T.prep),d.setBindGroup(0,ht),d.dispatchWorkgroups(Be(v)),d.setPipeline(T.fwd),z.forEach((V,re)=>{d.setBindGroup(0,St[re]),d.dispatchWorkgroups(Je(v*V.out))}),d.setPipeline(T.loss),d.setBindGroup(0,gt),d.dispatchWorkgroups(Be(v)),d.setPipeline(T.bwd),[3,2,1].forEach((V,re)=>{d.setBindGroup(0,Me[re]),d.dispatchWorkgroups(Je(v*z[V].in))}),d.setPipeline(T.wgrad),z.forEach((V,re)=>{d.setBindGroup(0,xe[re]),d.dispatchWorkgroups(Je(V.out*(V.in+1)))}),d.setPipeline(T.adam),d.setBindGroup(0,mt),d.dispatchWorkgroups(Je(pe)),d.setPipeline(T.tick),d.setBindGroup(0,it),d.dispatchWorkgroups(1)},Tt=(d,y)=>{d.setPipeline(T.qfwd),z.forEach((G,V)=>{d.setBindGroup(0,lt[V]),d.dispatchWorkgroups(Je(y*G.out))})},Rt=(d,y,G,V)=>{y.forEach((re,ye)=>{const Ae=y[ye+1],De=V+ye;qt(De,{n:G,salt:_e*31+$e*7+ye,fresh:ye===0,r:re.r,t:re.t,dt:re.dt,rn:Ae?Ae.r:0,tn:Ae?Ae.t:0}),d.setPipeline(T.qfeat),d.setBindGroup(0,wt[De]),d.dispatchWorkgroups(Be(G)),Tt(d,G),d.setPipeline(T.advance),d.setBindGroup(0,Xe[De]),d.dispatchWorkgroups(Be(G))})};let kt=e.width,We=e.height;return{kind:"gpu",batch:v,dreamN:D,get steps(){return Ge},get nData(){return Ce},get inflight(){return le},get gpuMs(){return dt},opts:ne,setOpts(d){Object.assign(ne,d)},setData(d,y,G){Ce=Math.min(y,Pt),l.queue.writeBuffer(ae,0,d,0,Ce*2),G&&l.queue.writeBuffer(ze,0,G),ut=Ce>0?dn(d,Ce):null},resetWeights(d=7){Nt(d)},resize(d,y){kt=d,We=y,(e.width!==d||e.height!==y)&&(e.width=d,e.height=y)},frame({train:d=0,dream:y,metric:G=!1,readParams:V=!1,readLoss:re=!1}){$e++,Ce===0&&(d=0),vt();const ye=l.createCommandEncoder(),Ae=ye.beginComputePass();d>0&&It(Ae,d),Ge+=d;const De=G&&!He&&ut;De&&Rt(Ae,[{r:0,t:1,dt:1}],Et,Yt),Ae.end(),De&&ye.copyBufferToBuffer(tt,0,Ve,0,Et*8);const Gt=V&&!Ye;Gt&&ye.copyBufferToBuffer(he,0,at,0,pe*4);const t=re&&!Ke&&d>0;t&&ye.copyBufferToBuffer(F,0,Qe,0,v*4);const i=Math.min(y.n,D),n=new ArrayBuffer(48),k=new Uint32Array(n),A=new Float32Array(n);k[0]=H,k[1]=i,A[4]=ie,A[5]=y.decay,A[6]=y.gain,A[7]=y.time,A[8]=y.ghost,A[9]=kt/Math.max(We,1),A[10]=y.glow??1,l.queue.writeBuffer(rt,0,n);const w=ye.beginComputePass();Rt(w,y.jumps,i,0),w.setPipeline(T.splat),w.setBindGroup(0,bt),w.dispatchWorkgroups(Be(i)),w.setPipeline(T.resolve),w.setBindGroup(0,At),w.dispatchWorkgroups(Be(H*H)),w.end();const E=ye.beginRenderPass({colorAttachments:[{view:c.getCurrentTexture().createView(),loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:1}}]});E.setPipeline(pt),E.setBindGroup(0,xt),E.draw(3),E.end(),l.queue.submit([ye.finish()]),le++;const S=performance.now();l.queue.onSubmittedWorkDone().then(()=>{le--,dt=performance.now()-S},()=>{le--});const B={};if(De){He=!0;const _=ut;B.metric=Ve.mapAsync(GPUMapMode.READ).then(()=>{const de=new Float32Array(Ve.getMappedRange().slice(0,_.n*8));Ve.unmap(),He=!1;const we=zt(de,_.ref,_.n);return{sw:we,fidelity:un(we,_.floor),samples:de}},()=>(He=!1,null))}return Gt&&(Ye=!0,B.params=at.mapAsync(GPUMapMode.READ).then(()=>{const _=new Float32Array(at.getMappedRange().slice(0));return at.unmap(),Ye=!1,_},()=>(Ye=!1,null))),t&&(Ke=!0,B.loss=Qe.mapAsync(GPUMapMode.READ).then(()=>{const _=new Float32Array(Qe.getMappedRange().slice(0));Qe.unmap(),Ke=!1;let de=0;for(let we=0;we<_.length;we++)de+=_[we];return de/_.length},()=>(Ke=!1,null))),B},clearDream(){l.queue.writeBuffer(nt,0,new Float32Array(H*H))},async done(){await l.queue.onSubmittedWorkDone()},destroy(){m=!1,j.forEach(d=>d.destroy()),l.destroy()}}}function Ln(e){const o=Ut(7),a=mn(o,{}),s=e.getContext("2d"),u=160,l=new Float32Array(u*u);let m=new Float32Array(u*u),c=new Float32Array(0),h=0,g=null,p=0,x=null;const j=s.createImageData(u,u),f=document.createElement("canvas");f.width=u,f.height=u;const v=f.getContext("2d"),D=ft(99);return{kind:"cpu",batch:48,dreamN:384,get steps(){return a.steps},get nData(){return h},opts:a.opts,setOpts(U){Object.assign(a.opts,U)},setData(U,te,Z){if(h=Math.min(te,Pt),c=U,g=h>0?dn(U,h):null,Z){m=new Float32Array(u*u);const he=H/u;for(let Q=0;Q<u;Q++)for(let ae=0;ae<u;ae++)m[Q*u+ae]=Z[Math.floor(Q*he)*H+Math.floor(ae*he)]}},resetWeights(U=7){o.set(Ut(U)),a.reset()},resize(U,te){(e.width!==U||e.height!==te)&&(e.width=U,e.height=te)},frame({train:U=0,dream:te,metric:Z=!1,readParams:he=!1,readLoss:Q=!1}){p++;let ae=null;if(h>0)for(let P=0;P<Math.min(U,2);P++)ae=a.step(c,h,48);ae!=null&&(x=ae);const $=Math.max(48,Math.floor(384/te.jumps.length)),X=new Float32Array($*4),ge=new Float32Array($*2);for(let P=0;P<$;P++)X[P*4]=et(D),X[P*4+1]=et(D);te.jumps.forEach(P=>{for(let N=0;N<$;N++)X[N*4+2]=P.r,X[N*4+3]=P.t;jt(o,X,$,ge);for(let N=0;N<$;N++)X[N*4]-=P.dt*ge[N*2],X[N*4+1]-=P.dt*ge[N*2+1]});const M=Math.pow(te.decay,.5);for(let P=0;P<u*u;P++)l[P]*=M;const L=te.gain*(te.n/$)*.25;for(let P=0;P<$;P++){const N=Math.floor((X[P*4]/ie*.5+.5)*u),q=Math.floor((X[P*4+1]/ie*.5+.5)*u);N>=0&&q>=0&&N<u&&q<u&&(l[q*u+N]+=L)}for(let P=0;P<u*u;P++){const N=1-Math.exp(-l[P]*1.6),q=m[P]*te.ghost;let R=11+61*q,F=7+56*q,K=16+132*q;const C=Math.min(1,N*1.15)*.85;R=R+(250-R)*C,F=F+(189-F)*C,K=K+(107-K)*C,j.data[P*4]=R,j.data[P*4+1]=F,j.data[P*4+2]=K,j.data[P*4+3]=255}v.putImageData(j,0,0),s.imageSmoothingEnabled=!0,s.drawImage(f,0,0,e.width,e.height);const ee={};if(Z&&g&&p%4===0){const N=new Float32Array(1024),q=new Float32Array(256*2);for(let C=0;C<256;C++)N[C*4]=et(D),N[C*4+1]=et(D),N[C*4+2]=0,N[C*4+3]=1;jt(o,N,256,q);const R=new Float32Array(256*2);for(let C=0;C<256;C++)R[C*2]=N[C*4]-q[C*2],R[C*2+1]=N[C*4+1]-q[C*2+1];const F=g.ref.subarray(0,256*2),K=zt(R,F,256);ee.metric=Promise.resolve({sw:K,fidelity:un(K,g.floor*1.6),samples:R})}return he&&(ee.params=Promise.resolve(o)),Q&&x!=null&&(ee.loss=Promise.resolve(x)),ee},clearDream(){l.fill(0)},async done(){},destroy(){}}}const Y=256,Ue=1.2,Pe=[{id:"eyes",title:"two eyes in the dark",line:"the void dreams by jumping from noise. first it must learn where the eyes are.",task:"set the dial to instant, one step, and watch the old way blur two eyes into one. then let it learn the chord.",keepAt:.72,minSteps:1200,needs:"compare"},{id:"cat",title:"the cat that sits in it",line:"every point of noise has exactly one place it lands. the map is the dream.",task:"drag the noise seed e until its one-jump landing x sits inside the dashed ring on the left ear.",keepAt:.76,minSteps:2500,needs:"ear"},{id:"yours",title:"something of yours",line:"type a word or draw a shape. the void will learn it while you watch, and then dream it in one step.",task:"feed it a dream: type a word or paint with the brush.",keepAt:.76,minSteps:3200,needs:"own"}],Ie={x:-.43,y:-.78,r:.15},Ne=e=>(e/Ue*.5+.5)*Y,Lt=(e,o,a,s,u,l)=>{e.save(),e.translate(o,a),e.rotate(l),e.beginPath(),e.moveTo(-s,0),e.quadraticCurveTo(0,-u*2,s,0),e.quadraticCurveTo(0,u*2,-s,0),e.fill(),e.restore()},Zt=(e,o,a,s,u)=>{e.beginPath(),e.ellipse(o,a,s,u,0,0,Math.PI*2),e.fill()},en=(e,o)=>{if(e.clearRect(0,0,Y,Y),e.fillStyle="#fff",e.strokeStyle="#fff",o==="eyes"){const a=Ne(-.05);Lt(e,Ne(-.52),a,52,25,.1),Lt(e,Ne(.52),a,52,25,-.1),e.globalCompositeOperation="destination-out",Zt(e,Ne(-.52),a,6,21),Zt(e,Ne(.52),a,6,21),e.globalCompositeOperation="source-over"}else if(o==="cat"){const a=(s,u)=>[Ne(s),Ne(u)];e.beginPath(),e.ellipse(...a(.02,.45),.5/Ue*Y/2,.55/Ue*Y/2,0,0,Math.PI*2),e.fill(),e.beginPath(),e.arc(...a(0,-.35),.36/Ue*Y/2,0,Math.PI*2),e.fill(),e.beginPath(),e.moveTo(...a(-.33,-.48)),e.lineTo(...a(-.45,-.92)),e.lineTo(...a(-.1,-.64)),e.fill(),e.beginPath(),e.moveTo(...a(.33,-.48)),e.lineTo(...a(.45,-.92)),e.lineTo(...a(.1,-.64)),e.fill(),e.lineWidth=15,e.lineCap="round",e.beginPath(),e.moveTo(...a(.42,.78)),e.bezierCurveTo(...a(.95,.75),...a(.98,.2),...a(.72,-.05)),e.stroke(),e.globalCompositeOperation="destination-out",Lt(e,...a(-.14,-.36),11,5,.15),Lt(e,...a(.14,-.36),11,5,-.15),e.globalCompositeOperation="source-over"}},En=(e,o)=>{e.clearRect(0,0,Y,Y);const a=o.trim().slice(0,12);if(!a)return;e.fillStyle="#fff",e.textAlign="center",e.textBaseline="middle";let s=150;e.font=`700 ${s}px Georgia, 'Times New Roman', serif`;const u=e.measureText(a).width;u>Y*.86&&(s=Math.floor(s*Y*.86/u)),e.font=`700 ${s}px Georgia, 'Times New Roman', serif`,e.fillText(a,Y/2,Y/2+s*.04)},tn=(e,o,a,s,u)=>{e.save(),e.globalCompositeOperation=u?"destination-out":"source-over",e.strokeStyle="#fff",e.fillStyle="#fff",e.lineCap="round",e.lineWidth=s/Ue*Y,e.beginPath(),e.moveTo(Ne(o.x),Ne(o.y)),e.lineTo(Ne(a.x),Ne(a.y)),e.stroke(),e.restore()},Fn=(e,o=1)=>{const a=e.getImageData(0,0,Y,Y).data,s=[];for(let c=0;c<Y*Y;c++)a[c*4+3]>127&&s.push(c);const u=ft(o),l=s.length?Pt:0,m=new Float32Array(Pt*2);for(let c=0;c<l;c++){const h=s[Math.floor(u()*s.length)],g=h%Y+u(),p=Math.floor(h/Y)+u();m[c*2]=(g/Y*2-1)*Ue,m[c*2+1]=(p/Y*2-1)*Ue}return{points:m,count:l,area:s.length/(Y*Y)}};let Mt=null;const Cn=e=>{Mt||(Mt=document.createElement("canvas"),Mt.width=H,Mt.height=H);const o=Mt.getContext("2d",{willReadFrequently:!0});o.clearRect(0,0,H,H);const a=H*Ue/ie,s=(H-a)/2;o.filter="blur(1.2px)",o.drawImage(e,s,s,a,a),o.filter="none";const u=o.getImageData(0,0,H,H).data,l=new Float32Array(H*H);for(let m=0;m<H*H;m++)l[m]=u[m*4+3]/255;return l},_n=()=>{const e=document.createElement("canvas");return e.width=Y,e.height=Y,e},je=16,Bn=(e,o)=>{const a=o.length,s=a*(je+1),u=new Float32Array(s*4),l=new Float32Array(s*2);o.forEach((p,x)=>{for(let j=0;j<=je;j++){const f=1-j/je,v=(x*(je+1)+j)*4;u[v]=p.x,u[v+1]=p.y,u[v+2]=f,u[v+3]=1}}),jt(e,u,s,l);const m=o.map((p,x)=>{const j=[];for(let f=0;f<=je;f++){const v=1-f/je,D=x*(je+1)+f;j.push({x:p.x-(1-v)*l[D*2],y:p.y-(1-v)*l[D*2+1]})}return{e:p,mean:j,land:j[je],curve:[{x:p.x,y:p.y}]}}),c=new Float32Array(a*4),h=new Float32Array(a*2),g=o.map(p=>({x:p.x,y:p.y}));for(let p=0;p<je;p++){const x=1-p/je;g.forEach((j,f)=>{c[f*4]=j.x,c[f*4+1]=j.y,c[f*4+2]=x,c[f*4+3]=x}),jt(e,c,a,h),g.forEach((j,f)=>{j.x-=h[f*2]/je,j.y-=h[f*2+1]/je,m[f].curve.push({x:j.x,y:j.y})})}return m},Wn=(e,o,a,s=13)=>{const u=new Float32Array(s*s*4),l=new Float32Array(s*s*2),m=ie*.86;for(let g=0;g<s;g++)for(let p=0;p<s;p++){const x=(g*s+p)*4;u[x]=(p/(s-1)*2-1)*m,u[x+1]=(g/(s-1)*2-1)*m,u[x+2]=o,u[x+3]=a}jt(e,u,s*s,l);const c=a-o,h=[];for(let g=0;g<s*s;g++){const p=c>.02?c:.12;h.push({x:u[g*4],y:u[g*4+1],dx:-p*l[g*2],dy:-p*l[g*2+1],instant:c<=.02})}return h};function qn(){let e=null,o=null,a=null,s=!1;const u=[],l=()=>{if(e){e.state==="suspended"&&e.resume();return}const c=window.AudioContext||window.webkitAudioContext;if(!c)return;e=new c,o=e.createGain(),o.gain.value=s?0:.5,o.connect(e.destination),a=e.createBiquadFilter(),a.type="lowpass",a.frequency.value=220,a.Q.value=4,a.connect(o);const h=e.createGain();h.gain.value=.05,h.connect(a),[55,82.5,110.4].forEach((g,p)=>{const x=e.createOscillator();x.type=p===1?"triangle":"sawtooth",x.frequency.value=g,x.detune.value=(p-1)*7,x.connect(h),x.start(),u.push(x)})},m=()=>{const c=e.createBuffer(1,e.sampleRate*2,e.sampleRate),h=c.getChannelData(0);for(let g=0;g<h.length;g++)h[g]=Math.random()*2-1;return c};return{start:l,setMuted(c){s=c,o&&o.gain.setTargetAtTime(c?0:.5,e.currentTime,.05)},setFidelity(c){!e||!a||a.frequency.setTargetAtTime(160+1400*c*c,e.currentTime,.4)},breath(c=2.4){if(!e||s)return;const h=e.createBufferSource();h.buffer=m();const g=e.createBiquadFilter();g.type="bandpass",g.Q.value=6;const p=e.createGain(),x=e.currentTime;g.frequency.setValueAtTime(2600,x),g.frequency.exponentialRampToValueAtTime(320,x+c),p.gain.setValueAtTime(0,x),p.gain.linearRampToValueAtTime(.16,x+c*.3),p.gain.linearRampToValueAtTime(0,x+c),h.connect(g).connect(p).connect(o),h.start(x),h.stop(x+c+.05)},tick(c=1){if(!e||s)return;const h=e.createOscillator(),g=e.createGain(),p=e.currentTime;h.type="sine",h.frequency.setValueAtTime(880*c,p),h.frequency.exponentialRampToValueAtTime(440*c,p+.12),g.gain.setValueAtTime(.08,p),g.gain.exponentialRampToValueAtTime(1e-4,p+.18),h.connect(g).connect(o),h.start(p),h.stop(p+.2)},keep(){if(!e||s)return;const c=e.currentTime;[293.66,369.99,440,587.33].forEach((h,g)=>{const p=e.createOscillator(),x=e.createGain();p.type="triangle",p.frequency.value=h,x.gain.setValueAtTime(0,c+g*.09),x.gain.linearRampToValueAtTime(.07,c+g*.09+.04),x.gain.exponentialRampToValueAtTime(1e-4,c+g*.09+2.2),p.connect(x).connect(o),p.start(c+g*.09),p.stop(c+g*.09+2.3)})},destroy(){u.forEach(c=>{try{c.stop()}catch{}}),e?.close(),e=null}}}const fn="dream-chord-v1",nn=[1,2,4,16],In=[0,.25,.5,.75],Ot=2600,On=90,$n=[{x:-1.1,y:-.9},{x:1.15,y:-.35},{x:.4,y:1.2}],be=150,Un=()=>{try{const e=window.localStorage.getItem(fn),o=e?JSON.parse(e):null;return!o||typeof o!="object"?{kept:{},at:0}:{kept:o.kept&&typeof o.kept=="object"?o.kept:{},at:Number(o.at)||0}}catch{return{kept:{},at:0}}},rn=e=>{try{window.localStorage.setItem(fn,JSON.stringify(e))}catch{}},$t=e=>{let o=1;for(let a=0;a<Pe.length-1&&e[Pe[a].id];a++)o=a+2;return o},zn=e=>e<.5?4*e*e*e:1-Math.pow(-2*e+2,3)/2,an=e=>e==null?"--":`${Math.round(e*100)}`,Vn=()=>window.matchMedia?.("(pointer: coarse)").matches||window.innerWidth<720,Qn=e=>{const o=[],a=Math.min(900,e.length/2);for(let s=0;s<a;s++)o.push(Math.round(e[s*2]*100),Math.round(e[s*2+1]*100));return o};function Xn({points:e,label:o}){const a=b.useRef(null);return b.useEffect(()=>{const s=a.current;if(!s)return;const u=s.getContext("2d"),l=s.width;u.fillStyle="#120b18",u.fillRect(0,0,l,l),u.fillStyle="rgba(250, 196, 120, 0.75)";for(let m=0;m<e.length;m+=2){const c=(e[m]/100/ie*.5+.5)*l,h=(e[m+1]/100/ie*.5+.5)*l;u.fillRect(c-.6,h-.6,1.2,1.2)}},[e]),r.jsxs("figure",{className:"dc-thumb",children:[r.jsx("canvas",{ref:a,width:"132",height:"132","aria-hidden":"true"}),r.jsx("figcaption",{children:o})]})}function er({category:e,experiment:o}){const a=b.useMemo(Un,[]),[s,u]=b.useState(a),[l,m]=b.useState(()=>Math.max(0,Math.min(a.at,$t(a.kept)-1))),[c,h]=b.useState("intro"),[g,p]=b.useState(()=>navigator.gpu?"gpu":"cpu"),[x,j]=b.useState("loading"),[f,v]=b.useState(""),[D,W]=b.useState("mean"),[U,te]=b.useState(1),[Z,he]=b.useState(Ct.mix),[Q,ae]=b.useState({paths:!0,field:!1,ghost:!0}),[$,X]=b.useState("seed"),[ge,M]=b.useState(!0),[L,ee]=b.useState(!1),[P,N]=b.useState(null),[q,R]=b.useState([]),[F,K]=b.useState(0),[C,se]=b.useState({}),[I,Ee]=b.useState(""),[Fe,tt]=b.useState(null),[Te,nt]=b.useState({r:0,t:1}),[ze,rt]=b.useState(.09),[Oe,Ve]=b.useState(null),[at,Qe]=b.useState(null),[Re,st]=b.useState(null),[ot,me]=b.useState(()=>window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??!1),T=Pe[l],ke=s.kept,pt=!!ke[T.id],ce=Object.keys(ke).length>=Pe.length,ht=b.useRef(null),St=b.useRef(null),gt=b.useRef(null),Me=b.useRef(null),xe=b.useRef(null),mt=b.useRef({}),it=b.useRef({x:.55,y:-.25}),yt=b.useRef(null),ct=b.useRef({paths:null,arrows:null}),lt=b.useRef(0),wt=b.useRef({ema:null,held:0}),Xe=b.useRef(null),bt=b.useRef(0),At=b.useRef(null),xt=b.useRef({w:1,h:1,css:1}),ne=b.useRef({});ne.current={mode:D,jumps:U,mix:Z,lens:Q,tool:$,running:ge,breath:Fe,rt:Te,reduced:ot,phase:c,dream:T,dreamIdx:l,tasks:C,isKept:pt,brush:ze,cursor:at,landing:Oe};const Ce=b.useMemo(()=>{const t=ft(31),i={...Ct,mix:Z};return Array.from({length:140},()=>on(t,i))},[Z]);b.useEffect(()=>{const t=window.matchMedia?.("(prefers-reduced-motion: reduce)");if(!t)return;const i=()=>me(t.matches);return t.addEventListener("change",i),()=>t.removeEventListener("change",i)},[]),b.useEffect(()=>(xe.current=qn(),()=>xe.current?.destroy()),[]),b.useEffect(()=>{xe.current?.setMuted(L)},[L]);const Ge=b.useCallback(t=>{const i=Pe[t].id;if(!mt.current[i]){const n=_n();en(n.getContext("2d",{willReadFrequently:!0}),i),mt.current[i]=n}return mt.current[i]},[]),_e=b.useCallback((t,i=!0)=>{const n=Me.current;if(!n)return 0;const k=Ge(t),A=Fn(k.getContext("2d",{willReadFrequently:!0}),3+t);return n.setData(A.points,A.count,Cn(k)),i&&(lt.current=n.steps,wt.current={ema:null,held:0}),A.area},[Ge]);b.useEffect(()=>{let t=!1,i=null;return j("loading"),(async()=>{const k=St.current;if(!k)return;const A=Vn();if(g==="gpu")try{i=await Dn(k,{batch:A?512:1024,dreamN:A?4096:8192,onLost:S=>{v(S),p("cpu")}})}catch(S){t||(v(S?.message||"WebGPU failed to start."),p("cpu"));return}else i=Ln(k);if(t){i.destroy();return}Me.current=i;const{w,h:E}=xt.current;i.resize(w,E),_e(ne.current.dreamIdx),j(g)})(),()=>{t=!0,Me.current?.destroy(),Me.current=null,yt.current=null}},[g,_e]),b.useEffect(()=>{const t=ht.current;if(!t)return;const i=()=>{const k=t.getBoundingClientRect(),A=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.round(k.width*A)),E=Math.max(1,Math.round(k.height*A));xt.current={w,h:E,css:k.width},Me.current?.resize(w,E);const S=gt.current;S&&(S.width!==w||S.height!==E)&&(S.width=w,S.height=E)};i();const n=new ResizeObserver(i);return n.observe(t),()=>n.disconnect()},[g]),b.useEffect(()=>{x!=="loading"&&(_e(l),N(null),R([]),se({}),Ve(null),X(Pe[l].needs==="own"?"paint":"seed"),Pe[l].needs==="ear"&&(it.current={x:.6,y:.9}))},[l,x,_e]);const $e=b.useCallback(()=>{const t=yt.current;if(!t)return;const i=ne.current,n=[it.current,...i.lens.paths?$n:[]],k=Bn(t,n);ct.current.paths=k,ct.current.arrows=i.lens.field?Wn(t,i.rt.r,i.rt.t):null;const A=k[0].land;Ve(w=>w&&Math.abs(w.x-A.x)<.004&&Math.abs(w.y-A.y)<.004?w:{x:A.x,y:A.y}),i.dream.needs==="ear"&&!i.tasks.ear&&i.phase!=="intro"&&Math.hypot(A.x-Ie.x,A.y-Ie.y)<Ie.r&&(se(w=>({...w,ear:!0})),st({x:A.x,y:A.y,at:performance.now(),label:"it lands in the ear"}),xe.current?.tick(1.5))},[]);b.useEffect(()=>{$e()},[Q,Te,$e]);const He=b.useCallback(()=>{const t=ne.current,i=At.current,n=t.dream.id;u(k=>{const A={kept:{...k.kept,[n]:i?Qn(i):[]},at:t.dreamIdx};return rn(A),A}),xe.current?.keep(),h(Object.keys(ke).length+1>=Pe.length&&!ke[n]?"ending":"kept")},[ke]),Ye=b.useCallback(t=>{if(!t)return;const i=ne.current,n=Me.current;if(!n||n.nData===0)return;At.current=t.samples;const k=wt.current;k.ema=k.ema==null?t.fidelity:k.ema*.6+t.fidelity*.4,N(k.ema),R(S=>[...S.slice(-89),k.ema]),xe.current?.setFidelity(k.ema);const A=n.steps-lt.current,w=i.dream.needs,E=w==="compare"?i.tasks.compare:w==="ear"?i.tasks.ear:i.tasks.own;k.ema>=i.dream.keepAt&&A>i.dream.minSteps?k.held++:k.held=0,i.phase==="play"&&!i.isKept&&E&&k.held>=3&&He()},[He]);b.useEffect(()=>{if(T.needs!=="compare"||C.compare||c!=="play"||!(D==="instant"&&U===1))return;const t=setTimeout(()=>se(i=>({...i,compare:!0})),1400);return()=>clearTimeout(t)},[T,C.compare,D,U,c]),b.useEffect(()=>{if(x==="loading")return;let t=0,i=x==="gpu"?4:1,n=0,k=0,A=0;const w=E=>{t=requestAnimationFrame(w);const S=Me.current;if(!S)return;const B=ne.current;if(S.kind==="gpu"&&S.inflight>1){Ke(E);return}S.kind==="gpu"&&S.gpuMs!=null&&(S.gpuMs<11&&i<12?i++:S.gpuMs>16&&i>1&&i--);const _=S.steps-lt.current;S.setOpts({lr:Gn(_),mix:B.mix});let de,we=.9;if(B.breath){const ve=Math.min(1,(E-B.breath.start)/Ot),fe=1-zn(ve);if(B.mode==="mean")de=[{r:fe,t:1,dt:1-fe}];else{const oe=Math.max(1,Math.ceil(16*(1-fe))),Ze=(1-fe)/oe;de=Array.from({length:oe},(Hn,Qt)=>({r:1-Qt*Ze,t:1-Qt*Ze,dt:Ze}))}we=.5,B.breath.s=fe,B.breath.nfe=de.length,ve>=1&&E-B.breath.start>Ot+600&&tt(null)}else de=Jt(B.jumps,B.mode),B.reduced&&(we=.7);const Dt=Math.max(512,Math.floor(S.dreamN/de.length)),O=(1-.86)/(1-we),qe=S.frame({train:B.running?i:0,dream:{jumps:de,n:Dt,decay:we,gain:.075*(16384/Dt)/O,ghost:B.lens.ghost?.55:0,time:E%1e4/1e3,glow:1},metric:E-n>380,readParams:E-k>220});qe.metric&&(n=E,qe.metric.then(Ye)),qe.params&&(k=E,qe.params.then(ve=>{ve&&(yt.current=ve,$e())})),E-A>250&&(A=E,K(S.steps)),Ke(E)};return t=requestAnimationFrame(w),()=>cancelAnimationFrame(t)},[x,Ye,$e]);const Ke=t=>{const i=gt.current;if(!i)return;const n=i.getContext("2d"),{w:k,h:A}=xt.current;n.clearRect(0,0,k,A);const w=ne.current,E=k/(2*ie),S=O=>(O.x+ie)*E,B=O=>(O.y+ie)*E,_=k/600;n.lineCap="round",n.lineJoin="round";const de=ct.current.arrows;w.lens.field&&de&&(n.strokeStyle="rgba(185, 170, 255, 0.5)",n.fillStyle="rgba(185, 170, 255, 0.8)",n.lineWidth=1.1*_,de.forEach(O=>{const qe=S(O),ve=B(O),fe=S({x:O.x+O.dx,y:O.y+O.dy}),oe=B({x:O.x+O.dx,y:O.y+O.dy});n.beginPath(),n.moveTo(qe,ve),n.lineTo(fe,oe),n.stroke(),n.beginPath(),n.arc(fe,oe,1.8*_,0,Math.PI*2),n.fill()})),w.dream.needs==="ear"&&!w.tasks.ear&&w.phase==="play"&&(n.save(),n.setLineDash([5*_,5*_]),n.lineDashOffset=w.reduced?0:-t/60,n.strokeStyle="rgba(255, 236, 200, 0.85)",n.lineWidth=1.5*_,n.beginPath(),n.arc(S(Ie),B(Ie),Ie.r*E,0,Math.PI*2),n.stroke(),n.restore(),n.fillStyle="rgba(255, 236, 200, 0.9)",n.font=`${12*_}px ui-monospace, Menlo, monospace`,n.fillText("land here",S(Ie)+Ie.r*E+6*_,B(Ie)+4*_));const we=ct.current.paths,Dt=w.tool==="seed"||w.lens.paths;we&&Dt&&we.forEach((O,qe)=>{if(qe>0&&!w.lens.paths)return;const ve=qe===0,fe=ve?1:.55;w.lens.paths&&(n.strokeStyle=`rgba(255, 98, 64, ${.9*fe})`,n.lineWidth=1.6*_,n.beginPath(),O.curve.forEach((oe,Ze)=>Ze?n.lineTo(S(oe),B(oe)):n.moveTo(S(oe),B(oe))),n.stroke(),n.fillStyle=`rgba(255, 98, 64, ${.9*fe})`,O.curve.forEach(oe=>{n.beginPath(),n.arc(S(oe),B(oe),1.6*_,0,Math.PI*2),n.fill()}),n.strokeStyle=`rgba(250, 200, 120, ${.8*fe})`,n.lineWidth=1*_,n.setLineDash([2*_,3*_]),n.beginPath(),O.mean.forEach((oe,Ze)=>Ze?n.lineTo(S(oe),B(oe)):n.moveTo(S(oe),B(oe))),n.stroke(),n.setLineDash([])),n.strokeStyle=`rgba(255, 248, 232, ${.95*fe})`,n.lineWidth=(ve?2.2:1.4)*_,n.beginPath(),n.moveTo(S(O.e),B(O.e)),n.lineTo(S(O.land),B(O.land)),n.stroke(),n.beginPath(),n.arc(S(O.e),B(O.e),(ve?7:4.5)*_,0,Math.PI*2),n.strokeStyle=`rgba(255, 248, 232, ${fe})`,n.lineWidth=1.5*_,n.stroke(),n.fillStyle=`rgba(255, 248, 232, ${fe})`,n.beginPath(),n.arc(S(O.land),B(O.land),(ve?4.5:3)*_,0,Math.PI*2),n.fill(),ve&&(n.font=`italic ${14*_}px Georgia, serif`,n.fillText("e",S(O.e)+10*_,B(O.e)-8*_),n.fillText("x",S(O.land)+8*_,B(O.land)-6*_))}),(w.tool==="paint"||w.tool==="erase")&&w.cursor&&(n.strokeStyle=w.tool==="erase"?"rgba(255, 98, 64, 0.9)":"rgba(185, 170, 255, 0.9)",n.lineWidth=1.5*_,n.beginPath(),n.arc(S(w.cursor),B(w.cursor),w.brush/2*E,0,Math.PI*2),n.stroke())},ut=(t,i)=>{const n=ht.current.getBoundingClientRect();return{x:((t-n.left)/n.width*2-1)*ie,y:((i-n.top)/n.height*2-1)*ie}},le=()=>{xe.current?.start(),c==="intro"&&h("play")},dt=t=>{it.current={x:Math.max(-ie,Math.min(ie,t.x)),y:Math.max(-ie,Math.min(ie,t.y))},$e()},vt=()=>{const t=_e(l,!0);T.needs==="own"&&t>.006&&se(i=>({...i,own:!0}))},qt=t=>{if(t.target.closest?.("button, input, a, .dc-card"))return;le();const i=ut(t.clientX,t.clientY);if(t.currentTarget.setPointerCapture?.(t.pointerId),$==="seed")dt(i),Xe.current={kind:"seed"};else{const n=Ge(l).getContext("2d",{willReadFrequently:!0});tn(n,i,i,ze,$==="erase"),Xe.current={kind:"paint",last:i},bt.current=performance.now()}},Nt=t=>{const i=ut(t.clientX,t.clientY);$!=="seed"&&Qe(i);const n=Xe.current;if(n)if(n.kind==="seed")dt(i);else{const k=Ge(l).getContext("2d",{willReadFrequently:!0});tn(k,n.last,i,ze,$==="erase"),n.last=i,performance.now()-bt.current>180&&(bt.current=performance.now(),vt())}},Be=()=>{const t=Xe.current;Xe.current=null,t&&(t.kind==="seed"?xe.current?.tick(1):vt())},Je=t=>{t.preventDefault(),le();const i=I.trim();if(!i)return;const n=Ge(l).getContext("2d",{willReadFrequently:!0});En(n,i),vt(),xe.current?.tick(.75)},It=()=>{const t=Ge(l).getContext("2d",{willReadFrequently:!0});T.needs==="own"?t.clearRect(0,0,t.canvas.width,t.canvas.height):en(t,T.id),_e(l,!0)},Tt=b.useCallback(()=>{ne.current.reduced||(xe.current?.start(),xe.current?.breath(Ot/1e3),tt({start:performance.now(),s:1,nfe:1}))},[]),Rt=()=>{Me.current?.resetWeights(Math.floor(Math.random()*1e6)),Me.current?.clearDream(),lt.current=Me.current?.steps??0,wt.current={ema:null,held:0},R([]),N(null)},kt=t=>{t>=$t(ke)&&!ce||(m(t),h("play"),u(i=>{const n={...i,at:t};return rn(n),n}))},We=t=>ae(i=>({...i,[t]:!i[t]}));b.useEffect(()=>{const t=i=>{const n=i.target?.tagName;if(n==="INPUT"||n==="TEXTAREA"||i.metaKey||i.ctrlKey||i.altKey)return;const k=i.key.toLowerCase(),A=i.shiftKey?.15:.05;if(["1","2","3","4"].includes(k))te(nn[Number(k)-1]),le();else if(k==="c")W(w=>w==="mean"?"instant":"mean");else if(k==="b")Tt();else if(k==="p")We("paths");else if(k==="f")We("field");else if(k==="g")We("ghost");else if(k==="s")X("seed");else if(k==="d")X("paint");else if(k==="e")X("erase");else if(k==="m")ee(w=>!w);else if(k===" "&&n!=="BUTTON")i.preventDefault(),M(w=>!w);else if(k.startsWith("arrow")){i.preventDefault(),le();const w=it.current,E={arrowleft:[-A,0],arrowright:[A,0],arrowup:[0,-A],arrowdown:[0,A]}[k];X("seed"),dt({x:w.x+E[0],y:w.y+E[1]})}else return};return window.addEventListener("keydown",t),()=>window.removeEventListener("keydown",t)});const ue=(t,i)=>({x:14+t*(be-24),y:be-14-i*(be-24)}),d=b.useMemo(()=>Jt(U,D).map(t=>({r:t.r,t:t.t})),[U,D]),y=t=>{const n=t.currentTarget.getBoundingClientRect(),k=(t.clientX-n.left)/n.width*be,A=(t.clientY-n.top)/n.height*be;let w=Math.max(0,Math.min(1,(k-14)/(be-24))),E=Math.max(0,Math.min(1,(be-14-A)/(be-24)));if(w>E){const S=(w+E)/2;w=S,E=S}nt({r:w,t:E}),ae(S=>S.field?S:{...S,field:!0}),le()},G=t=>{const i={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]}[t.key];i&&(t.preventDefault(),t.stopPropagation(),nt(({r:n,t:k})=>{let A=Math.max(0,Math.min(1,n+i[0]));const w=Math.max(0,Math.min(1,k+i[1]));return A>w&&(A=w),{r:A,t:w}}),ae(n=>n.field?n:{...n,field:!0}))},V=T.needs,re=V==="compare"?C.compare:V==="ear"?C.ear:C.own,ye=P!=null&&P>=T.keepAt,Ae=Fe?Fe.nfe||1:U,De=q.length>1?q.map((t,i)=>`${i/(On-1)*200},${40-t*38}`).join(" "):"",Gt=Re&&performance.now()-Re.at<2200;return b.useEffect(()=>{if(!Re)return;const t=setTimeout(()=>st(null),2200);return()=>clearTimeout(t)},[Re]),r.jsxs("div",{className:`dc-root ${ot?"is-reduced":""}`,"data-testid":"dream-chord-root","data-fidelity":P!=null?P.toFixed(3):"","data-steps":F,"data-backend":x,children:[r.jsxs("header",{className:"dc-head",children:[r.jsx("div",{className:"dc-nav",children:r.jsx(pn,{currentCategory:e?.slug,currentExperiment:o?.slug})}),r.jsxs("h1",{className:"dc-title",children:["dream",r.jsx("span",{children:"."}),"chord()"]}),r.jsx("ol",{className:"dc-dreams","aria-label":"dreams",children:Pe.map((t,i)=>{const n=i<$t(ke)||ce;return r.jsx("li",{children:r.jsxs("button",{type:"button",className:`dc-dream ${i===l?"is-on":""} ${ke[t.id]?"is-kept":""}`,onClick:()=>kt(i),disabled:!n,"aria-current":i===l?"step":void 0,"data-playground-action":`dream-${t.id}`,"data-testid":`dc-dream-${t.id}`,children:[r.jsx("span",{className:"dc-num",children:["i","ii","iii"][i]}),r.jsx("span",{className:"dc-dname",children:n?t.title:"unopened"})]})},t.id)})})]}),r.jsxs("main",{className:"dc-main",children:[r.jsxs("section",{className:"dc-stage-wrap","aria-label":"the dream",children:[r.jsxs("div",{ref:ht,className:`dc-stage tool-${$}`,tabIndex:0,role:"application","aria-label":"Dream plane. Drag to move the noise seed, or paint the dream with the brush tools. Arrow keys move the seed.",onPointerDown:qt,onPointerMove:Nt,onPointerUp:Be,onPointerCancel:Be,onPointerLeave:()=>Qe(null),"data-playground-surface":!0,"data-testid":"dc-stage",children:[r.jsx("canvas",{ref:St,className:"dc-canvas","aria-hidden":"true"},g),r.jsx("canvas",{ref:gt,className:"dc-overlay","aria-hidden":"true"}),r.jsx("div",{className:"dc-corner dc-tl","aria-live":"polite",children:Fe?r.jsxs("span",{children:["breath s = ",(Fe.s??1).toFixed(2)," · evaluations this frame ",r.jsx("b",{children:Ae})]}):r.jsxs("span",{children:[D==="mean"?"chord":"tangent"," · ",U," ",U===1?"jump":"jumps"," · nfe ",r.jsx("b",{children:Ae})]})}),r.jsxs("div",{className:"dc-corner dc-tr","data-testid":"dc-truth-corner",children:["truth ",r.jsxs("b",{children:[an(P),"%"]})," / ",Math.round(T.keepAt*100)]}),r.jsx("div",{className:"dc-corner dc-br",children:Oe&&($==="seed"||Q.paths)?r.jsxs("span",{children:["e → x = e − u(e, 0, 1) = (",Oe.x.toFixed(2),", ",Oe.y.toFixed(2),")"]}):r.jsxs("span",{children:[x==="cpu"?"cpu":"webgpu"," · ",F.toLocaleString()," steps"]})}),Gt&&r.jsx("div",{className:"dc-flash",style:{left:`${(Re.x/ie*.5+.5)*100}%`,top:`${(Re.y/ie*.5+.5)*100}%`},children:Re.label}),!ge&&r.jsx("div",{className:"dc-paused",children:"training paused · space"}),x==="loading"&&r.jsx("div",{className:"dc-loading",role:"status",children:"waking the gpu"}),c==="intro"&&r.jsxs("div",{className:"dc-card dc-intro","data-testid":"dc-intro",children:[r.jsx("p",{className:"dc-kicker",children:"a void that dreams in one jump"}),r.jsxs("h2",{children:["it is learning right now, on your ",x==="cpu"?"cpu":"gpu"]}),r.jsxs("p",{className:"dc-why",children:["Diffusion and flow models dream by walking from noise to a picture in dozens of small steps along a curved path. ",r.jsx("em",{children:"MeanFlow"})," (Geng, Deng, Bai, Kolter & He, 2025) trains a network on the ",r.jsx("b",{children:"average"})," velocity over any stretch of that path: the chord, not the tangent. Then one jump is enough."]}),r.jsx("p",{className:"dc-how",children:"The network here is 41,602 weights, trained from nothing while you watch. Its training target needs one forward-mode derivative, a JVP, every step."}),r.jsx("button",{type:"button",className:"dc-btn is-hot",onClick:()=>{le(),h("play")},"data-playground-primary":!0,"data-testid":"dc-begin",children:"enter the dream"})]}),c==="kept"&&r.jsxs("div",{className:"dc-card","data-testid":"dc-kept",children:[r.jsx("p",{className:"dc-kicker",children:"kept in one jump"}),r.jsx("h2",{children:T.title}),r.jsx("p",{children:l===0?"The tangent alone, in one step, can only reach the average of everything: one smear between two eyes. The chord gets both.":"Every seed of noise has one place it lands. Move a seed a hair and the landing moves a hair. The map is continuous, which is why thin threads hang between separate islands."}),l+1<Pe.length&&r.jsxs("button",{type:"button",className:"dc-btn is-hot",onClick:()=>kt(l+1),"data-testid":"dc-next",children:["next: ",Pe[l+1].title]}),r.jsx("button",{type:"button",className:"dc-btn",onClick:()=>h("play"),"data-testid":"dc-stay",children:"stay with this one"})]}),c==="ending"&&r.jsxs("div",{className:"dc-card is-ending","data-testid":"dc-ending",children:[r.jsx("p",{className:"dc-kicker",children:"three dreams · one network evaluation each"}),r.jsx("div",{className:"dc-thumbs",children:Pe.map(t=>r.jsx(Xn,{points:ke[t.id]||[],label:t.title},t.id))}),r.jsx("p",{children:"A noise point went in, an average velocity came out, and the dream was one subtraction away. Same weights, retrained three times. Nothing was stored but the way to jump."}),r.jsx("button",{type:"button",className:"dc-btn is-hot",onClick:()=>h("play"),"data-testid":"dc-free",children:"keep dreaming"})]})]}),x==="cpu"&&r.jsxs("p",{className:"dc-fallback","data-testid":"dc-fallback",children:["No WebGPU here",f?` (${f.slice(0,80)})`:"",", so the void trains on your CPU: 48 samples a step instead of 1,024. The dream forms, slowly. A browser with WebGPU shows the full piece."]})]}),r.jsxs("aside",{className:"dc-panel","aria-label":"instruments",children:[r.jsxs("div",{className:"dc-plate dc-story",children:[r.jsxs("p",{className:"dc-kicker",children:["dream ",["i","ii","iii"][l],pt?" · kept":""]}),r.jsx("h2",{children:T.title}),r.jsx("p",{className:"dc-line",children:T.line}),r.jsxs("ul",{className:"dc-tasks",children:[r.jsx("li",{className:re?"is-done":"","data-testid":"dc-task",children:T.task}),r.jsxs("li",{className:ye?"is-done":"",children:["hold one-step truth above ",Math.round(T.keepAt*100),"%"]})]}),V==="own"&&r.jsxs("form",{className:"dc-word",onSubmit:Je,children:[r.jsx("label",{htmlFor:"dc-word-input",children:"a word to dream"}),r.jsxs("div",{className:"dc-word-row",children:[r.jsx("input",{id:"dc-word-input",value:I,maxLength:12,onChange:t=>Ee(t.target.value),placeholder:"meow",autoComplete:"off","data-testid":"dc-word"}),r.jsx("button",{type:"submit",className:"dc-btn","data-playground-action":"word","data-testid":"dc-word-go",children:"feed it"})]})]})]}),r.jsxs("div",{className:"dc-plate dc-truth","data-testid":"dc-truth",children:[r.jsxs("div",{className:"dc-truth-row",children:[r.jsxs("span",{className:"dc-big",children:[an(P),r.jsx("small",{children:"%"})]}),r.jsxs("span",{className:"dc-cap",children:["one-step truth",r.jsx("br",{}),r.jsx("small",{children:"sliced Wasserstein, 2048 jumps vs the dream"})]})]}),r.jsxs("svg",{viewBox:"0 0 200 42",className:"dc-spark","aria-hidden":"true",children:[r.jsx("line",{x1:"0",x2:"200",y1:40-T.keepAt*38,y2:40-T.keepAt*38,className:"dc-spark-keep"}),De&&r.jsx("polyline",{points:De})]})]}),r.jsxs("div",{className:"dc-plate dc-dial",children:[r.jsx("p",{className:"dc-kicker",children:"sampler"}),r.jsxs("div",{className:"dc-seg",role:"radiogroup","aria-label":"how to move",children:[r.jsxs("button",{type:"button",role:"radio","aria-checked":D==="mean",className:D==="mean"?"is-on":"",onClick:()=>{W("mean"),le()},"data-playground-action":"mode-mean","data-testid":"dc-mode-mean",children:["chord ",r.jsx("small",{children:"average u(z,r,t)"})]}),r.jsxs("button",{type:"button",role:"radio","aria-checked":D==="instant",className:`is-warm ${D==="instant"?"is-on":""}`,onClick:()=>{W("instant"),le()},"data-playground-action":"mode-instant","data-testid":"dc-mode-instant",children:["tangent ",r.jsx("small",{children:"instant v(z,t)"})]})]}),r.jsx("div",{className:"dc-steps",role:"radiogroup","aria-label":"jumps from noise to dream",children:nn.map((t,i)=>r.jsxs("button",{type:"button",role:"radio","aria-checked":U===t,className:U===t?"is-on":"",onClick:()=>{te(t),le()},"data-playground-action":`steps-${t}`,"data-testid":`dc-steps-${t}`,children:[t,r.jsx("small",{children:i+1})]},t))}),r.jsx("button",{type:"button",className:"dc-btn dc-breathe",onClick:Tt,disabled:ot||!!Fe,"data-playground-action":"breathe","data-testid":"dc-breathe",children:ot?"breath off (reduced motion)":"breathe: noise → dream (B)"})]}),r.jsxs("div",{className:"dc-plate dc-plane-plate",children:[r.jsx("p",{className:"dc-kicker",children:"time plane: where training asks"}),r.jsxs("div",{className:"dc-plane-row",children:[r.jsxs("svg",{viewBox:`0 0 ${be} ${be}`,className:"dc-plane",onPointerDown:y,onKeyDown:G,tabIndex:0,role:"slider","aria-label":`Field lens time pair: r ${Te.r.toFixed(2)}, t ${Te.t.toFixed(2)}. Arrow keys move it.`,"aria-valuenow":Math.round(Te.t*100),"data-testid":"dc-plane",children:[r.jsx("polygon",{points:[ue(0,0),ue(0,1),ue(1,1)].map(t=>`${t.x},${t.y}`).join(" "),className:"dc-tri"}),r.jsx("line",{x1:ue(0,0).x,y1:ue(0,0).y,x2:ue(1,1).x,y2:ue(1,1).y,className:"dc-diag"}),Ce.map(([t,i],n)=>{const k=ue(t,i);return r.jsx("circle",{cx:k.x,cy:k.y,r:1.6,className:t===i?"dc-tp is-fm":"dc-tp"},n)}),d.map((t,i)=>{const n=ue(t.r,t.t);return r.jsx("circle",{cx:n.x,cy:n.y,r:4.5,className:"dc-dialpt"},`d${i}`)}),Q.field&&(()=>{const t=ue(Te.r,Te.t);return r.jsx("circle",{cx:t.x,cy:t.y,r:6,className:"dc-rt"})})(),r.jsx("text",{x:ue(0,1).x+4,y:ue(0,1).y-2,className:"dc-plane-label",children:"one jump"}),r.jsx("text",{x:ue(.52,.42).x,y:ue(.52,.42).y,className:"dc-plane-label is-fm",children:"r = t"}),r.jsx("text",{x:be/2,y:be-2,className:"dc-plane-axis",children:"r →"}),r.jsx("text",{x:2,y:be/2,className:"dc-plane-axis",transform:`rotate(-90 6 ${be/2})`,children:"t →"})]}),r.jsxs("div",{className:"dc-mix",children:[r.jsx("span",{className:"dc-mini",children:"off the diagonal"}),In.map(t=>r.jsxs("button",{type:"button",className:`dc-chip ${Z===t?"is-on":""}`,"aria-pressed":Z===t,onClick:()=>{he(t),le()},"data-playground-action":`mix-${t*100}`,"data-testid":`dc-mix-${t*100}`,children:[t*100,"%"]},t)),r.jsx("span",{className:"dc-mini",children:Z===0?"plain flow matching: the chord is never taught":"r < t samples teach the chord"})]})]})]}),r.jsxs("div",{className:"dc-plate dc-tools",children:[r.jsxs("div",{className:"dc-row",role:"group","aria-label":"tools",children:[r.jsxs("button",{type:"button",className:`dc-chip ${$==="seed"?"is-on":""}`,"aria-pressed":$==="seed",onClick:()=>X("seed"),"data-playground-action":"tool-seed","data-testid":"dc-tool-seed",children:["seed ",r.jsx("small",{children:"S"})]}),r.jsxs("button",{type:"button",className:`dc-chip ${$==="paint"?"is-on":""}`,"aria-pressed":$==="paint",onClick:()=>X("paint"),"data-playground-action":"tool-paint","data-testid":"dc-tool-paint",children:["paint ",r.jsx("small",{children:"D"})]}),r.jsxs("button",{type:"button",className:`dc-chip ${$==="erase"?"is-on":""}`,"aria-pressed":$==="erase",onClick:()=>X("erase"),"data-playground-action":"tool-erase","data-testid":"dc-tool-erase",children:["unmake ",r.jsx("small",{children:"E"})]}),r.jsx("input",{type:"range",min:"0.04",max:"0.24",step:"0.01",value:ze,onChange:t=>rt(Number(t.target.value)),"aria-label":"brush width",className:"dc-range","data-testid":"dc-brush"})]}),r.jsxs("div",{className:"dc-row",role:"group","aria-label":"lenses",children:[r.jsxs("button",{type:"button",className:`dc-chip ${Q.paths?"is-on":""}`,"aria-pressed":Q.paths,onClick:()=>We("paths"),"data-playground-action":"lens-paths","data-testid":"dc-lens-paths",children:["paths ",r.jsx("small",{children:"P"})]}),r.jsxs("button",{type:"button",className:`dc-chip ${Q.field?"is-on":""}`,"aria-pressed":Q.field,onClick:()=>We("field"),"data-playground-action":"lens-field","data-testid":"dc-lens-field",children:["field ",r.jsx("small",{children:"F"})]}),r.jsxs("button",{type:"button",className:`dc-chip ${Q.ghost?"is-on":""}`,"aria-pressed":Q.ghost,onClick:()=>We("ghost"),"data-testid":"dc-lens-ghost",children:["target ",r.jsx("small",{children:"G"})]})]}),r.jsxs("div",{className:"dc-row",role:"group","aria-label":"training",children:[r.jsxs("button",{type:"button",className:"dc-chip","aria-pressed":!ge,onClick:()=>M(t=>!t),"data-testid":"dc-pause",children:[ge?"pause":"train"," ",r.jsx("small",{children:"space"})]}),r.jsx("button",{type:"button",className:"dc-chip",onClick:It,"data-testid":"dc-clear",children:V==="own"?"clear":"restore dream"}),r.jsx("button",{type:"button",className:"dc-chip is-warm",onClick:Rt,"data-testid":"dc-forget",children:"forget weights"}),r.jsxs("button",{type:"button",className:"dc-chip","aria-pressed":L,onClick:()=>ee(t=>!t),"data-testid":"dc-mute",children:[L?"sound off":"sound on"," ",r.jsx("small",{children:"M"})]})]}),r.jsxs("p",{className:"dc-legend",children:[r.jsx("span",{className:"k-chord",children:"━ chord: one jump"}),r.jsx("span",{className:"k-tan",children:"● tangent: 16 small steps"}),r.jsx("span",{className:"k-mean",children:"┄ mean-flow path"}),r.jsx("span",{className:"k-field",children:"↗ field (t−r)·u"})]})]})]})]})]})}export{er as default};
