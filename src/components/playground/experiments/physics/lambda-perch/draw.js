// Canvas rendering for the perch: the world, the cat and the solver lens.
import { Joint, Manifold, PENALTY_MAX } from './avbd'

export const PALETTE = {
  ink: '#0d1016',
  ink2: '#151a24',
  bone: '#efe4cc',
  boneDim: 'rgba(239, 228, 204, 0.55)',
  tan: '#cf9f5f',
  deck: '#b98a52',
  gold: '#f0b455',
  ember: '#ff7a45',
  violet: '#8f86d8',
  rock: '#1c212c',
  hatch: 'rgba(239, 228, 204, 0.08)'
}

const GRAPH = ['#e7c46a', '#7fb3a6', '#d98668', '#9a8fd9', '#c7d27a', '#d27fb0', '#7fa4d2', '#e0a7a0']

export function makeCamera (view, cw, ch, floorPad = 0, pad = 0.04) {
  const room = ch - floorPad
  const s = Math.min(cw / (view.w * (1 + pad)), room / (view.h * (1 + pad)))
  const ox = cw / 2 - view.x * s
  // on tall screens keep the floor near the bottom and give the spare room to the sky
  const spare = room - view.h * s
  const oy = room / 2 + view.y * s + (spare > 0 ? spare / 2 - Math.min(spare / 2, ch * 0.03) : 0)
  return {
    s,
    x: wx => ox + wx * s,
    y: wy => oy - wy * s,
    wx: px => (px - ox) / s,
    wy: py => (oy - py) / s
  }
}

/** Colour of a penalty stiffness: dusty violet at k = 1 to white-hot at 1e9. */
export function stiffColor (k, a = 1) {
  const t = Math.max(0, Math.min(1, Math.log10(Math.max(k, 1)) / Math.log10(PENALTY_MAX)))
  const stops = [[143, 134, 216], [240, 180, 85], [255, 122, 69], [255, 244, 228]]
  const f = t * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(f))
  const u = f - i
  const c = stops[i].map((v, j) => Math.round(v + (stops[i + 1][j] - v) * u))
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`
}

function roundRect (ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function grid (ctx, cam, cw, ch) {
  const x0 = Math.floor(cam.wx(0))
  const x1 = Math.ceil(cam.wx(cw))
  const y0 = Math.floor(cam.wy(ch))
  const y1 = Math.ceil(cam.wy(0))
  ctx.lineWidth = 1
  for (let x = x0; x <= x1; x++) {
    ctx.strokeStyle = x % 5 === 0 ? 'rgba(239, 228, 204, 0.075)' : 'rgba(239, 228, 204, 0.03)'
    ctx.beginPath()
    ctx.moveTo(Math.round(cam.x(x)) + 0.5, 0)
    ctx.lineTo(Math.round(cam.x(x)) + 0.5, ch)
    ctx.stroke()
  }
  for (let y = y0; y <= y1; y++) {
    ctx.strokeStyle = y % 5 === 0 ? 'rgba(239, 228, 204, 0.075)' : 'rgba(239, 228, 204, 0.03)'
    ctx.beginPath()
    ctx.moveTo(0, Math.round(cam.y(y)) + 0.5)
    ctx.lineTo(cw, Math.round(cam.y(y)) + 0.5)
    ctx.stroke()
  }
  // metre ruler on the left edge
  ctx.fillStyle = 'rgba(239, 228, 204, 0.32)'
  ctx.font = `${Math.max(9, Math.min(11, cam.s * 0.28))}px ui-monospace, Menlo, monospace`
  ctx.textBaseline = 'middle'
  for (let y = Math.max(0, y0); y <= y1; y += 2) {
    const py = cam.y(y)
    ctx.fillRect(0, Math.round(py), y % 10 === 0 ? 14 : 8, 1)
    if (y % 4 === 0) ctx.fillText(`${y} m`, 17, py)
  }
}

// a quiet backdrop: fixed stars and a thin moon, the same on every frame
const STARS = Array.from({ length: 70 }, (_, i) => {
  const r = Math.sin(i * 127.1 + 311.7) * 43758.5453
  const q = Math.sin(i * 269.5 + 183.3) * 24634.6345
  return [r - Math.floor(r), q - Math.floor(q), (i % 7) / 7]
})

function sky (ctx, cw, ch) {
  for (const [x, y, b] of STARS) {
    if (y > 0.62) continue
    ctx.fillStyle = `rgba(239, 228, 204, ${0.12 + b * 0.25})`
    const r = b > 0.8 ? 1.4 : 0.9
    ctx.fillRect(x * cw, y * ch, r, r)
  }
  // narrow stages carry the hint banner up top, so the moon sits below it
  const narrow = cw < 640
  const R = Math.min(cw, ch) * (narrow ? 0.06 : 0.075)
  const mx = cw * (narrow ? 0.84 : 0.8)
  const my = narrow ? Math.min(ch * 0.42, 190) : Math.min(ch * 0.2, R * 3.2)
  const glow = ctx.createRadialGradient(mx, my, R * 0.6, mx, my, R * 3.2)
  glow.addColorStop(0, 'rgba(240, 180, 85, 0.10)')
  glow.addColorStop(1, 'rgba(240, 180, 85, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(mx - R * 3.2, my - R * 3.2, R * 6.4, R * 6.4)
  ctx.save()
  ctx.beginPath()
  ctx.arc(mx, my, R, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = 'rgba(239, 228, 204, 0.82)'
  ctx.fillRect(mx - R, my - R, R * 2, R * 2)
  ctx.fillStyle = '#10141d'
  ctx.beginPath()
  ctx.arc(mx - R * 0.42, my - R * 0.18, R * 0.98, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function hatchBox (ctx, cam, b) {
  const [w, h] = b.size
  const x = cam.x(b.pos[0] - w / 2)
  const y = cam.y(b.pos[1] + h / 2)
  const pw = w * cam.s
  const ph = h * cam.s
  ctx.fillStyle = PALETTE.rock
  ctx.fillRect(x, y, pw, ph)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, pw, ph)
  ctx.clip()
  ctx.strokeStyle = PALETTE.hatch
  ctx.lineWidth = 1
  const step = 9
  for (let i = -ph; i < pw; i += step) {
    ctx.beginPath()
    ctx.moveTo(x + i, y + ph)
    ctx.lineTo(x + i + ph, y)
    ctx.stroke()
  }
  ctx.restore()
  ctx.strokeStyle = 'rgba(239, 228, 204, 0.5)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(x, y + 0.75)
  ctx.lineTo(x + pw, y + 0.75)
  ctx.stroke()
}

function drawCat (ctx, s, w, h, t, blink, alarmed) {
  // body frame: origin at centre, y down, s px per metre
  const W = w * s
  const H = h * s
  ctx.fillStyle = '#060608'
  ctx.strokeStyle = 'rgba(239, 228, 204, 0.85)'
  ctx.lineWidth = Math.max(1, s * 0.025)
  // tail
  ctx.beginPath()
  const sway = Math.sin(t * 1.7) * 0.12
  ctx.moveTo(W * 0.36, H * 0.38)
  ctx.bezierCurveTo(W * 0.75, H * 0.45, W * (0.78 + sway * 0.4), H * -0.1, W * (0.58 + sway), H * -0.32)
  ctx.lineWidth = Math.max(2, s * 0.09)
  ctx.strokeStyle = '#060608'
  ctx.stroke()
  ctx.lineWidth = Math.max(1, s * 0.025)
  ctx.strokeStyle = 'rgba(239, 228, 204, 0.85)'
  // haunch + chest
  ctx.beginPath()
  ctx.moveTo(-W * 0.42, H * 0.5)
  ctx.bezierCurveTo(-W * 0.5, H * 0.05, -W * 0.36, -H * 0.18, -W * 0.18, -H * 0.2)
  ctx.lineTo(W * 0.08, -H * 0.18)
  ctx.bezierCurveTo(W * 0.42, -H * 0.12, W * 0.5, H * 0.2, W * 0.44, H * 0.5)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // head
  const hx = -W * 0.2
  const hy = -H * 0.42
  const r = H * 0.3
  ctx.beginPath()
  ctx.moveTo(hx - r * 0.95, hy + r * 0.1)
  ctx.lineTo(hx - r * 0.8, hy - r * 1.25)
  ctx.lineTo(hx - r * 0.25, hy - r * 0.72)
  ctx.lineTo(hx + r * 0.25, hy - r * 0.72)
  ctx.lineTo(hx + r * 0.8, hy - r * 1.25)
  ctx.lineTo(hx + r * 0.95, hy + r * 0.1)
  ctx.quadraticCurveTo(hx + r, hy + r * 0.95, hx, hy + r * 0.95)
  ctx.quadraticCurveTo(hx - r, hy + r * 0.95, hx - r * 0.95, hy + r * 0.1)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // eyes
  const eyeH = blink ? 0.08 : alarmed ? 0.42 : 0.3
  ctx.fillStyle = alarmed ? PALETTE.ember : PALETTE.gold
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(hx + sx * r * 0.42, hy - r * 0.05, r * 0.2, r * eyeH * 0.6, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  if (!blink) {
    ctx.fillStyle = '#060608'
    for (const sx of [-1, 1]) {
      ctx.beginPath()
      ctx.ellipse(hx + sx * r * 0.42, hy - r * 0.05, r * (alarmed ? 0.1 : 0.05), r * eyeH * 0.5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function drawBody (ctx, cam, b, o) {
  const [w, h] = b.size
  const s = cam.s
  ctx.save()
  ctx.translate(cam.x(b.pos[0]), cam.y(b.pos[1]))
  ctx.rotate(-b.pos[2])
  const W = w * s
  const H = h * s
  if (b.kind === 'cat') {
    drawCat(ctx, s, w, h, o.t, o.blink, o.alarmed)
  } else if (b.kind === 'core') {
    if (o.halo) {
      const g = ctx.createRadialGradient(0, 0, W * 0.3, 0, 0, W * 1.6)
      g.addColorStop(0, 'rgba(240, 180, 85, 0.12)')
      g.addColorStop(1, 'rgba(240, 180, 85, 0)')
      ctx.fillStyle = g
      ctx.fillRect(-W * 1.6, -W * 1.6, W * 3.2, W * 3.2)
    }
    const g = ctx.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2)
    g.addColorStop(0, '#2a2430')
    g.addColorStop(0.55, '#0b0a0e')
    g.addColorStop(1, '#1d1820')
    ctx.fillStyle = g
    roundRect(ctx, -W / 2, -H / 2, W, H, Math.min(W, H) * 0.08)
    ctx.fill()
    ctx.strokeStyle = PALETTE.gold
    ctx.lineWidth = Math.max(1.5, s * 0.05)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(240, 180, 85, 0.35)'
    ctx.lineWidth = 1
    roundRect(ctx, -W * 0.36, -H * 0.36, W * 0.72, H * 0.72, 3)
    ctx.stroke()
    ctx.fillStyle = PALETTE.gold
    ctx.font = `600 ${Math.max(9, s * 0.32)}px ui-monospace, Menlo, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(`${Math.round(b.mass)}`, 0, -H * 0.06)
    ctx.font = `${Math.max(8, s * 0.2)}px ui-monospace, Menlo, monospace`
    ctx.fillStyle = 'rgba(240, 180, 85, 0.7)'
    ctx.fillText('kg', 0, H * 0.2)
  } else {
    const fill = b.kind === 'plank' ? PALETTE.tan : b.kind === 'deck' ? PALETTE.deck : PALETTE.bone
    ctx.fillStyle = o.tint || fill
    roundRect(ctx, -W / 2, -H / 2, W, H, Math.min(W, H) * 0.14)
    ctx.fill()
    ctx.strokeStyle = 'rgba(13, 16, 22, 0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
    if (b.kind === 'mote' || b.kind === 'link') {
      ctx.fillStyle = 'rgba(13, 16, 22, 0.28)'
      ctx.beginPath()
      ctx.arc(0, 0, Math.max(1.2, W * 0.07), 0, Math.PI * 2)
      ctx.fill()
    }
    if (o.tintLabel != null) {
      ctx.fillStyle = 'rgba(13, 16, 22, 0.8)'
      ctx.font = `600 ${Math.max(8, Math.min(W, H) * 0.42)}px ui-monospace, Menlo, monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(o.tintLabel, 0, 0)
    }
  }
  if (o.selected) {
    ctx.setLineDash([4, 3])
    ctx.strokeStyle = PALETTE.ember
    ctx.lineWidth = 1.5
    ctx.strokeRect(-W / 2 - 4, -H / 2 - 4, W + 8, H + 8)
    ctx.setLineDash([])
  }
  ctx.restore()
}

function forceLens (ctx, cam, world, lens) {
  const s = cam.s
  for (const f of world.forces) {
    if (f instanceof Manifold) {
      for (let i = 0; i < f.contacts.length; i++) {
        const c = f.contacts[i]
        const lam = -f.lambda[i * 2]
        if (lam <= 0.01) continue
        const k = f.penalty[i * 2]
        // arrow into B along the contact normal: length and weight grow with log lambda
        const len = (0.1 + Math.log10(1 + lam) * 0.08) * s
        const px = cam.x(c.px)
        const py = cam.y(c.py)
        const ex = px + c.nx * len
        const ey = py - c.ny * len
        ctx.strokeStyle = lens.stiff ? stiffColor(k, 0.95) : 'rgba(255, 122, 69, 0.9)'
        ctx.lineWidth = Math.max(1, Math.min(4, Math.log10(1 + lam) * 0.8))
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(ex, ey)
        const hx = -c.nx
        const hy = c.ny
        const head = Math.min(6, len * 0.4)
        ctx.moveTo(ex + hx * head - hy * head * 0.6, ey + hy * head + hx * head * 0.6)
        ctx.lineTo(ex, ey)
        ctx.lineTo(ex + hx * head + hy * head * 0.6, ey + hy * head - hx * head * 0.6)
        ctx.stroke()
        ctx.fillStyle = ctx.strokeStyle
        ctx.beginPath()
        ctx.arc(px, py, Math.max(1.5, ctx.lineWidth * 0.8), 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (f instanceof Joint) {
      const p = f.anchors()
      const ax = cam.x(p.ax)
      const ay = cam.y(p.ay)
      const load = f.load()
      if (f.kind === 'drag') {
        ctx.strokeStyle = 'rgba(239, 228, 204, 0.6)'
        ctx.setLineDash([3, 4])
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(cam.x(p.bx), cam.y(p.by))
        ctx.stroke()
        ctx.setLineDash([])
        continue
      }
      const frac = Number.isFinite(f.strength) ? Math.min(1, load / f.strength) : 0
      const r = Math.max(2.5, Math.min(11, 2 + Math.log10(1 + load) * 1.7))
      ctx.fillStyle = PALETTE.ink
      ctx.beginPath()
      ctx.arc(ax, ay, r + 1.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = lens.stiff ? stiffColor(f.penalty[0], 1) : PALETTE.bone
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(ax, ay, r, 0, Math.PI * 2)
      ctx.stroke()
      if (Number.isFinite(f.strength)) {
        ctx.strokeStyle = frac > 0.8 ? PALETTE.ember : PALETTE.gold
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(ax, ay, r + 4, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2)
        ctx.stroke()
      }
    }
  }
}

export function draw (ctx, cw, ch, scene, o) {
  const { world, view } = scene
  const cam = makeCamera(view, cw, ch, o.floorPad || 0)
  const bg = ctx.createLinearGradient(0, 0, 0, ch)
  bg.addColorStop(0, '#121622')
  bg.addColorStop(1, PALETTE.ink)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, cw, ch)
  ctx.save()
  if (o.shake) ctx.translate(o.shake[0], o.shake[1])
  grid(ctx, cam, cw, ch)
  const vg = ctx.createRadialGradient(cw * 0.5, ch * 0.42, Math.min(cw, ch) * 0.25, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.8)
  vg.addColorStop(0, 'rgba(13, 16, 22, 0)')
  vg.addColorStop(1, 'rgba(5, 6, 9, 0.55)')
  ctx.fillStyle = vg
  ctx.fillRect(-20, -20, cw + 40, ch + 40)
  sky(ctx, cw, ch)

  // goal marks
  if (o.goal) o.goal(ctx, cam)

  for (const b of world.bodies) if (b.fixed) hatchBox(ctx, cam, b)

  // joints under the bodies: rope threads
  ctx.strokeStyle = 'rgba(239, 228, 204, 0.35)'
  ctx.lineWidth = 1.5
  for (const f of world.forces) {
    if (!(f instanceof Joint) || f.kind === 'drag') continue
    const A = f.A
    const B = f.B
    if (!A || !B) continue
    const p = f.anchors()
    ctx.beginPath()
    if (A.fixed) ctx.moveTo(cam.x(p.ax), cam.y(p.ay))
    else {
      ctx.moveTo(cam.x(A.pos[0]), cam.y(A.pos[1]))
      ctx.lineTo(cam.x(p.ax), cam.y(p.ay))
    }
    if (!B.fixed) ctx.lineTo(cam.x(B.pos[0]), cam.y(B.pos[1]))
    ctx.stroke()
  }

  for (const b of world.bodies) {
    if (b.fixed) continue
    const tint = o.lens.graph && b.kind !== 'cat' && b.kind !== 'core' ? GRAPH[b.color % GRAPH.length] : null
    drawBody(ctx, cam, b, {
      t: o.t,
      blink: o.blink,
      alarmed: o.alarmed,
      halo: !o.reduced,
      tint,
      tintLabel: tint ? String(b.color) : null,
      selected: b.id === o.selectedId
    })
    if (o.lens.graph && (b.kind === 'cat' || b.kind === 'core')) {
      ctx.fillStyle = GRAPH[b.color % GRAPH.length]
      ctx.beginPath()
      ctx.arc(cam.x(b.pos[0]), cam.y(b.pos[1] + b.size[1] / 2) - 8, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = PALETTE.ink
      ctx.font = '600 9px ui-monospace, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(b.color), cam.x(b.pos[0]), cam.y(b.pos[1] + b.size[1] / 2) - 8)
    }
  }

  if (o.lens.forces || o.lens.stiff) forceLens(ctx, cam, world, o.lens)
  else {
    for (const f of world.forces) {
      if (f instanceof Joint && f.kind === 'drag') {
        const p = f.anchors()
        ctx.strokeStyle = 'rgba(239, 228, 204, 0.6)'
        ctx.setLineDash([3, 4])
        ctx.beginPath()
        ctx.moveTo(cam.x(p.ax), cam.y(p.ay))
        ctx.lineTo(cam.x(p.bx), cam.y(p.by))
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
  }

  // effects: impacts and snaps
  for (const fx of o.fx) {
    const age = (o.now - fx.at) / fx.life
    if (age >= 1) continue
    const px = cam.x(fx.x)
    const py = cam.y(fx.y)
    if (fx.type === 'impact') {
      ctx.strokeStyle = `rgba(239, 228, 204, ${0.55 * (1 - age)})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(px, py, 4 + age * fx.size * cam.s, 0, Math.PI * 2)
      ctx.stroke()
    } else if (fx.type === 'snap') {
      ctx.fillStyle = `rgba(255, 122, 69, ${0.9 * (1 - age)})`
      ctx.beginPath()
      ctx.arc(px, py, 3 + (1 - age) * 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = `rgba(255, 244, 228, ${1 - age})`
      ctx.lineWidth = 1.5
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + fx.seed
        const r0 = 6 + age * 26
        const r1 = r0 + 7 * (1 - age)
        ctx.beginPath()
        ctx.moveTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0)
        ctx.lineTo(px + Math.cos(a) * r1, py + Math.sin(a) * r1)
        ctx.stroke()
      }
      ctx.fillStyle = `rgba(255, 244, 228, ${1 - age})`
      ctx.font = '600 11px ui-monospace, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.fillText(`λ ${Math.round(fx.load)} N`, px, py - 18 - age * 14)
    }
  }

  // keyboard claw
  if (o.claw) {
    const px = cam.x(o.claw.x)
    const py = cam.y(o.claw.y)
    ctx.strokeStyle = o.claw.holding ? PALETTE.ember : PALETTE.bone
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(px - 10, py)
    ctx.lineTo(px - 4, py)
    ctx.moveTo(px + 4, py)
    ctx.lineTo(px + 10, py)
    ctx.moveTo(px, py - 10)
    ctx.lineTo(px, py - 4)
    ctx.moveTo(px, py + 4)
    ctx.lineTo(px, py + 10)
    ctx.stroke()
  }
  ctx.restore()
  return cam
}
