import { rng } from './net'
import { GRID, EXTENT, MAX_DATA } from './engine'

// A dream is a mask: the region the void should learn to put its samples in.
// Masks are MASK px square and cover world [-REACH, REACH] on both axes.
export const MASK = 256
export const REACH = 1.2

export const DREAMS = [
  {
    id: 'eyes',
    title: 'two eyes in the dark',
    line: 'the void dreams by jumping from noise. first it must learn where the eyes are.',
    task: 'set the dial to instant, one step, and watch the old way blur two eyes into one. then let it learn the chord.',
    keepAt: 0.72,
    minSteps: 1200,
    needs: 'compare'
  },
  {
    id: 'cat',
    title: 'the cat that sits in it',
    line: 'every point of noise has exactly one place it lands. the map is the dream.',
    task: 'drag the noise seed e until its one-jump landing x sits inside the dashed ring on the left ear.',
    keepAt: 0.76,
    minSteps: 2500,
    needs: 'ear'
  },
  {
    id: 'yours',
    title: 'something of yours',
    line: 'type a word or draw a shape. the void will learn it while you watch, and then dream it in one step.',
    task: 'feed it a dream: type a word or paint with the brush.',
    keepAt: 0.76,
    minSteps: 3200,
    needs: 'own'
  }
]

// left-ear target in world units (centre, radius) for the cat dream
export const EAR = { x: -0.43, y: -0.78, r: 0.15 }

const toMaskPx = w => (w / REACH * 0.5 + 0.5) * MASK

const almond = (ctx, cx, cy, w, h, tilt) => {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(tilt)
  ctx.beginPath()
  ctx.moveTo(-w, 0)
  ctx.quadraticCurveTo(0, -h * 2, w, 0)
  ctx.quadraticCurveTo(0, h * 2, -w, 0)
  ctx.fill()
  ctx.restore()
}

const slit = (ctx, cx, cy, w, h) => {
  ctx.beginPath()
  ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2)
  ctx.fill()
}

export const paintDream = (ctx, id) => {
  ctx.clearRect(0, 0, MASK, MASK)
  ctx.fillStyle = '#fff'
  ctx.strokeStyle = '#fff'
  if (id === 'eyes') {
    const y = toMaskPx(-0.05)
    almond(ctx, toMaskPx(-0.52), y, 52, 25, 0.1)
    almond(ctx, toMaskPx(0.52), y, 52, 25, -0.1)
    ctx.globalCompositeOperation = 'destination-out'
    slit(ctx, toMaskPx(-0.52), y, 6, 21)
    slit(ctx, toMaskPx(0.52), y, 6, 21)
    ctx.globalCompositeOperation = 'source-over'
  } else if (id === 'cat') {
    const P = (x, y) => [toMaskPx(x), toMaskPx(y)]
    // body
    ctx.beginPath()
    ctx.ellipse(...P(0.02, 0.45), 0.5 / REACH * MASK / 2, 0.55 / REACH * MASK / 2, 0, 0, Math.PI * 2)
    ctx.fill()
    // head
    ctx.beginPath()
    ctx.arc(...P(0, -0.35), 0.36 / REACH * MASK / 2, 0, Math.PI * 2)
    ctx.fill()
    // ears
    ctx.beginPath(); ctx.moveTo(...P(-0.33, -0.48)); ctx.lineTo(...P(-0.45, -0.92)); ctx.lineTo(...P(-0.1, -0.64)); ctx.fill()
    ctx.beginPath(); ctx.moveTo(...P(0.33, -0.48)); ctx.lineTo(...P(0.45, -0.92)); ctx.lineTo(...P(0.1, -0.64)); ctx.fill()
    // tail curling round the front
    ctx.lineWidth = 15
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(...P(0.42, 0.78))
    ctx.bezierCurveTo(...P(0.95, 0.75), ...P(0.98, 0.2), ...P(0.72, -0.05))
    ctx.stroke()
    // eyes are absence
    ctx.globalCompositeOperation = 'destination-out'
    almond(ctx, ...P(-0.14, -0.36), 11, 5, 0.15)
    almond(ctx, ...P(0.14, -0.36), 11, 5, -0.15)
    ctx.globalCompositeOperation = 'source-over'
  }
}

export const paintWord = (ctx, word) => {
  ctx.clearRect(0, 0, MASK, MASK)
  const text = word.trim().slice(0, 12)
  if (!text) return
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let size = 150
  ctx.font = `700 ${size}px Georgia, 'Times New Roman', serif`
  const w = ctx.measureText(text).width
  if (w > MASK * 0.86) size = Math.floor(size * MASK * 0.86 / w)
  ctx.font = `700 ${size}px Georgia, 'Times New Roman', serif`
  ctx.fillText(text, MASK / 2, MASK / 2 + size * 0.04)
}

/** Brush stroke in world units; erase removes instead of adds. */
export const paintStroke = (ctx, a, b, radius, erase) => {
  ctx.save()
  ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over'
  ctx.strokeStyle = '#fff'
  ctx.fillStyle = '#fff'
  ctx.lineCap = 'round'
  ctx.lineWidth = radius / REACH * MASK
  ctx.beginPath()
  ctx.moveTo(toMaskPx(a.x), toMaskPx(a.y))
  ctx.lineTo(toMaskPx(b.x), toMaskPx(b.y))
  ctx.stroke()
  ctx.restore()
}

/** Sample data points (world units) from a mask, and the ghost grid shown behind the dream. */
export const sampleMask = (ctx, seed = 1) => {
  const img = ctx.getImageData(0, 0, MASK, MASK).data
  const on = []
  for (let i = 0; i < MASK * MASK; i++) if (img[i * 4 + 3] > 127) on.push(i)
  const rand = rng(seed)
  const n = on.length ? MAX_DATA : 0
  const pts = new Float32Array(MAX_DATA * 2)
  for (let k = 0; k < n; k++) {
    const p = on[Math.floor(rand() * on.length)]
    const x = (p % MASK) + rand()
    const y = Math.floor(p / MASK) + rand()
    pts[k * 2] = (x / MASK * 2 - 1) * REACH
    pts[k * 2 + 1] = (y / MASK * 2 - 1) * REACH
  }
  return { points: pts, count: n, area: on.length / (MASK * MASK) }
}

let ghostCanvas = null
export const ghostGrid = maskCanvas => {
  if (!ghostCanvas) {
    ghostCanvas = document.createElement('canvas')
    ghostCanvas.width = GRID
    ghostCanvas.height = GRID
  }
  const g = ghostCanvas.getContext('2d', { willReadFrequently: true })
  g.clearRect(0, 0, GRID, GRID)
  const size = GRID * REACH / EXTENT
  const off = (GRID - size) / 2
  g.filter = 'blur(1.2px)'
  g.drawImage(maskCanvas, off, off, size, size)
  g.filter = 'none'
  const d = g.getImageData(0, 0, GRID, GRID).data
  const out = new Float32Array(GRID * GRID)
  for (let i = 0; i < GRID * GRID; i++) out[i] = d[i * 4 + 3] / 255
  return out
}

export const makeMask = () => {
  const c = document.createElement('canvas')
  c.width = MASK
  c.height = MASK
  return c
}
