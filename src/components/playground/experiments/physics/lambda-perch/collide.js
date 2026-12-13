// Box-box contact by separating axes and incident-face clipping.
// Returns up to two contact pairs, each a point on A's surface, a point on
// B's surface and the normal from A to B, plus a feature id for warmstarting.

const faceOf = (b, k) => {
  // k: 0 +x, 1 +y, 2 -x, 3 -y (local), returned in world space
  const c = Math.cos(b.pos[2])
  const s = Math.sin(b.pos[2])
  const hw = b.size[0] / 2
  const hh = b.size[1] / 2
  const sign = k < 2 ? 1 : -1
  const alongX = k % 2 === 0
  const nx = alongX ? c * sign : -s * sign
  const ny = alongX ? s * sign : c * sign
  return { nx, ny, ext: alongX ? hw : hh, side: alongX ? hh : hw }
}

const radiusOn = (b, nx, ny) => {
  const c = Math.cos(b.pos[2])
  const s = Math.sin(b.pos[2])
  return (b.size[0] / 2) * Math.abs(nx * c + ny * s) + (b.size[1] / 2) * Math.abs(-nx * s + ny * c)
}

const bestFace = (R, I) => {
  const dx = I.pos[0] - R.pos[0]
  const dy = I.pos[1] - R.pos[1]
  let best = null
  for (let k = 0; k < 4; k++) {
    const f = faceOf(R, k)
    if (f.nx * dx + f.ny * dy < 0) continue
    const sep = f.nx * dx + f.ny * dy - f.ext - radiusOn(I, f.nx, f.ny)
    if (!best || sep > best.sep) best = { k, sep, ...f }
  }
  return best
}

export function collide (A, B) {
  const fa = bestFace(A, B)
  const fb = bestFace(B, A)
  if (!fa || !fb) return []
  if (fa.sep > 0 || fb.sep > 0) return []
  const useB = fb.sep > 0.95 * fa.sep + 0.01 * Math.min(A.size[0], A.size[1])
  const R = useB ? B : A
  const I = useB ? A : B
  const ref = useB ? fb : fa
  const { nx, ny } = ref
  const cx = R.pos[0] + nx * ref.ext
  const cy = R.pos[1] + ny * ref.ext
  const sx = -ny
  const sy = nx

  // incident face: the face of I most against n
  let inc = 0
  let low = Infinity
  for (let k = 0; k < 4; k++) {
    const f = faceOf(I, k)
    const d = f.nx * nx + f.ny * ny
    if (d < low) { low = d; inc = k }
  }
  const fi = faceOf(I, inc)
  const icx = I.pos[0] + fi.nx * fi.ext
  const icy = I.pos[1] + fi.ny * fi.ext
  const tx = -fi.ny
  const ty = fi.nx
  let v = [
    { x: icx + tx * fi.side, y: icy + ty * fi.side, id: 0 },
    { x: icx - tx * fi.side, y: icy - ty * fi.side, id: 1 }
  ]

  // Clip against the reference face's two side planes. A clipped point keeps
  // the id of the vertex it replaces, so ids stay stable frame to frame and
  // each contact keeps its multiplier while boxes rest edge to edge.
  const clip = (pts, ox, oy, lim) => {
    if (pts.length < 2) return pts
    const d0 = (pts[0].x - cx) * ox + (pts[0].y - cy) * oy - lim
    const d1 = (pts[1].x - cx) * ox + (pts[1].y - cy) * oy - lim
    if (d0 > 0 && d1 > 0) return []
    if (d0 <= 0 && d1 <= 0) return pts
    const t = d0 / (d0 - d1)
    const cut = { x: pts[0].x + (pts[1].x - pts[0].x) * t, y: pts[0].y + (pts[1].y - pts[0].y) * t }
    return d0 > 0 ? [{ ...cut, id: pts[0].id }, pts[1]] : [pts[0], { ...cut, id: pts[1].id }]
  }
  v = clip(v, sx, sy, ref.side)
  if (v.length < 2) return []
  v = clip(v, -sx, -sy, ref.side)
  if (v.length < 2) return []

  const out = []
  for (const p of v) {
    const sep = (p.x - cx) * nx + (p.y - cy) * ny
    if (sep > 0) continue
    const onR = { x: p.x - sep * nx, y: p.y - sep * ny }
    const feature = (useB ? 1000 : 0) + ref.k * 100 + inc * 10 + p.id
    if (useB) out.push({ feature, xA: p, xB: onR, nx: -nx, ny: -ny })
    else out.push({ feature, xA: onR, xB: p, nx, ny })
  }
  return out
}

export function pointInBox (b, x, y, pad = 0) {
  const c = Math.cos(b.pos[2])
  const s = Math.sin(b.pos[2])
  const dx = x - b.pos[0]
  const dy = y - b.pos[1]
  const lx = dx * c + dy * s
  const ly = -dx * s + dy * c
  return Math.abs(lx) <= b.size[0] / 2 + pad && Math.abs(ly) <= b.size[1] / 2 + pad ? { x: lx, y: ly } : null
}
