// The three trials and the studio: scene builders and judges.
import { World, Body, Joint } from './avbd'

export const KINDS = {
  mote: { w: 0.7, h: 0.7, density: 1, friction: 0.6, label: 'mote' },
  link: { w: 0.45, h: 0.45, density: 1, friction: 0.5, label: 'mote' },
  plank: { w: 3.6, h: 0.35, density: 1, friction: 0.6, label: 'plank' },
  deck: { w: 0.9, h: 0.25, density: 1, friction: 0.7, label: 'deck' },
  core: { w: 1.5, h: 1.5, density: 450, friction: 0.6, label: 'core' },
  cat: { w: 1.1, h: 0.8, density: 2, friction: 0.9, label: 'cat' }
}

export const make = (world, kind, x, y, a = 0) => {
  const k = KINDS[kind]
  return world.add(new Body({ x, y, a, w: k.w, h: k.h, density: k.density, friction: k.friction, kind }))
}

const rock = (world, x, y, w, h) => world.add(new Body({ x, y, w, h, fixed: true, kind: 'rock', friction: 0.7 }))

const base = params => {
  const world = new World(params)
  const ground = world.add(new Body({ x: 0, y: -1, w: 80, h: 2, fixed: true, kind: 'ground', friction: 0.7 }))
  return { world, ground }
}

const touching = (world, a, b) => {
  const k1 = `${a.id}:${b.id}`
  const k2 = `${b.id}:${a.id}`
  const m = world.manifolds.get(k1) || world.manifolds.get(k2)
  return Boolean(m && !m.dead && m.contacts.length)
}
const touchesFixed = (world, b) => b.forces.some(f => f.contacts && f.contacts.length && f.other(b).fixed)

// ---------------------------------------------------------------- hold
function buildHold (params) {
  const { world, ground } = base(params)
  const cols = [-1.2, 1.2]
  const motes = []
  for (const x of cols) {
    for (let i = 0; i < 7; i++) motes.push({ body: make(world, 'mote', x, 0.35 + i * 0.7), x })
  }
  const plank = make(world, 'plank', 0, 4.9 + 0.175)
  const cat = make(world, 'cat', -0.85, 5.25 + 0.4)
  rock(world, 6.2, 1.5, 3, 3)
  const core = make(world, 'core', 6.2, 3.75)
  return {
    world,
    ground,
    view: { x: 1.6, y: 5.0, w: 15, h: 11.5 },
    refs: { motes, plank, cat, core },
    ledger: 0
  }
}

function judgeHold (scene, held, dt) {
  const { world, refs } = scene
  const { motes, plank, cat, core } = refs
  const drift = Math.max(...motes.map(m => Math.abs(m.body.pos[0] - m.x)))
  const tilt = Math.abs(plank.pos[2])
  const broken = drift > 0.7 || plank.pos[1] < 3.6 || tilt > 0.6
  const catOn = cat.pos[1] > plank.pos[1] && Math.abs(cat.pos[0] - plank.pos[0]) < 2.4
  const coreOn = touching(world, core, plank) && held !== core
  const sink = Math.max(0, 5.25 - (plank.pos[1] + 0.175))
  const ok = !broken && coreOn && catOn
  scene.ledger = ok ? scene.ledger + dt : 0
  return {
    progress: Math.min(1, scene.ledger / 3),
    done: scene.ledger >= 3,
    failed: broken || cat.pos[1] < 2,
    failNote: broken ? 'the feather tower gave way. lower the core gently, or give the solver more iterations' : 'the cat fell off the perch',
    readout: [
      ['core on perch', coreOn ? 'yes' : 'not yet'],
      ['mote drift', `${(drift * 100).toFixed(1)} cm`],
      ['perch sunk', `${(sink * 1000).toFixed(1)} mm`]
    ],
    hint: coreOn ? 'hold it there. the motes are holding a thousand times their weight' : 'drag the obsidian core up and lower it gently onto the plank beside the cat'
  }
}

// ---------------------------------------------------------------- hang
const LINKS = 12
const PITCH = 0.55
function buildHang (params) {
  const { world, ground } = base(params)
  const anchor = rock(world, -1.6, 13.3, 0.6, 0.6)
  const links = []
  let prev = anchor
  let prevR = [0, -0.3]
  for (let i = 0; i < LINKS; i++) {
    const y = 13.3 - 0.3 - 0.275 - i * PITCH
    const l = make(world, 'link', -1.6, y)
    new Joint(world, prev, l, prevR, [0, 0.275], { stiffness: [Infinity, Infinity, 0] })
    links.push(l)
    prev = l
    prevR = [0, -0.275]
  }
  rock(world, 5, 1.5, 3, 3)
  const core = make(world, 'core', 5, 3.75)
  const cat = make(world, 'cat', 5, 4.5 + 0.4)
  return {
    world,
    ground,
    view: { x: 1.4, y: 7, w: 15, h: 14.5 },
    refs: { anchor, links, core, cat, hook: null },
    ledger: 0
  }
}

export function ropeStretch (scene) {
  let gap = 0
  for (const b of scene.refs.links) {
    for (const f of b.forces) {
      if (f instanceof Joint && f.A === b) {
        const p = f.anchors()
        gap += Math.hypot(p.ax - p.bx, p.ay - p.by)
      }
    }
  }
  const hook = scene.refs.hook
  if (hook && !hook.dead) {
    const p = hook.anchors()
    gap += Math.hypot(p.ax - p.bx, p.ay - p.by)
  }
  const first = scene.refs.links[0].forces.find(f => f instanceof Joint && f.B === scene.refs.links[0])
  if (first) {
    const p = first.anchors()
    gap += Math.hypot(p.ax - p.bx, p.ay - p.by)
  }
  return gap / (LINKS * PITCH)
}

export function hookTarget (scene) {
  const last = scene.refs.links[LINKS - 1]
  const c = Math.cos(last.pos[2])
  const s = Math.sin(last.pos[2])
  return { x: last.pos[0] + 0.275 * s, y: last.pos[1] - 0.275 * c, link: last }
}

export function tryHook (scene, radius = 1.1) {
  const { core } = scene.refs
  if (scene.refs.hook && !scene.refs.hook.dead) return false
  const t = hookTarget(scene)
  const c = Math.cos(core.pos[2])
  const s = Math.sin(core.pos[2])
  const tx = core.pos[0] - 0.75 * s
  const ty = core.pos[1] + 0.75 * c
  if (Math.hypot(tx - t.x, ty - t.y) > radius) return false
  // anchor the core where the link's end already is, so the pin starts closed
  const dx = t.x - core.pos[0]
  const dy = t.y - core.pos[1]
  const rB = [dx * c + dy * s, -dx * s + dy * c]
  scene.refs.hook = new Joint(scene.world, t.link, core, [0, -0.275], rB, { stiffness: [Infinity, Infinity, 0] })
  return true
}

export function hookReady (scene, radius = 1.1) {
  if (scene.refs.hook && !scene.refs.hook.dead) return false
  const { core } = scene.refs
  const t = hookTarget(scene)
  const c = Math.cos(core.pos[2])
  const s = Math.sin(core.pos[2])
  return Math.hypot(core.pos[0] - 0.75 * s - t.x, core.pos[1] + 0.75 * c - t.y) <= radius
}

function judgeHang (scene, held, dt) {
  const { world, refs } = scene
  const hooked = Boolean(refs.hook && !refs.hook.dead)
  const stretch = ropeStretch(scene)
  const free = hooked && !touchesFixed(world, refs.core) && held !== refs.core
  const ok = free && stretch < 0.02
  scene.ledger = ok ? scene.ledger + dt : 0
  const load = hooked ? refs.hook.load() : 0
  return {
    progress: Math.min(1, scene.ledger / 3),
    done: scene.ledger >= 3,
    failed: false,
    readout: [
      ['hooked', hooked ? 'yes' : 'not yet'],
      ['rope stretch', `${(stretch * 100).toFixed(2)} %`],
      ['hook tension', `${Math.round(load)} N`]
    ],
    hint: !hooked
      ? 'drag the core up under the rope and let go when the hook glows'
      : free ? (stretch < 0.02 ? 'twelve motes of rope, two thousand times lighter, not stretching' : 'the rope is stretching: the multipliers are still catching up') : 'lift the core clear of the ledge so the rope takes it'
  }
}

// ---------------------------------------------------------------- snap
const DECKS = 6
function buildSnap (params, strength) {
  const { world, ground } = base(params)
  const left = rock(world, -6, 3, 6, 6)
  const right = rock(world, 6, 3, 6, 6)
  const decks = []
  const joints = []
  let prev = left
  let prevR = [3, 2.875]
  for (let i = 0; i < DECKS; i++) {
    const d = make(world, 'deck', -2.5 + i, 5.875)
    joints.push(new Joint(world, prev, d, prevR, [-0.5, 0], { stiffness: [Infinity, Infinity, 0] }))
    decks.push(d)
    prev = d
    prevR = [0.5, 0]
  }
  joints.push(new Joint(world, prev, right, prevR, [-3, 2.875], { stiffness: [Infinity, Infinity, 0] }))
  const cat = make(world, 'cat', 0, 6 + 0.4 + 0.02)
  // let the bridge sag under the cat before it can break
  for (let i = 0; i < 150; i++) world.step()
  world.time = 0
  for (const j of joints) {
    for (let i = 0; i < 2; i++) {
      j.fracture[i] = strength
      j.fmin[i] = -strength
      j.fmax[i] = strength
    }
    j.strength = strength
  }
  const core = make(world, 'core', 6.2, 6.75)
  return {
    world,
    ground,
    view: { x: 0, y: 5, w: 16, h: 12 },
    refs: { decks, joints, cat, core, left, right },
    ledger: 0,
    calm: 0,
    peakCat: 0,
    peakCore: 0,
    coreAt: null,
    snapped: false,
    strength
  }
}

export function setStrength (scene, strength) {
  scene.strength = strength
  for (const j of scene.refs.joints) {
    if (j.dead) continue
    for (let i = 0; i < 2; i++) {
      j.fracture[i] = strength
      j.fmin[i] = -strength
      j.fmax[i] = strength
    }
    j.strength = strength
  }
}

function judgeSnap (scene, held, dt, events) {
  const { world, refs } = scene
  const live = refs.joints.filter(j => !j.dead)
  const peak = live.reduce((m, j) => Math.max(m, j.load()), 0)
  const coreOnDeck = refs.decks.some(d => touching(world, refs.core, d))
  const snapNow = events.some(e => e.type === 'snap')
  const snapLoad = events.reduce((m, e) => (e.type === 'snap' ? Math.max(m, e.load) : m), 0)
  if (coreOnDeck && scene.coreAt == null) scene.coreAt = world.time
  if (scene.coreAt == null) {
    scene.peakCat = Math.max(scene.peakCat, peak)
    const catOn = refs.decks.some(d => touching(world, refs.cat, d))
    scene.calm = catOn && !snapNow ? scene.calm + dt : 0
  } else {
    scene.peakCore = Math.max(scene.peakCore, peak, snapLoad)
  }
  let done = false
  let failed = false
  let failNote = ''
  if (snapNow && !scene.snapped) {
    scene.snapped = true
    if (scene.coreAt != null && scene.calm >= 1.5) done = true
    else {
      failed = true
      failNote = scene.coreAt == null ? 'it snapped under the cat. the cat load is the floor: set the strength above it' : 'it snapped before the cat had settled'
    }
  }
  if (!scene.snapped && scene.coreAt != null && world.time - scene.coreAt > 2.5 && coreOnDeck) {
    failed = true
    failNote = 'too strong: the bridge holds the core. read the core load and set the strength under it'
  }
  return {
    progress: scene.snapped && done ? 1 : Math.min(0.5, scene.calm / 3),
    done,
    failed,
    failNote,
    readout: [
      ['strength', `${Math.round(scene.strength)} N`],
      ['joint load now', `${Math.round(peak)} N`],
      ['peak under cat', `${Math.round(scene.peakCat)} N`],
      ['peak under core', scene.coreAt == null ? '--' : `${Math.round(scene.peakCore)} N`]
    ],
    hint: scene.calm < 1.5 ? 'let the cat settle on the bridge and watch the joint loads' : 'set a strength that holds the cat but not the core, then drop the core on the bridge'
  }
}

// ---------------------------------------------------------------- studio
function buildStudio (params) {
  const { world, ground } = base(params)
  rock(world, -10.5, 8, 3, 16)
  rock(world, 10.5, 8, 3, 16)
  rock(world, -6, 1.25, 3, 2.5)
  rock(world, 6, 2.25, 3, 4.5)
  for (let i = 0; i < 5; i++) {
    make(world, 'mote', -2.2, 0.35 + i * 0.7)
    make(world, 'mote', 0.2, 0.35 + i * 0.7)
  }
  const plank = make(world, 'plank', -1, 3.5 + 0.175)
  const cat = make(world, 'cat', -1.6, 3.85 + 0.4)
  make(world, 'core', 6, 5.25)
  return { world, ground, view: { x: 0, y: 6, w: 16, h: 13 }, refs: { plank, cat }, ledger: 0 }
}

function judgeStudio (scene) {
  const n = scene.world.bodies.filter(b => !b.fixed).length
  const top = Math.max(...scene.world.bodies.filter(b => !b.fixed).map(b => b.pos[1]))
  return {
    progress: 0,
    done: false,
    failed: false,
    readout: [
      ['bodies', `${n}`],
      ['tallest', `${top.toFixed(1)} m`],
      ['colours', `${scene.world.colors}`]
    ],
    hint: 'tap empty space to drop the selected piece, pin two pieces together, drag anything'
  }
}

export const TRIALS = [
  {
    id: 'hold',
    winTitle: 'It holds.',
    numeral: 'I',
    title: 'hold',
    lesson: 'contacts carry a multiplier',
    task: 'set the 1000 kg core on a tower of half-kilo motes, and keep the cat aboard for three seconds',
    build: buildHold,
    judge: judgeHold,
    win: 'held. each contact kept its own lambda and ramped its own stiffness until the motes pushed back with exactly the core\'s weight.'
  },
  {
    id: 'hang',
    winTitle: 'It hangs.',
    numeral: 'II',
    title: 'hang',
    lesson: 'hard joints never stretch',
    task: 'hook the core to the end of a rope of twelve motes and let it swing free, under 2% stretch, for three seconds',
    build: buildHang,
    judge: judgeHang,
    win: 'hung. every pin is a hard row: infinite stiffness, finite penalty, and a multiplier that grows until the gap closes.'
  },
  {
    id: 'snap',
    winTitle: 'It snapped on cue.',
    numeral: 'III',
    title: 'snap',
    lesson: 'lambda is the force',
    task: 'choose a joint strength that holds the cat but breaks under the core, then drop the core',
    build: buildSnap,
    judge: judgeSnap,
    win: 'snapped exactly when it should. lambda is a real force in newtons, so breaking is one comparison.'
  },
  {
    id: 'studio',
    winTitle: '',
    numeral: '∞',
    title: 'studio',
    lesson: 'build your own perch',
    task: 'drop motes, planks and cores, pin them together, and test the solver against your own mass ratios',
    build: buildStudio,
    judge: judgeStudio,
    win: ''
  }
]
