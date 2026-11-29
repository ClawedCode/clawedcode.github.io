import { RES, PIXELS, rng } from './engine'

const SS = 4
const S = RES * SS

const surface = () => {
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')
  ctx.scale(SS, SS)
  return { c, ctx }
}

// Downsample the supersampled drawing to the training grid as 0..1 floats.
export const toRGB = src => {
  const c = document.createElement('canvas')
  c.width = RES
  c.height = RES
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, RES, RES)
  const px = ctx.getImageData(0, 0, RES, RES).data
  const rgb = new Float32Array(PIXELS * 3)
  for (let i = 0; i < PIXELS; i++) {
    rgb[i * 3] = px[i * 4] / 255
    rgb[i * 3 + 1] = px[i * 4 + 1] / 255
    rgb[i * 3 + 2] = px[i * 4 + 2] / 255
  }
  return rgb
}

const fur = (ctx, rand, count, tint) => {
  ctx.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const x = rand() * RES
    const y = rand() * RES
    const a = -1.2 + rand() * 0.5 + Math.sin(x * 0.03) * 0.3
    const len = 4 + rand() * 7
    ctx.strokeStyle = tint(rand())
    ctx.lineWidth = 0.35 + rand() * 0.5
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + 1, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len)
    ctx.stroke()
  }
}

function drawEye (ctx) {
  const rand = rng(7)
  const bg = ctx.createRadialGradient(96, 104, 10, 96, 104, 150)
  bg.addColorStop(0, '#2a2236')
  bg.addColorStop(1, '#09070d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, RES, RES)
  fur(ctx, rand, 900, r => `rgba(${120 + r * 60}, ${110 + r * 50}, ${150 + r * 60}, ${0.07 + r * 0.1})`)
  const almond = () => {
    ctx.beginPath()
    ctx.moveTo(22, 104)
    ctx.bezierCurveTo(50, 50, 142, 46, 172, 98)
    ctx.bezierCurveTo(144, 150, 52, 156, 22, 104)
    ctx.closePath()
  }
  ctx.save()
  almond()
  ctx.clip()
  const iris = ctx.createRadialGradient(98, 101, 4, 98, 101, 52)
  iris.addColorStop(0, '#fff1a0')
  iris.addColorStop(0.35, '#e7d457')
  iris.addColorStop(0.72, '#93ad35')
  iris.addColorStop(1, '#2d4214')
  ctx.fillStyle = '#1c2410'
  ctx.fillRect(0, 0, RES, RES)
  ctx.fillStyle = iris
  ctx.beginPath()
  ctx.arc(98, 101, 50, 0, Math.PI * 2)
  ctx.fill()
  // radial fibres
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2
    const r0 = 12 + rand() * 8
    const r1 = 30 + rand() * 18
    ctx.strokeStyle = `rgba(${90 + rand() * 60}, ${70 + rand() * 60}, 20, ${0.18 + rand() * 0.2})`
    ctx.lineWidth = 0.6
    ctx.beginPath()
    ctx.moveTo(98 + Math.cos(a) * r0, 101 + Math.sin(a) * r0)
    ctx.lineTo(98 + Math.cos(a) * r1, 101 + Math.sin(a) * r1)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(20, 28, 8, 0.85)'
  ctx.beginPath()
  ctx.arc(98, 101, 50, 0, Math.PI * 2)
  ctx.arc(98, 101, 46, 0, Math.PI * 2, true)
  ctx.fill()
  // the slit pupil
  ctx.fillStyle = '#040306'
  ctx.beginPath()
  ctx.ellipse(98, 101, 5.2, 38, 0, 0, Math.PI * 2)
  ctx.fill()
  // catchlight: a four-pane window reflected in the cornea
  const hl = ctx.createRadialGradient(118, 80, 0, 118, 80, 14)
  hl.addColorStop(0, 'rgba(255,255,240,0.5)')
  hl.addColorStop(1, 'rgba(255,255,240,0)')
  ctx.fillStyle = hl
  ctx.beginPath()
  ctx.arc(118, 80, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fffbea'
  ctx.beginPath()
  ctx.roundRect(111, 73.5, 14, 13, 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(70, 80, 30, 0.95)'
  ctx.fillRect(117.2, 73.5, 1.6, 13)
  ctx.fillRect(111, 79.2, 14, 1.6)
  ctx.restore()
  almond()
  ctx.strokeStyle = '#030205'
  ctx.lineWidth = 3.2
  ctx.stroke()
}

function drawWindow (ctx) {
  const rand = rng(11)
  ctx.fillStyle = '#1f1424'
  ctx.fillRect(0, 0, RES, RES)
  fur(ctx, rand, 260, r => `rgba(${70 + r * 40}, ${40 + r * 30}, ${80 + r * 40}, 0.12)`)
  const sky = ctx.createLinearGradient(0, 22, 0, 140)
  sky.addColorStop(0, '#0b1240')
  sky.addColorStop(0.7, '#33286b')
  sky.addColorStop(1, '#7a4b7c')
  ctx.fillStyle = sky
  ctx.fillRect(30, 22, 132, 118)
  for (let i = 0; i < 26; i++) {
    const x = 32 + rand() * 128
    const y = 24 + rand() * 80
    ctx.fillStyle = `rgba(255, 245, 220, ${0.35 + rand() * 0.6})`
    ctx.beginPath()
    ctx.arc(x, y, 0.5 + rand() * 0.7, 0, Math.PI * 2)
    ctx.fill()
  }
  const glow = ctx.createRadialGradient(132, 52, 14, 132, 52, 40)
  glow.addColorStop(0, 'rgba(255, 236, 190, 0.35)')
  glow.addColorStop(1, 'rgba(255, 236, 190, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(30, 22, 132, 118)
  ctx.fillStyle = '#f6ecd0'
  ctx.beginPath()
  ctx.arc(132, 52, 15, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(170, 150, 120, 0.45)'
  for (const [x, y, r] of [[127, 47, 3.5], [137, 58, 2.6], [139, 46, 1.8]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  // a distant roofline
  ctx.fillStyle = '#0a0a1c'
  ctx.beginPath()
  ctx.moveTo(30, 140)
  ctx.lineTo(30, 118); ctx.lineTo(52, 118); ctx.lineTo(52, 106); ctx.lineTo(70, 96); ctx.lineTo(88, 106)
  ctx.lineTo(88, 122); ctx.lineTo(112, 122); ctx.lineTo(112, 112); ctx.lineTo(162, 112); ctx.lineTo(162, 140)
  ctx.fill()
  ctx.fillStyle = '#ffcf6a'
  ctx.fillRect(60, 110, 4, 5)
  ctx.fillRect(140, 118, 4, 4)
  // frame
  ctx.fillStyle = '#3a2418'
  ctx.fillRect(26, 18, 140, 5)
  ctx.fillRect(26, 18, 5, 126)
  ctx.fillRect(161, 18, 5, 126)
  ctx.fillRect(94, 18, 4, 126)
  ctx.fillRect(26, 78, 140, 4)
  // sill
  ctx.fillStyle = '#6b4a35'
  ctx.fillRect(18, 140, 156, 10)
  ctx.fillStyle = '#2a1a12'
  ctx.fillRect(18, 150, 156, 4)
  // the cat on the sill
  ctx.fillStyle = '#050407'
  ctx.beginPath()
  ctx.moveTo(52, 141)
  ctx.bezierCurveTo(46, 120, 52, 100, 62, 92)
  ctx.lineTo(60, 78)
  ctx.lineTo(68, 86)
  ctx.bezierCurveTo(72, 84, 76, 84, 80, 86)
  ctx.lineTo(88, 78)
  ctx.lineTo(86, 93)
  ctx.bezierCurveTo(96, 102, 98, 124, 92, 141)
  ctx.closePath()
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = '#050407'
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(90, 140)
  ctx.bezierCurveTo(112, 142, 118, 128, 108, 120)
  ctx.stroke()
  ctx.fillStyle = '#e8f06a'
  ctx.beginPath()
  ctx.ellipse(68.5, 93, 2.2, 1.4, 0, 0, Math.PI * 2)
  ctx.ellipse(79.5, 93, 2.2, 1.4, 0, 0, Math.PI * 2)
  ctx.fill()
}

// The third memory starts as a few lines on paper and becomes whatever the
// visitor inks or brings.
function drawMark (ctx) {
  ctx.fillStyle = '#efe6d6'
  ctx.fillRect(0, 0, RES, RES)
  const rand = rng(3)
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(120, 100, 70, ${rand() * 0.05})`
    ctx.fillRect(rand() * RES, rand() * RES, 1 + rand() * 2, 1)
  }
  ctx.strokeStyle = '#2b1d3a'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(60, 120)
  ctx.bezierCurveTo(56, 92, 64, 74, 72, 66)
  ctx.lineTo(70, 46)
  ctx.lineTo(84, 60)
  ctx.bezierCurveTo(92, 57, 100, 57, 108, 60)
  ctx.lineTo(122, 46)
  ctx.lineTo(120, 66)
  ctx.bezierCurveTo(130, 76, 136, 96, 130, 120)
  ctx.stroke()
  ctx.fillStyle = '#2b1d3a'
  ctx.beginPath()
  ctx.arc(84, 84, 3, 0, Math.PI * 2)
  ctx.arc(108, 84, 3, 0, Math.PI * 2)
  ctx.fill()
}

export const INKS = [
  { id: 'void', label: 'void ink', color: '#2b1d3a' },
  { id: 'ember', label: 'ember ink', color: '#e0582a' },
  { id: 'tide', label: 'tide ink', color: '#1d8f8a' },
  { id: 'paper', label: 'paper (erase)', color: '#efe6d6' }
]

export const MEMORIES = [
  {
    id: 'eye',
    title: 'the eye',
    budget: 36,
    goal: 22,
    line: 'the first thing a void cat keeps is an eye. it gets 36 splats to hold it with. the slit and the little window caught in the cornea are the parts it cannot lose.',
    hint: 'new splats grow where the error is worst, and fur is all error. paint attention on the slit and the reflection so their error counts for more, then begin again: the new seed follows your attention. forget splats spent on fur.',
    keepsakes: [
      { id: 'slit', label: 'slit pupil', x: 98, y: 101, r: 20, db: 26, lx: 98, ly: 129, anchor: 'middle' },
      { id: 'glint', label: 'window in the eye', x: 118, y: 80, r: 10, db: 23, lx: 118, ly: 65, anchor: 'middle' }
    ],
    draw: drawEye
  },
  {
    id: 'window',
    title: 'the window',
    budget: 44,
    goal: 25,
    line: 'the window it saw in the eye. a moon, a roofline, someone small on the sill. 44 splats. the moon is easy. two lit eyes the size of a fingernail are not.',
    hint: 'eyes this small drown in the dark around them. a splat has to land on each one and shrink to fit. use attention to pull the sampler there.',
    keepsakes: [
      { id: 'eyes', label: 'eyes on the sill', x: 74, y: 93, r: 9, db: 26, lx: 86, ly: 104, anchor: 'start' },
      { id: 'ears', label: 'ears against the sky', x: 74, y: 82, r: 14, db: 25, lx: 74, ly: 64, anchor: 'middle' },
      { id: 'moon', label: 'the moon', x: 132, y: 52, r: 18, db: 20, lx: 132, ly: 80, anchor: 'middle' }
    ],
    draw: drawWindow
  },
  {
    id: 'mark',
    title: 'your mark',
    budget: 128,
    goal: 30,
    line: 'now give it something of yours. ink on the paper, or drop in a picture: it never leaves this page. 128 splats chase every stroke while you draw.',
    hint: 'ink while it recalls. each stroke is new error, and new splats grow into it. draw more than 128 splats can follow and it blurs, so forget what you can spare.',
    keepsakes: [],
    needsInk: true,
    draw: drawMark
  },
  {
    id: 'forget',
    title: 'forgetting',
    budget: 128,
    goal: null,
    finale: true,
    line: 'every memory costs numbers, eight per splat. turn the keep dial down and the least important splats are forgotten first. the rest move to cover for them.',
    hint: 'a splat is important when it carries a lot of the picture inside its pixels\' top ten. paint attention on what you want to survive, then keep 24 or fewer.',
    keepsakes: [],
    keepGoal: 24,
    draw: drawMark
  }
]

export const paintMemory = memory => {
  const { c, ctx } = surface()
  memory.draw(ctx)
  return c
}

// Cover-fit any image into a fresh supersampled surface.
export const paintImage = img => {
  const { c, ctx } = surface()
  const s = Math.max(RES / img.width, RES / img.height)
  const w = img.width * s
  const h = img.height * s
  ctx.drawImage(img, (RES - w) / 2, (RES - h) / 2, w, h)
  return c
}

export const keepsakeMask = k => {
  const idx = []
  for (let y = Math.floor(k.y - k.r); y <= Math.ceil(k.y + k.r); y++) {
    for (let x = Math.floor(k.x - k.r); x <= Math.ceil(k.x + k.r); x++) {
      if (x < 0 || y < 0 || x >= RES || y >= RES) continue
      if ((x + 0.5 - k.x) ** 2 + (y + 0.5 - k.y) ** 2 <= k.r * k.r) idx.push(y * RES + x)
    }
  }
  return idx
}

export const psnr = (rgb, out, idx) => {
  let se = 0
  let count = 0
  const each = i => {
    for (let c = 0; c < 3; c++) {
      const v = Math.min(1, Math.max(0, out[i * 4 + c]))
      const d = v - rgb[i * 3 + c]
      se += d * d
    }
    count += 3
  }
  if (idx) idx.forEach(each)
  else for (let i = 0; i < PIXELS; i++) each(i)
  const mse = se / Math.max(count, 1)
  return mse <= 1e-10 ? 60 : Math.min(60, -10 * Math.log10(mse))
}
