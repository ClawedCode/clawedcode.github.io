// The waking room: a tiny deterministic game engine. The dream never runs
// this code. It exists so the network had something to learn from, and so
// the page can keep a waking twin beside the dream to show where they part.

export const W = 48
export const H = 48
export const K = 7 // palette entries the network predicts

export const FLOOR = 0
export const RUG = 1
export const WALL = 2
export const CAT = 3
export const EYE = 4
export const YARN = 5
export const FISH = 6

export const ACTIONS = ['still', 'up', 'down', 'left', 'right']
export const NA = ACTIONS.length
const DIRS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]

// Sprites: 1 = body colour, 2 = eye, 0 = see-through.
const CAT_SPRITE = [
  [1, 0, 0, 0, 1],
  [1, 2, 1, 2, 1],
  [1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1]
]
export const CAT_W = 5
export const CAT_H = 4
const FISH_SPRITE = [
  [1, 1, 0],
  [1, 1, 1]
]
export const FISH_W = 3
export const FISH_H = 2
export const BALL = 2

export const rng = seed => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const overlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
  ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah

const hitsWall = (tiles, x, y, w, h) => {
  if (x < 0 || y < 0 || x + w > W || y + h > H) return true
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) if (tiles[j * W + i] === WALL) return true
  }
  return false
}

const freeSpot = (world, w, h, rand) => {
  for (let tries = 0; tries < 400; tries++) {
    const x = 1 + Math.floor(rand() * (W - w - 2))
    const y = 1 + Math.floor(rand() * (H - h - 2))
    if (hitsWall(world.tiles, x, y, w, h)) continue
    if (overlap(x, y, w, h, world.cat.x - 1, world.cat.y - 1, CAT_W + 2, CAT_H + 2)) continue
    if (world.balls.some(b => overlap(x, y, w, h, b.x, b.y, BALL, BALL))) continue
    if (world.fish.some(f => overlap(x, y, w, h, f.x - 1, f.y - 1, FISH_W + 2, FISH_H + 2))) continue
    return { x, y }
  }
  return null
}

/** A random room: walls round the edge, a few blocks of furniture, rugs. */
export function makeRoom (seed, opts = {}) {
  const rand = rng(seed)
  const tiles = new Uint8Array(W * H)
  const rect = (x, y, w, h, v) => {
    for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) tiles[j * W + i] = v
    }
  }
  const rugs = opts.rugs ?? Math.floor(rand() * 4)
  for (let r = 0; r < rugs; r++) {
    rect(2 + Math.floor(rand() * 34), 2 + Math.floor(rand() * 34), 5 + Math.floor(rand() * 14), 4 + Math.floor(rand() * 12), RUG)
  }
  rect(0, 0, W, 1, WALL)
  rect(0, H - 1, W, 1, WALL)
  rect(0, 0, 1, H, WALL)
  rect(W - 1, 0, 1, H, WALL)
  const blocks = opts.blocks ?? Math.floor(rand() * 6)
  for (let b = 0; b < blocks; b++) {
    const horizontal = rand() < 0.5
    const w = horizontal ? 3 + Math.floor(rand() * 12) : 2 + Math.floor(rand() * 3)
    const h = horizontal ? 2 + Math.floor(rand() * 3) : 3 + Math.floor(rand() * 12)
    rect(3 + Math.floor(rand() * (W - 6 - w)), 3 + Math.floor(rand() * (H - 6 - h)), w, h, WALL)
  }
  const world = { tiles, cat: { x: 0, y: 0 }, balls: [], fish: [], rand, eaten: 0, kicks: 0, tick: 0 }
  // the cat needs room: try the middle first, then anywhere free
  const mid = { x: 21, y: 22 }
  world.cat = hitsWall(tiles, mid.x, mid.y, CAT_W, CAT_H) ? (freeSpot({ ...world, cat: { x: -99, y: -99 } }, CAT_W, CAT_H, rand) || mid) : mid
  if (hitsWall(tiles, world.cat.x, world.cat.y, CAT_W, CAT_H)) rect(world.cat.x, world.cat.y, CAT_W, CAT_H, FLOOR)
  const nBalls = opts.balls ?? 1 + (rand() < 0.3 ? 1 : 0)
  for (let b = 0; b < nBalls; b++) {
    const p = freeSpot(world, BALL, BALL, rand)
    if (!p) continue
    const moving = opts.still ? false : rand() < 0.6
    world.balls.push({ x: p.x, y: p.y, vx: moving ? (rand() < 0.5 ? -1 : 1) : 0, vy: moving ? (rand() < 0.5 ? -1 : 1) : 0 })
  }
  const nFish = opts.fish ?? 1 + Math.floor(rand() * 2)
  for (let f = 0; f < nFish; f++) {
    const p = freeSpot(world, FISH_W, FISH_H, rand)
    if (p) world.fish.push(p)
  }
  return world
}

export const cloneWorld = w => ({
  tiles: w.tiles.slice(),
  cat: { ...w.cat },
  balls: w.balls.map(b => ({ ...b })),
  fish: w.fish.map(f => ({ ...f })),
  rand: w.rand,
  eaten: w.eaten,
  kicks: w.kicks,
  tick: w.tick
})

/** One tick of the waking rules. Returns what happened, for sound and lens. */
export function step (world, action) {
  const ev = { moved: false, blocked: false, kicked: 0, ate: 0 }
  const [dx, dy] = DIRS[action] || DIRS[0]
  const c = world.cat
  if (dx || dy) {
    if (hitsWall(world.tiles, c.x + dx, c.y + dy, CAT_W, CAT_H)) ev.blocked = true
    else {
      c.x += dx
      c.y += dy
      ev.moved = true
    }
  }
  for (const b of world.balls) {
    if ((dx || dy) && overlap(c.x, c.y, CAT_W, CAT_H, b.x, b.y, BALL, BALL)) {
      b.vx = dx
      b.vy = dy
      ev.kicked++
      world.kicks++
    }
    const blockedAt = (x, y) => hitsWall(world.tiles, x, y, BALL, BALL) || overlap(x, y, BALL, BALL, c.x, c.y, CAT_W, CAT_H)
    if (b.vx) {
      if (blockedAt(b.x + b.vx, b.y)) b.vx = -b.vx
      else b.x += b.vx
    }
    if (b.vy) {
      if (blockedAt(b.x, b.y + b.vy)) b.vy = -b.vy
      else b.y += b.vy
    }
  }
  for (let i = 0; i < world.fish.length; i++) {
    const f = world.fish[i]
    if (!overlap(c.x, c.y, CAT_W, CAT_H, f.x, f.y, FISH_W, FISH_H)) continue
    ev.ate++
    world.eaten++
    world.fish.splice(i, 1)
    i--
    const p = freeSpot(world, FISH_W, FISH_H, world.rand)
    if (p) world.fish.push(p)
  }
  world.tick++
  return ev
}

/** Paint the world into palette indices, the only thing the dream ever sees. */
export function render (world, out = new Uint8Array(W * H)) {
  out.set(world.tiles)
  for (const f of world.fish) {
    for (let j = 0; j < FISH_H; j++) {
      for (let i = 0; i < FISH_W; i++) if (FISH_SPRITE[j][i]) out[(f.y + j) * W + f.x + i] = FISH
    }
  }
  for (const b of world.balls) {
    for (let j = 0; j < BALL; j++) for (let i = 0; i < BALL; i++) out[(b.y + j) * W + b.x + i] = YARN
  }
  const c = world.cat
  for (let j = 0; j < CAT_H; j++) {
    for (let i = 0; i < CAT_W; i++) {
      const s = CAT_SPRITE[j][i]
      const x = c.x + i
      const y = c.y + j
      if (s && x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = s === 2 ? EYE : CAT
    }
  }
  return out
}

/** A wandering cat: hunts fish, bats yarn, sometimes just sits. */
export function makePilot (seed) {
  const rand = rng(seed)
  let held = 0
  let current = 0
  return world => {
    if (held > 0) {
      held--
      return current
    }
    const c = world.cat
    const roll = rand()
    let target = null
    if (roll < 0.45 && world.fish.length) target = world.fish[0]
    else if (roll < 0.7 && world.balls.length) target = world.balls[0]
    if (target && rand() < 0.8) {
      const ex = target.x - (c.x + 2)
      const ey = target.y - (c.y + 1)
      current = Math.abs(ex) > Math.abs(ey) ? (ex < 0 ? 3 : 4) : (ey < 0 ? 1 : 2)
      held = Math.floor(rand() * 4)
    } else {
      current = rand() < 0.2 ? 0 : 1 + Math.floor(rand() * 4)
      held = 1 + Math.floor(rand() * 7)
    }
    return current
  }
}

// Locate the cat in any frame, waking or dreamt, by its eyes.
export function findCat (frame) {
  let sx = 0
  let sy = 0
  let n = 0
  for (let i = 0; i < frame.length; i++) {
    if (frame[i] === EYE) {
      sx += i % W
      sy += (i / W) | 0
      n++
    }
  }
  return n ? { x: sx / n, y: sy / n, n } : null
}
