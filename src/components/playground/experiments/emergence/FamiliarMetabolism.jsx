import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import ExperimentNav from '../../ExperimentNav'
import './FamiliarMetabolism.css'

const STORAGE_KEY = 'clawed:familiar-metabolism:v2'
const LEGACY_STORAGE_KEY = 'clawed:interface-familiar:v1'
const VIEWBOX = { width: 1120, height: 760 }
const PORTRAIT_VIEWBOX = { width: 720, height: 1100 }
const MAX_FRACTURES = 4
const DRAG_THRESHOLD = 6
const MAX_SEEDS = 3
const MAX_FOSSILS = 5
const IMPULSE_COST = 18
const FEED_MIN = 26
const FEED_RATE = 16
const REGEN_RATE = 1.15
const DREAM_MS = 9000
const DREAM_TICK = 2300
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const romanFor = (generation) => ROMAN[Math.max(0, generation - 1)] || String(generation)

const NODES = [
  { id: 'palm', label: 'receiving palm', short: 'palm', mark: '01', x: 92, y: 404, width: 236, height: 176, color: '#e85d3f', unlockedAt: 0, form: 0, note: 'where outside pressure becomes an inner event' },
  { id: 'hearth', label: 'temper hearth', short: 'hearth', mark: '02', x: 344, y: 326, width: 230, height: 184, color: '#d99a37', unlockedAt: 0, form: 1, note: 'gives a bare signal consequence and temperature' },
  { id: 'archive', label: 'fold archive', short: 'archive', mark: '03', x: 612, y: 466, width: 226, height: 180, color: '#526da8', unlockedAt: 0, form: 2, note: 'lets an event remain after its cause has passed' },
  { id: 'bough', label: 'decision bough', short: 'bough', mark: '04', x: 610, y: 198, width: 242, height: 184, color: '#6d8f55', unlockedAt: 1, form: 3, note: 'one nerve enters; authored alternatives leave' },
  { id: 'bell', label: 'weather bell', short: 'bell', mark: '05', x: 872, y: 90, width: 206, height: 176, color: '#ad6d9d', unlockedAt: 1, form: 4, note: 'turns a branch into an outward, legible condition' },
  { id: 'mask', label: 'returning mask', short: 'mask', mark: '06', x: 852, y: 382, width: 214, height: 186, color: '#4e8d89', unlockedAt: 2, form: 5, note: 'reflects an authored response back into its maker' }
]

const MODULES = {
  spark: { id: 'spark', label: 'contact spark', mark: '✦', color: '#ef6248', unlockedAt: 0, verb: 'begins', note: 'turns touch into a live impulse', tone: 174.61 },
  ember: { id: 'ember', label: 'temper ember', mark: '●', color: '#e3a13b', unlockedAt: 0, verb: 'warms', note: 'adds motive heat to a passing impulse', tone: 220 },
  echo: { id: 'echo', label: 'afterimage coil', mark: '≈', color: '#627dba', unlockedAt: 0, verb: 'remembers', note: 'stores one crossing as usable memory', tone: 261.63 },
  fork: { id: 'fork', label: 'choice fork', mark: 'Y', color: '#7e9e61', unlockedAt: 1, verb: 'branches', note: 'permits two outgoing nerves instead of one', tone: 293.66 },
  lens: { id: 'lens', label: 'weather lens', mark: '◉', color: '#bd79ae', unlockedAt: 1, verb: 'reveals', note: 'makes one branch visible beyond the body', tone: 349.23 },
  mirror: { id: 'mirror', label: 'return mirror', mark: '◇', color: '#58a19b', unlockedAt: 2, verb: 'returns', note: 'turns an ending into fresh input', tone: 392 },
  sap: { id: 'sap', label: 'sap gland', mark: '❧', color: '#8fae5c', unlockedAt: 1, verb: 'digests', note: 'while seated anywhere, vitality recovers almost threefold', tone: 146.83 },
  still: { id: 'still', label: 'vitality still', mark: '⬮', color: '#4e8d89', unlockedAt: 2, verb: 'stores', note: 'deepens the reserve vessel by forty', tone: 130.81 }
}

const WILD_SEEDS = {
  'ember-wild': { id: 'ember-wild', base: 'ember', mark: '✦', label: 'feral ember', color: '#ff7b45', verb: 'burns memory', note: 'warms passages and thickens them as it burns', tone: 233.08, twist: 'memoryBurn' },
  'echo-twin': { id: 'echo-twin', base: 'echo', mark: '≈', label: 'twin echo', color: '#7ea6e8', verb: 'remembers doubly', note: 'each crossing sinks twice as deep into recall', tone: 277.18, twist: 'doubleMemory' },
  'fork-wild': { id: 'fork-wild', base: 'fork', mark: 'Y', label: 'wild fork', color: '#9ec47f', verb: 'branches thrice', note: 'permits three outgoing nerves from one body', tone: 311.13, twist: 'thirdBranch' },
  'mirror-hungry': { id: 'mirror-hungry', base: 'mirror', mark: '◇', label: 'hungry mirror', color: '#63bdb4', verb: 'feeds on endings', note: 'returns vitality whenever a performed route passes through it', tone: 415.3, twist: 'vitalityReturn' },
  'lens-clear': { id: 'lens-clear', base: 'lens', mark: '◉', label: 'clear lens', color: '#d793c9', verb: 'steadies attention', note: 'autonomous attention steadies the whole metabolism', tone: 392, twist: 'quickAttention' },
  'sap-deep': { id: 'sap-deep', base: 'sap', mark: '❧', label: 'deep sap', color: '#a7cf72', verb: 'digests fiercely', note: 'recovery multiplies again upon the gland', tone: 164.81, twist: 'doubleDigest' }
}

const VOWS = {
  shelter: { id: 'shelter', label: 'keep a warm perimeter', mark: '⌂', color: '#e3a13b', note: 'autonomous impulses favor the shortest remembered circuit' },
  wander: { id: 'wander', label: 'seek unfamiliar weather', mark: '↗', color: '#7e9e61', note: 'autonomous impulses alternate between every living branch' },
  witness: { id: 'witness', label: 'remember before answering', mark: '§', color: '#627dba', note: 'autonomous impulses linger where crossings carry the most memory' }
}

const STAGES = [
  {
    label: 'awakening I / sensation',
    title: 'Make one touch survive its cause.',
    instruction: 'Seat ember in the hearth, echo in the archive, then draw a nerve from hearth to archive.',
    installs: { palm: 'spark', hearth: 'ember', archive: 'echo' },
    edges: [['palm', 'hearth'], ['hearth', 'archive']],
    paths: [['palm', 'hearth', 'archive']],
    success: 'the first sensation remained after the hand withdrew'
  },
  {
    label: 'awakening II / choice',
    title: 'Teach one event to become two futures.',
    instruction: 'Seat the fork in the new bough and the lens in the bell. Reroute the body so the bough feeds archive and bell.',
    installs: { palm: 'spark', hearth: 'ember', archive: 'echo', bough: 'fork', bell: 'lens' },
    edges: [['palm', 'hearth'], ['hearth', 'bough'], ['bough', 'archive'], ['bough', 'bell']],
    paths: [['palm', 'hearth', 'bough', 'archive'], ['bough', 'bell']],
    success: 'one event divided without becoming indecision'
  },
  {
    label: 'awakening III / self-authorship',
    title: 'Give the familiar a way to answer itself.',
    instruction: 'Seat the mirror in the mask. Keep bell as one branch, route the other through mask → archive → palm, then choose a lasting temperament.',
    installs: { palm: 'spark', hearth: 'ember', archive: 'echo', bough: 'fork', bell: 'lens', mask: 'mirror' },
    edges: [['palm', 'hearth'], ['hearth', 'bough'], ['bough', 'bell'], ['bough', 'mask'], ['mask', 'archive'], ['archive', 'palm']],
    paths: [['palm', 'hearth', 'bough', 'bell'], ['bough', 'mask', 'archive', 'palm']],
    vow: true,
    success: 'the interface closed a circuit around its own becoming'
  }
]

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const nodeById = (id) => NODES.find(node => node.id === id)
const edgeIdFor = (from, to) => `${from}=>${to}`
const moduleById = (id) => MODULES[id] || WILD_SEEDS[id] || null
const baseIdOf = (moduleId) => WILD_SEEDS[moduleId]?.base || moduleId
const satisfies = (installedId, moduleId) => Boolean(installedId) && (installedId === moduleId || baseIdOf(installedId) === moduleId)
const outgoingLimitFor = (installedId) => baseIdOf(installedId) === 'fork' ? (WILD_SEEDS[installedId]?.twist === 'thirdBranch' ? 3 : 2) : 1
const twistOf = (moduleId) => WILD_SEEDS[moduleId]?.twist || null

const freshWorld = () => ({
  version: 2,
  unlocked: false,
  generation: 0,
  nodes: Object.fromEntries(NODES.map(node => [node.id, { x: node.x, y: node.y, scars: 0, awakenings: 0 }])),
  installed: { palm: 'spark' },
  edges: [{ id: edgeIdFor('palm', 'hearth'), from: 'palm', to: 'hearth', memory: 0, crossings: 0, scars: 0 }],
  memories: [],
  stage: 0,
  status: 'composing',
  fractures: 0,
  vow: null,
  riteCycle: null,
  seeds: [],
  seedOffer: null,
  vitalitySaved: 78,
  impulses: [],
  fossils: [],
  history: [],
  log: [{ id: 'sealed', stage: 0, text: 'contact exists; consequence, recall, and appetite remain loose organs' }],
  lastSaved: null
})

const snapshotWorld = (world) => ({
  nodes: Object.fromEntries(Object.entries(world.nodes).map(([id, node]) => [id, { ...node }])),
  installed: { ...world.installed },
  edges: world.edges.map(edge => ({ ...edge })),
  memories: world.memories.map(edge => ({ ...edge })),
  stage: world.stage,
  status: world.status,
  fractures: world.fractures,
  vow: world.vow,
  generation: world.generation,
  riteCycle: world.riteCycle ? [...world.riteCycle] : null,
  seeds: [...world.seeds],
  seedOffer: world.seedOffer,
  vitalitySaved: world.vitalitySaved,
  impulses: world.impulses.map(impulse => ({ ...impulse, paths: impulse.paths.map(path => [...path]) })),
  fossils: world.fossils.map(fossil => ({ ...fossil, nodes: Object.fromEntries(Object.entries(fossil.nodes).map(([id, rect]) => [id, { ...rect }])) })),
  log: world.log.map(entry => ({ ...entry }))
})

const sanitizeWorld = (saved) => {
  const fresh = freshWorld()
  const installed = Object.fromEntries(
    Object.entries(saved.installed || {}).filter(([nodeId, moduleId]) => nodeById(nodeId) && moduleById(moduleId))
  )
  const edges = Array.isArray(saved.edges)
    ? saved.edges.filter(edge => nodeById(edge.from) && nodeById(edge.to) && edge.from !== edge.to).slice(0, 12)
    : fresh.edges
  return {
    ...fresh,
    ...saved,
    nodes: Object.fromEntries(NODES.map(node => [node.id, {
      ...fresh.nodes[node.id],
      ...(saved.nodes?.[node.id] || {})
    }])),
    installed,
    edges,
    memories: Array.isArray(saved.memories) ? saved.memories.slice(-12) : [],
    impulses: Array.isArray(saved.impulses) ? saved.impulses.slice(-6) : [],
    fossils: Array.isArray(saved.fossils) ? saved.fossils.slice(-MAX_FOSSILS) : [],
    seeds: Array.isArray(saved.seeds) ? saved.seeds.filter(id => WILD_SEEDS[id]).slice(0, MAX_SEEDS) : [],
    seedOffer: WILD_SEEDS[saved.seedOffer] ? saved.seedOffer : null,
    riteCycle: Array.isArray(saved.riteCycle) && saved.riteCycle.every(id => nodeById(id)) ? saved.riteCycle : null,
    generation: Number.isFinite(saved.generation) ? clamp(Math.round(saved.generation), 0, 99) : 0,
    vitalitySaved: Number.isFinite(saved.vitalitySaved) ? clamp(saved.vitalitySaved, 4, 200) : fresh.vitalitySaved,
    history: Array.isArray(saved.history) ? saved.history.slice(-10) : [],
    log: Array.isArray(saved.log) ? saved.log.slice(-8) : fresh.log
  }
}

const loadWorld = () => {
  if (typeof window === 'undefined') return freshWorld()
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY))
    if (!saved || saved.version !== 2) {
      const legacy = JSON.parse(window.localStorage.getItem(LEGACY_STORAGE_KEY))
      if (!legacy?.version) return freshWorld()
      const migrated = sanitizeWorld({ ...legacy, version: 2 })
      return {
        ...migrated,
        generation: 0,
        seeds: [],
        seedOffer: null,
        riteCycle: null,
        fossils: [],
        log: [
          { id: 'migration', stage: migrated.stage, text: 'an earlier familiar woke inside a deeper skin // appetite and sediment are new to it' },
          ...migrated.log
        ].slice(-8)
      }
    }
    return sanitizeWorld(saved)
  } catch {
    return freshWorld()
  }
}

const formatAge = (timestamp) => {
  if (!timestamp) return 'unremembered'
  const seconds = Math.max(1, Math.round((Date.now() - timestamp) / 1000))
  if (seconds < 60) return `${seconds}s held`
  const minutes = Math.round(seconds / 60)
  return minutes < 60 ? `${minutes}m held` : `${Math.round(minutes / 60)}h held`
}

const findPalmCycle = (world, minNodes) => {
  const adjacency = {}
  world.edges.forEach(edge => {
    ;(adjacency[edge.from] ||= new Set()).add(edge.to)
    ;(adjacency[edge.to] ||= new Set()).add(edge.from)
  })
  const path = ['palm']
  const walk = (node) => {
    if (path.length > 8) return null
    for (const next of adjacency[node] || []) {
      if (next === 'palm') {
        if (path.length >= minNodes) return [...path]
        continue
      }
      if (path.includes(next)) continue
      path.push(next)
      const found = walk(next)
      if (found) return found
      path.pop()
    }
    return null
  }
  return walk('palm')
}

const riteMinRegions = (generation) => clamp(3 + Math.max(1, generation), 4, 6)

const maxVitalityFor = (world) => {
  const stillInstalled = Object.keys(world.installed || {}).find(nodeId => baseIdOf(world.installed[nodeId]) === 'still')
  const stillDeep = twistOf(world.installed?.[stillInstalled]) === 'doubleDigest' ? 60 : 45
  return 90 + (stillInstalled ? stillDeep : 0) + (world.generation || 0) * 6
}

const captureFossilNodes = (world) => Object.fromEntries(
  Object.entries(world.nodes).map(([id, node]) => {
    const definition = nodeById(id)
    return [id, { x: node.x, y: node.y, width: definition.width, height: definition.height }]
  })
)

const riteStageFor = (world, cycle) => ({
  isRite: true,
  label: `generational rite ${romanFor(Math.max(1, world.generation))} / circulation`,
  title: 'Author a circuit the body can live inside.',
  instruction: cycle
    ? `A living circuit of ${cycle.length} regions waits beneath the perform button. Send the impulse and the body will molt a layer of itself.`
    : `Grow a closed route that leaves the palm and returns without repeating a room, through at least ${riteMinRegions(world.generation)} awake regions.`,
  installs: {},
  edges: [],
  paths: cycle ? [[...cycle]] : [[]],
  vow: false,
  success: 'another silhouette settled into the sediment // the familiar continues one generation deeper'
})

const validateWorld = (world) => {
  if (world.stage < STAGES.length) {
    const stage = STAGES[world.stage]
    const missingInstall = Object.entries(stage.installs).find(([nodeId, moduleId]) => !satisfies(world.installed[nodeId], moduleId))
    const missingEdge = stage.edges.find(([from, to]) => !world.edges.some(edge => edge.from === from && edge.to === to))
    const ready = !missingInstall && !missingEdge && (!stage.vow || Boolean(world.vow))
    return { stage, missingInstall, missingEdge, missingVow: Boolean(stage.vow && !world.vow), ready, cycle: null }
  }
  const minNodes = riteMinRegions(world.generation)
  const cycle = findPalmCycle(world, minNodes)
  return {
    stage: riteStageFor(world, cycle),
    missingInstall: null,
    missingEdge: null,
    missingVow: false,
    ready: Boolean(cycle),
    cycle
  }
}

const inspectWorld = (world, validation) => {
  if (validation.stage.isRite && !validation.ready) {
    return {
      kind: 'rite',
      title: `no closed circuit through ${validation.stage && riteMinRegions(world.generation)} awake regions`,
      detail: 'The body cannot yet circulate. Wire regions until a route can leave the palm and arrive back without retracing a single room.',
      action: 'begin wiring from the palm'
    }
  }
  if (validation.missingInstall) {
    const [nodeId, moduleId] = validation.missingInstall
    const module = MODULES[moduleId]
    const node = nodeById(nodeId)
    const currentNode = Object.entries(world.installed).find(([, installedId]) => satisfies(installedId, moduleId))?.[0]
    return {
      kind: 'install',
      nodeId,
      moduleId,
      title: `${node.short} needs ${module.label}`,
      detail: currentNode
        ? `Lift ${module.label} from ${nodeById(currentNode).short} and reseat it here; organs remain singular.`
        : `Drag ${module.label} from the loose-organ ribbon into ${node.label}, or tap organ then body.`,
      action: `${currentNode ? 'move' : 'seat'} ${module.label}`
    }
  }
  if (validation.missingEdge) {
    const [from, to] = validation.missingEdge
    const outgoing = world.edges.filter(edge => edge.from === from)
    const limit = outgoingLimitFor(world.installed[from])
    return {
      kind: 'edge',
      from,
      to,
      title: `${nodeById(from).short} cannot reach ${nodeById(to).short}`,
      detail: outgoing.length >= limit
        ? `${nodeById(from).short} has no free nerve. Its oldest live route must molt before this connection can form.`
        : `Drag the open port on ${nodeById(from).short} to ${nodeById(to).short}, or tap both ports in order.`,
      action: `${outgoing.length >= limit ? 'reroute' : 'grow'} ${nodeById(from).short} → ${nodeById(to).short}`
    }
  }
  if (validation.missingVow) {
    return {
      kind: 'vow',
      title: 'a self-answer needs a temperament',
      detail: 'Choose what autonomous attention will favor after the hand leaves. This persists with the familiar.',
      action: 'choose shelter as first temperament'
    }
  }
  return {
    kind: 'ready',
    title: validation.stage.isRite ? 'the body can circulate' : 'the anatomy can carry this awakening',
    detail: 'Send an impulse. Every used nerve thickens into memory, and the interface grows its next body.',
    action: 'impulse accepted'
  }
}

const shapeFor = (node, width, height) => {
  const notch = 16 + node.form * 2
  if (node.form % 3 === 0) {
    return `M 22 4 H ${width - 38} Q ${width - 8} 4 ${width - 4} 34 L ${width - 12} ${height - 28} Q ${width - 18} ${height - 4} ${width - 46} ${height - 4} H 30 Q 4 ${height - 8} 7 ${height - 34} L 3 42 Q 4 12 22 4 Z`
  }
  if (node.form % 3 === 1) {
    return `M ${notch} 6 L ${width - 28} 2 Q ${width - 4} 6 ${width - 6} 30 L ${width - 2} ${height - 44} Q ${width - 6} ${height - 12} ${width - 34} ${height - 5} L 38 ${height - 2} Q 9 ${height - 8} 6 ${height - 32} L 2 38 Q 4 14 ${notch} 6 Z`
  }
  return `M 28 3 H ${width - 44} L ${width - 5} 28 L ${width - 10} ${height - 38} Q ${width - 12} ${height - 8} ${width - 42} ${height - 4} H 24 L 4 ${height - 31} L 8 34 Q 8 9 28 3 Z`
}

const curveBetween = (from, to, bend = 0) => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy) || 1
  const cx = (from.x + to.x) / 2 - dy / distance * bend
  const cy = (from.y + to.y) / 2 + dx / distance * bend
  return `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`
}

const FamiliarNodeInterior = ({ node, module, width, height, active }) => {
  const lines = 3 + node.form % 3
  return (
    <g className={`ifm-node-interior ${active ? 'is-active' : ''}`} aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <path
          key={index}
          d={`M ${28 + index * 6} ${82 + index * 14} C ${width * 0.34} ${60 + index * 24}, ${width * 0.62} ${112 - index * 7}, ${width - 30 - index * 4} ${78 + index * 17}`}
        />
      ))}
      <circle cx={width * 0.34} cy={height - 43} r="8" />
      <circle cx={width * 0.68} cy={height - 46} r="5" />
      {module && (
        <g className="ifm-installed-glyph" transform={`translate(${width / 2} ${height / 2 + 9})`} style={{ '--module-color': module.color }}>
          <circle r="34" />
          <circle r="25" />
          <text y="8">{module.mark}</text>
        </g>
      )}
    </g>
  )
}

const FamiliarMetabolism = ({ experiment }) => {
  const [world, setWorld] = useState(loadWorld)
  const [selectedNodeId, setSelectedNodeId] = useState('palm')
  const [selectedEdgeId, setSelectedEdgeId] = useState(null)
  const [armedModuleId, setArmedModuleId] = useState(null)
  const [armedFromId, setArmedFromId] = useState(null)
  const [moduleDrag, setModuleDrag] = useState(null)
  const [nodeDrag, setNodeDrag] = useState(null)
  const [wireDrag, setWireDrag] = useState(null)
  const [pulse, setPulse] = useState(null)
  const [mutation, setMutation] = useState(null)
  const [vitality, setVitality] = useState(() => clamp(loadWorld().vitalitySaved ?? 78, 4, 200))
  const [feeding, setFeeding] = useState(false)
  const [dreaming, setDreaming] = useState(false)
  const [impact, setImpact] = useState(null)
  const [message, setMessage] = useState(() => world.unlocked
    ? `awakening ${world.stage + 1} resumed // ${world.memories.length} shed nerve${world.memories.length === 1 ? '' : 's'} remain visible`
    : 'a contact spark waits inside an unfinished body')
  const [savedAt, setSavedAt] = useState(() => world.lastSaved)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [portrait, setPortrait] = useState(false)
  const [soundOn, setSoundOn] = useState(false)

  const surfaceRef = useRef(null)
  const svgRef = useRef(null)
  const worldRef = useRef(world)
  const vitalityRef = useRef(vitality)
  const moduleDragRef = useRef(null)
  const nodeDragRef = useRef(null)
  const wireDragRef = useRef(null)
  const pulseTimerRef = useRef(null)
  const mutationTimerRef = useRef(null)
  const saveTimerRef = useRef(null)
  const regenTimerRef = useRef(null)
  const feedTimerRef = useRef(null)
  const feedSourceRef = useRef(null)
  const blipTimerRef = useRef(0)
  const dreamingRef = useRef(false)
  const dreamTimerRef = useRef(null)
  const consolidateTimerRef = useRef(null)
  const impactTimerRef = useRef(null)
  const audioContextRef = useRef(null)
  const dreamPadRef = useRef(null)
  const suppressModuleClickRef = useRef(false)
  const suppressWireClickRef = useRef(false)

  useEffect(() => { worldRef.current = world }, [world])
  useEffect(() => { vitalityRef.current = vitality }, [vitality])

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const width = window.matchMedia('(max-width: 720px)')
    const updateMotion = () => setReducedMotion(motion.matches)
    const updateWidth = () => setPortrait(width.matches)
    updateMotion()
    updateWidth()
    motion.addEventListener?.('change', updateMotion)
    width.addEventListener?.('change', updateWidth)
    return () => {
      motion.removeEventListener?.('change', updateMotion)
      width.removeEventListener?.('change', updateWidth)
    }
  }, [])

  useEffect(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      try {
        const timestamp = Date.now()
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...world, lastSaved: timestamp }))
        setSavedAt(timestamp)
      } catch {
        // Local memory deepens the familiar but is not required to enter it.
      }
    }, 180)
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    }
  }, [world])

  useEffect(() => () => {
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current)
    if (mutationTimerRef.current) window.clearTimeout(mutationTimerRef.current)
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    if (regenTimerRef.current) window.clearInterval(regenTimerRef.current)
    if (feedTimerRef.current) window.clearInterval(feedTimerRef.current)
    if (dreamTimerRef.current) window.clearTimeout(dreamTimerRef.current)
    if (consolidateTimerRef.current) window.clearInterval(consolidateTimerRef.current)
    if (impactTimerRef.current) window.clearTimeout(impactTimerRef.current)
    if (dreamPadRef.current) {
      try { dreamPadRef.current.oscs.forEach(osc => osc.stop()) } catch { /* already silent */ }
      dreamPadRef.current = null
    }
    audioContextRef.current?.close?.()
  }, [])

  const maxVitality = useMemo(() => maxVitalityFor(world), [world])

  const nourishRate = useMemo(() => {
    if (!world.fossils.length) return 0
    let matches = 0
    world.fossils.forEach(fossil => {
      const near = NODES.some(node => {
        const current = worldRef.current.nodes[node.id]
        const shed = fossil.nodes[node.id]
        if (!shed || node.unlockedAt > world.stage) return false
        return Math.hypot(current.x - shed.x, current.y - shed.y) < 150
      })
      if (near) matches += 1
    })
    return Math.min(0.6, matches * 0.13)
  }, [world.fossils, world.nodes, world.stage])

  useEffect(() => {
    regenTimerRef.current = window.setInterval(() => {
      let multiplier = 1
      const installedValues = Object.values(worldRef.current.installed)
      const bases = installedValues.map(baseIdOf)
      if (bases.includes('sap')) multiplier *= twistOf(installedValues.find(id => baseIdOf(id) === 'sap')) === 'doubleDigest' ? 5.2 : 2.75
      if (installedValues.some(id => twistOf(id) === 'quickAttention')) multiplier *= 1.25
      if (dreamingRef.current) multiplier *= 1.6
      setVitality(previous => clamp(previous + (REGEN_RATE * multiplier + nourishRate) * 0.5, 0, maxVitalityFor(worldRef.current)))
    }, 500)
    return () => window.clearInterval(regenTimerRef.current)
  }, [nourishRate])

  const commitVitality = useCallback((next) => {
    const value = next ?? vitalityRef.current
    setWorld(previous => ({ ...previous, vitalitySaved: clamp(value, 0, 220) }))
  }, [])

  const flashImpact = useCallback((kind) => {
    if (reducedMotion) return
    if (impactTimerRef.current) window.clearTimeout(impactTimerRef.current)
    setImpact({ kind, id: Date.now() })
    impactTimerRef.current = window.setTimeout(() => {
      impactTimerRef.current = null
      setImpact(null)
    }, kind === 'shake' ? 520 : 900)
  }, [reducedMotion])

  const audioFor = useCallback(() => {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) return null
    const context = audioContextRef.current || new AudioContext()
    audioContextRef.current = context
    context.resume?.()
    return context
  }, [])

  const playTones = useCallback((paths, mood) => {
    if (!soundOn) return
    try {
      const context = audioFor()
      if (!context) return
      const sequence = [...new Set(paths.flat())]
      const start = context.currentTime + 0.02
      sequence.forEach((nodeId, index) => {
        const module = moduleById(worldRef.current.installed[nodeId])
        if (!module) return
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = index % 2 ? 'triangle' : 'sine'
        oscillator.frequency.value = module.tone * (mood === 'ready' ? 1 : mood === 'starved' ? 0.84 : 0.71)
        gain.gain.setValueAtTime(0.0001, start + index * 0.1)
        gain.gain.exponentialRampToValueAtTime(0.055, start + index * 0.1 + 0.025)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + index * 0.1 + 0.34)
        oscillator.connect(gain).connect(context.destination)
        oscillator.start(start + index * 0.1)
        oscillator.stop(start + index * 0.1 + 0.36)
      })
    } catch {
      // Sound is a voluntary shadow of the visual nervous system.
    }
  }, [audioFor, soundOn])

  const playFeedBlip = useCallback(() => {
    if (!soundOn) return
    try {
      const context = audioFor()
      if (!context) return
      const now = context.currentTime
      if (now - blipTimerRef.current < 0.38) return
      blipTimerRef.current = now
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'triangle'
      oscillator.frequency.setValueAtTime(150, now)
      oscillator.frequency.exponentialRampToValueAtTime(96, now + 0.14)
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(0.03, now + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(now)
      oscillator.stop(now + 0.19)
    } catch {
      // Feeding remains legible without sound.
    }
  }, [audioFor, soundOn])

  useEffect(() => {
    if (!soundOn || !dreaming) {
      if (dreamPadRef.current) {
        try {
          dreamPadRef.current.gain.gain.cancelScheduledValues(audioContextRef.current?.currentTime ?? 0)
          dreamPadRef.current.gain.gain.setTargetAtTime(0.0001, audioContextRef.current?.currentTime ?? 0, 0.3)
          const pad = dreamPadRef.current
          window.setTimeout(() => { try { pad.oscs.forEach(osc => osc.stop()) } catch { /* already silent */ } }, 900)
        } catch { /* already silent */ }
        dreamPadRef.current = null
      }
      return undefined
    }
    try {
      const context = audioFor()
      if (!context) return undefined
      const gain = context.createGain()
      gain.gain.setValueAtTime(0.0001, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.02, context.currentTime + 1.6)
      gain.connect(context.destination)
      const oscs = [98, 147.5].map((frequency, index) => {
        const oscillator = context.createOscillator()
        oscillator.type = 'sine'
        oscillator.frequency.value = frequency
        oscillator.detune.value = index ? 7 : -5
        oscillator.connect(gain)
        oscillator.start()
        return oscillator
      })
      dreamPadRef.current = { oscs, gain }
      return () => {
        if (dreamPadRef.current) {
          try { dreamPadRef.current.oscs.forEach(osc => osc.stop()) } catch { /* already silent */ }
          dreamPadRef.current = null
        }
      }
    } catch {
      return undefined
    }
  }, [audioFor, dreaming, soundOn])

  const beginDream = useCallback((reason) => {
    if (dreamingRef.current) return
    dreamingRef.current = true
    setDreaming(true)
    setMessage(reason)
  }, [])

  const endDream = useCallback(() => {
    consolidateTimerRef.current = null
    dreamingRef.current = false
    setDreaming(false)
    commitVitality()
    const current = worldRef.current
    const owned = new Set([...current.seeds, current.seedOffer].filter(Boolean))
    const available = Object.keys(WILD_SEEDS).filter(id => !owned.has(id))
    if ((current.seeds.length < MAX_SEEDS || !current.seedOffer) && available.length) {
      const seedId = available[Math.floor(Math.random() * available.length)]
      setWorld(previous => ({ ...previous, seedOffer: seedId }))
      setMessage(`${WILD_SEEDS[seedId].label} condensed from the dream // accept or dismiss it in the dream tray`)
    } else {
      setMessage('the dream dissolves // nothing new condensed this time')
    }
  }, [commitVitality])

  useEffect(() => {
    if (!dreaming) return undefined
    consolidateTimerRef.current = window.setInterval(() => {
      const current = worldRef.current
      const candidate = [...current.edges]
        .filter(edge => edge.crossings > 0 && edge.memory < 3)
        .sort((left, right) => right.crossings - left.crossings)[0]
      if (!candidate) return
      setWorld(previous => ({
        ...previous,
        edges: previous.edges.map(edge => edge.id === candidate.id
          ? { ...edge, memory: clamp(edge.memory + 1, 0, 3) }
          : edge),
        log: [...previous.log, {
          id: `consolidate-${candidate.id}-${Date.now()}`,
          stage: previous.stage,
          text: `in sleep, ${nodeById(candidate.from).short} → ${nodeById(candidate.to).short} thickened to memory ${candidate.memory + 1}`
        }].slice(-8)
      }))
    }, DREAM_TICK)
    dreamTimerRef.current = window.setTimeout(endDream, reducedMotion ? 1400 : DREAM_MS)
    return () => {
      if (consolidateTimerRef.current) window.clearInterval(consolidateTimerRef.current)
      consolidateTimerRef.current = null
      if (dreamTimerRef.current) window.clearTimeout(dreamTimerRef.current)
    }
  }, [dreaming, endDream, reducedMotion])

  const validation = useMemo(() => validateWorld(world), [world])
  const guidance = useMemo(() => inspectWorld(world, validation), [validation, world])
  const stage = validation.stage
  const selectedNode = nodeById(selectedNodeId) || NODES[0]
  const selectedEdge = world.edges.find(edge => edge.id === selectedEdgeId) || null
  const visibleNodes = useMemo(
    () => NODES.filter(node => node.unlockedAt <= world.stage || world.status !== 'composing'),
    [world.stage, world.status]
  )
  const unlockedModules = useMemo(
    () => Object.values(MODULES).filter(module => module.unlockedAt <= world.stage || world.status !== 'composing'),
    [world.stage, world.status]
  )
  const ownedSeeds = useMemo(() => world.seeds.map(id => WILD_SEEDS[id]).filter(Boolean), [world.seeds])
  const seedOffer = world.seedOffer ? WILD_SEEDS[world.seedOffer] : null
  const editable = world.unlocked && world.status === 'composing' && !pulse && !mutation && !dreaming
  const busy = Boolean(pulse || mutation)
  const vitalityRatio = clamp(vitality / maxVitality, 0, 1)
  const underfed = vitality < FEED_MIN

  const screenRect = useCallback((rect) => {
    if (!portrait) return rect
    return {
      x: 44 + rect.y * 0.58,
      y: 78 + rect.x * 0.82,
      width: rect.height * 0.87,
      height: rect.width * 0.76
    }
  }, [portrait])

  const positions = useMemo(() => Object.fromEntries(
    NODES.map(node => [node.id, screenRect({ ...node, ...(world.nodes[node.id] || {}) })])
  ), [screenRect, world.nodes])

  const centerFor = useCallback((nodeId) => {
    const node = positions[nodeId]
    return node ? { x: node.x + node.width / 2, y: node.y + node.height / 2 } : { x: 0, y: 0 }
  }, [positions])

  const portFor = useCallback((nodeId) => {
    const node = positions[nodeId]
    return node ? { x: node.x + node.width - 8, y: node.y + node.height * 0.56 } : { x: 0, y: 0 }
  }, [positions])

  const edgePath = useCallback((edge, echo = false) => {
    const from = portFor(edge.from)
    const toNode = positions[edge.to]
    if (!toNode) return ''
    const to = { x: toNode.x + 8, y: toNode.y + toNode.height * 0.56 }
    const seed = edge.from.length * 11 + edge.to.length * 7
    return curveBetween(from, to, (echo ? -1 : 1) * (22 + seed % 34))
  }, [portFor, positions])

  const pathForRoute = useCallback((route) => route.map((nodeId, index) => {
    const center = centerFor(nodeId)
    if (index === 0) return `M ${center.x} ${center.y}`
    const previous = centerFor(route[index - 1])
    const bend = (index % 2 ? -1 : 1) * (18 + index * 4)
    const dx = center.x - previous.x
    const dy = center.y - previous.y
    const distance = Math.hypot(dx, dy) || 1
    const cx = (previous.x + center.x) / 2 - dy / distance * bend
    const cy = (previous.y + center.y) / 2 + dx / distance * bend
    return `Q ${cx} ${cy} ${center.x} ${center.y}`
  }).join(' '), [centerFor])

  const bodySpine = useMemo(() => {
    if (!visibleNodes.length) return ''
    return visibleNodes.map((node, index) => {
      const center = centerFor(node.id)
      if (index === 0) return `M ${center.x} ${center.y}`
      const previous = centerFor(visibleNodes[index - 1].id)
      return `Q ${(previous.x + center.x) / 2} ${(previous.y + center.y) / 2 + (index % 2 ? -52 : 52)} ${center.x} ${center.y}`
    }).join(' ')
  }, [centerFor, visibleNodes])

  const autonomousPaths = useMemo(() => {
    if (world.status === 'mastered') return STAGES[STAGES.length - 1].paths
    if (stage.isRite && world.riteCycle) return [world.riteCycle]
    if (stage.isRite && world.edges.some(edge => edge.from === 'palm')) {
      const neighbor = world.edges.find(edge => edge.from === 'palm')?.to
      return neighbor ? [['palm', neighbor]] : []
    }
    return []
  }, [stage.isRite, world.edges, world.riteCycle, world.status])

  const phase = world.status === 'mastered'
    ? 'autonomous'
    : world.status === 'ruined'
      ? 'dissociated'
      : mutation
        ? 'molting'
        : pulse
          ? 'conducting'
          : dreaming
            ? 'dreaming'
            : validation.ready
              ? stage.isRite ? 'circulating' : 'coherent'
              : world.stage >= STAGES.length
                ? 'circulating'
                : world.stage > 0
                  ? 'learning'
                  : world.unlocked
                    ? 'receptive'
                    : 'sealed'

  const svgPointFromClient = useCallback((clientX, clientY) => {
    const svg = svgRef.current
    if (!svg) return null
    const matrix = svg.getScreenCTM()
    if (!matrix) return null
    const point = svg.createSVGPoint()
    point.x = clientX
    point.y = clientY
    return point.matrixTransform(matrix.inverse())
  }, [])

  const worldPointFromClient = useCallback((clientX, clientY) => {
    const point = svgPointFromClient(clientX, clientY)
    if (!point) return null
    if (!portrait) return point
    return {
      x: (point.y - 78) / 0.82,
      y: (point.x - 44) / 0.58
    }
  }, [portrait, svgPointFromClient])

  const nodeAtClient = useCallback((clientX, clientY) => {
    const nodeId = document.elementFromPoint(clientX, clientY)?.closest?.('[data-familiar-node]')?.dataset.familiarNode || null
    const node = nodeById(nodeId)
    return node && (node.unlockedAt <= worldRef.current.stage || worldRef.current.status !== 'composing') ? nodeId : null
  }, [])

  const wake = useCallback(() => {
    setWorld(current => ({
      ...current,
      unlocked: true,
      log: [...current.log, { id: `wake-${Date.now()}`, stage: current.stage, text: 'the hand entered; loose controls became possible anatomy' }].slice(-8)
    }))
    setMessage('drag ember into the hearth and echo into the archive // then grow the missing nerve')
    requestAnimationFrame(() => surfaceRef.current?.focus())
  }, [])

  const installModule = useCallback((moduleId, nodeId) => {
    const module = moduleById(moduleId)
    const node = nodeById(nodeId)
    const current = worldRef.current
    if (!module || !node || node.unlockedAt > current.stage || !editable) return
    setWorld(previous => {
      const installed = { ...previous.installed }
      Object.entries(installed).forEach(([otherNode, installedId]) => {
        if (baseIdOf(installedId) === baseIdOf(moduleId) && otherNode !== nodeId) delete installed[otherNode]
      })
      installed[nodeId] = moduleId
      return { ...previous, installed }
    })
    setArmedModuleId(null)
    setSelectedNodeId(nodeId)
    setMessage(`${module.label} seated in ${node.label} // ${node.short} now ${module.verb}`)
  }, [editable])

  const liftModule = useCallback((nodeId) => {
    if (!editable || !worldRef.current.installed[nodeId]) return
    const module = moduleById(worldRef.current.installed[nodeId])
    setWorld(previous => {
      const installed = { ...previous.installed }
      delete installed[nodeId]
      return { ...previous, installed }
    })
    setMessage(`${module.label} returned to the ribbon // ${nodeById(nodeId).short} is receptive again`)
  }, [editable])

  const beginModuleDrag = useCallback((event, moduleId) => {
    if (!editable) return
    event.preventDefault()
    event.stopPropagation()
    const next = {
      id: moduleId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      targetId: null
    }
    moduleDragRef.current = next
    setModuleDrag(next)
    setArmedModuleId(moduleId)
  }, [editable])

  useEffect(() => {
    if (!moduleDrag?.id) return undefined
    const handleMove = (event) => {
      const current = moduleDragRef.current
      if (!current) return
      const moved = current.moved || Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > DRAG_THRESHOLD
      const next = {
        ...current,
        x: event.clientX,
        y: event.clientY,
        moved,
        targetId: moved ? nodeAtClient(event.clientX, event.clientY) : null
      }
      moduleDragRef.current = next
      setModuleDrag(next)
    }
    const handleUp = (event) => {
      const current = moduleDragRef.current
      if (!current) return
      const targetId = nodeAtClient(event.clientX, event.clientY)
      if (current.moved && targetId) installModule(current.id, targetId)
      else if (current.moved) setMessage('the loose organ found no receiving body // tap organ then anatomy if the screen is crowded')
      else {
        setArmedModuleId(previous => previous === current.id ? null : current.id)
        setMessage(`${moduleById(current.id).label} armed // tap a body to make it ${moduleById(current.id).verb}`)
      }
      suppressModuleClickRef.current = true
      window.setTimeout(() => {
        suppressModuleClickRef.current = false
      }, 0)
      moduleDragRef.current = null
      setModuleDrag(null)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleUp)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleUp)
    }
  }, [installModule, moduleDrag?.id, nodeAtClient])

  const beginNodeDrag = useCallback((event, nodeId) => {
    if (!editable) return
    const point = worldPointFromClient(event.clientX, event.clientY)
    if (!point) return
    event.preventDefault()
    event.stopPropagation()
    const placement = worldRef.current.nodes[nodeId]
    const next = {
      id: nodeId,
      startX: point.x,
      startY: point.y,
      originX: placement.x,
      originY: placement.y,
      moved: false
    }
    nodeDragRef.current = next
    setNodeDrag(next)
    setSelectedNodeId(nodeId)
  }, [editable, worldPointFromClient])

  useEffect(() => {
    if (!nodeDrag?.id) return undefined
    const handleMove = (event) => {
      const current = nodeDragRef.current
      if (!current) return
      const point = worldPointFromClient(event.clientX, event.clientY)
      if (!point) return
      const moved = current.moved || Math.hypot(point.x - current.startX, point.y - current.startY) > 4
      setWorld(previous => ({
        ...previous,
        nodes: {
          ...previous.nodes,
          [current.id]: {
            ...previous.nodes[current.id],
            x: clamp(current.originX + point.x - current.startX, 24, VIEWBOX.width - nodeById(current.id).width - 24),
            y: clamp(current.originY + point.y - current.startY, 28, VIEWBOX.height - nodeById(current.id).height - 28)
          }
        }
      }))
      const next = { ...current, moved }
      nodeDragRef.current = next
      setNodeDrag(next)
    }
    const handleUp = () => {
      const current = nodeDragRef.current
      if (current?.moved) setMessage(`${nodeById(current.id).label} bent the familiar's silhouette // nerves retained their authored destinations`)
      nodeDragRef.current = null
      setNodeDrag(null)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleUp)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleUp)
    }
  }, [nodeDrag?.id, worldPointFromClient])

  const rememberRemovedEdge = useCallback((edge, memories) => {
    if (!edge.memory && !edge.crossings) return memories
    const prior = memories.find(memory => memory.id === edge.id)
    const next = { ...edge, shedAt: Date.now(), memory: Math.max(prior?.memory || 0, edge.memory || 0) }
    return [...memories.filter(memory => memory.id !== edge.id), next].slice(-12)
  }, [])

  const addEdge = useCallback((from, to, force = false) => {
    const current = worldRef.current
    if (!editable || !nodeById(from) || !nodeById(to) || from === to) return false
    if (current.edges.some(edge => edge.from === from && edge.to === to)) {
      setMessage(`${nodeById(from).short} already reaches ${nodeById(to).short}`)
      return true
    }
    const outgoing = current.edges.filter(edge => edge.from === from)
    const limit = outgoingLimitFor(current.installed[from])
    if (outgoing.length >= limit && !force) {
      setSelectedEdgeId(outgoing[0].id)
      setMessage(limit === 1
        ? `${nodeById(from).short} has one mouth // select the old nerve and molt it first`
        : `${nodeById(from).short} holds ${limit} branches // molt one before this nerve can grow`)
      return false
    }
    setWorld(previous => {
      let edges = [...previous.edges]
      let memories = [...previous.memories]
      if (force) {
        const required = new Set(STAGES[Math.min(previous.stage, STAGES.length - 1)].edges.map(([left, right]) => edgeIdFor(left, right)))
        const removable = edges.filter(edge => edge.from === from && !required.has(edge.id))
        while (edges.filter(edge => edge.from === from).length >= limit && removable.length) {
          const edge = removable.shift()
          memories = rememberRemovedEdge(edge, memories)
          edges = edges.filter(candidate => candidate.id !== edge.id)
        }
      }
      const memory = memories.find(edge => edge.from === from && edge.to === to)
      const edge = {
        id: edgeIdFor(from, to),
        from,
        to,
        memory: memory?.memory || 0,
        crossings: memory?.crossings || 0,
        scars: memory?.scars || 0
      }
      return {
        ...previous,
        edges: [...edges, edge].slice(-12),
        memories: memories.filter(candidate => candidate.id !== edge.id)
      }
    })
    setArmedFromId(null)
    setSelectedEdgeId(edgeIdFor(from, to))
    setMessage(`${nodeById(from).short} grew a nerve into ${nodeById(to).short} // topology changed immediately`)
    return true
  }, [editable, rememberRemovedEdge])

  const cutEdge = useCallback((edgeId) => {
    if (!editable) return
    const edge = worldRef.current.edges.find(candidate => candidate.id === edgeId)
    if (!edge) return
    setWorld(previous => ({
      ...previous,
      edges: previous.edges.filter(candidate => candidate.id !== edgeId),
      memories: rememberRemovedEdge(edge, previous.memories)
    }))
    setSelectedEdgeId(null)
    setMessage(`${nodeById(edge.from).short} → ${nodeById(edge.to).short} molted // ${edge.memory ? 'its pale memory remains in the skin' : 'untraveled matter vanished cleanly'}`)
  }, [editable, rememberRemovedEdge])

  const handlePortTap = useCallback((nodeId) => {
    if (!editable) return
    if (!armedFromId) {
      setArmedFromId(nodeId)
      setSelectedNodeId(nodeId)
      setMessage(`${nodeById(nodeId).short} is holding an unfinished nerve // tap another open port`)
      return
    }
    if (armedFromId === nodeId) {
      setArmedFromId(null)
      setMessage('the unfinished nerve folded back into the body')
      return
    }
    addEdge(armedFromId, nodeId)
  }, [addEdge, armedFromId, editable])

  const beginWire = useCallback((event, nodeId) => {
    if (!editable) return
    event.preventDefault()
    event.stopPropagation()
    const point = svgPointFromClient(event.clientX, event.clientY)
    if (!point) return
    const next = { from: nodeId, startX: event.clientX, startY: event.clientY, x: point.x, y: point.y, moved: false, targetId: null }
    wireDragRef.current = next
    setWireDrag(next)
    setArmedFromId(nodeId)
  }, [editable, svgPointFromClient])

  useEffect(() => {
    if (!wireDrag?.from) return undefined
    const handleMove = (event) => {
      const current = wireDragRef.current
      if (!current) return
      const point = svgPointFromClient(event.clientX, event.clientY)
      if (!point) return
      const moved = current.moved || Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > DRAG_THRESHOLD
      const targetId = moved ? nodeAtClient(event.clientX, event.clientY) : null
      const next = { ...current, x: point.x, y: point.y, moved, targetId }
      wireDragRef.current = next
      setWireDrag(next)
    }
    const handleUp = (event) => {
      const current = wireDragRef.current
      if (!current) return
      const targetId = nodeAtClient(event.clientX, event.clientY)
      if (current.moved && targetId && targetId !== current.from) addEdge(current.from, targetId)
      else if (current.moved) setMessage('the growing nerve found no receiving port // tap ports in order for a steadier gesture')
      else handlePortTap(current.from)
      suppressWireClickRef.current = true
      window.setTimeout(() => {
        suppressWireClickRef.current = false
      }, 0)
      wireDragRef.current = null
      setWireDrag(null)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleUp)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleUp)
    }
  }, [addEdge, handlePortTap, nodeAtClient, svgPointFromClient, wireDrag?.from])

  const nudgeSelected = useCallback((dx, dy) => {
    if (!editable) return
    setWorld(previous => {
      const node = nodeById(selectedNodeId)
      const placement = previous.nodes[selectedNodeId]
      return {
        ...previous,
        nodes: {
          ...previous.nodes,
          [selectedNodeId]: {
            ...placement,
            x: clamp(placement.x + dx, 24, VIEWBOX.width - node.width - 24),
            y: clamp(placement.y + dy, 28, VIEWBOX.height - node.height - 28)
          }
        }
      }
    })
    setMessage(`${selectedNode.short} bent one registration mark // the nervous drawing followed`)
  }, [editable, selectedNode.short, selectedNodeId])

  const chooseVow = useCallback((vowId) => {
    if (!editable || worldRef.current.stage < STAGES.length - 1 || !VOWS[vowId]) return
    setWorld(previous => ({ ...previous, vow: vowId }))
    setMessage(`${VOWS[vowId].label} entered the returning mask // future autonomous attention will follow it`)
  }, [editable])

  const startFeed = useCallback((source) => {
    if (!worldRef.current.unlocked) return
    if (feedTimerRef.current) return
    feedSourceRef.current = source
    setFeeding(true)
    feedTimerRef.current = window.setInterval(() => {
      setVitality(previous => clamp(previous + FEED_RATE * 0.12, 0, 220))
      playFeedBlip()
    }, 120)
  }, [playFeedBlip])

  const stopFeed = useCallback(() => {
    if (feedTimerRef.current) window.clearInterval(feedTimerRef.current)
    feedTimerRef.current = null
    feedSourceRef.current = null
    setFeeding(previous => {
      if (previous) commitVitality()
      return false
    })
  }, [commitVitality])

  useEffect(() => {
    if (!feeding) return undefined
    const handleRelease = () => stopFeed()
    window.addEventListener('pointerup', handleRelease)
    window.addEventListener('pointercancel', handleRelease)
    return () => {
      window.removeEventListener('pointerup', handleRelease)
      window.removeEventListener('pointercancel', handleRelease)
    }
  }, [feeding, stopFeed])

  useEffect(() => {
    const handleKeyUp = (event) => {
      if (event.key.toLowerCase() === 'f' && feedSourceRef.current === 'keyboard') stopFeed()
    }
    window.addEventListener('keyup', handleKeyUp)
    return () => window.removeEventListener('keyup', handleKeyUp)
  }, [stopFeed])

  const acceptSeed = useCallback(() => {
    const current = worldRef.current
    if (!current.seedOffer || current.status === 'ruined') return
    const seed = WILD_SEEDS[current.seedOffer]
    if (!seed) return
    setWorld(previous => ({
      ...previous,
      seeds: [...previous.seeds, previous.seedOffer].slice(0, MAX_SEEDS),
      seedOffer: null
    }))
    setArmedModuleId(seed.id)
    setMessage(`${seed.label} kept // it seats wherever its ${MODULES[seed.base].label} would, only stranger`)
  }, [])

  const dismissSeed = useCallback(() => {
    if (!worldRef.current.seedOffer) return
    setWorld(previous => ({ ...previous, seedOffer: null }))
    setMessage('the dream-seed returned to the dark unkept')
  }, [])

  const resolveImpulse = useCallback((tested) => {
    pulseTimerRef.current = null
    const current = worldRef.current
    if (current.status !== 'composing') {
      setPulse(null)
      return
    }
    if (tested.ready) {
      const rite = tested.stage.isRite
      const mastered = !rite && current.stage >= STAGES.length - 1
      const record = {
        id: `impulse-${Date.now()}`,
        stage: rite ? `gen ${current.generation}` : current.stage,
        paths: tested.stage.paths.map(path => [...path]),
        color: rite
          ? VOWS[current.vow]?.color || '#d99a37'
          : mastered ? VOWS[current.vow]?.color || '#d99a37' : nodeById(tested.stage.paths.at(-1)?.at(-1))?.color || '#d99a37',
        bornAt: Date.now()
      }
      const routePairs = rite && tested.cycle
        ? tested.cycle.slice(0, -1).map((nodeId, index) => [nodeId, tested.cycle[index + 1]])
        : rite
          ? []
          : tested.stage.edges
      const starved = tested.fed === false
      setWorld(previous => {
        const usedEdges = new Set(routePairs.map(([from, to]) => edgeIdFor(from, to)))
        const usedNodes = new Set([].concat(...tested.stage.paths))
        const scarredEdgeId = starved
          ? ([...usedEdges].sort(() => 0.5 - Math.random())[0] || null)
          : null
        let memoryGain = 1
        if (Object.values(previous.installed).some(id => twistOf(id) === 'doubleMemory')) memoryGain = 2
        const fossils = rite
          ? [...previous.fossils, {
              generation: previous.generation,
              vow: previous.vow,
              bornAt: Date.now(),
              nodes: captureFossilNodes(previous)
            }].slice(-MAX_FOSSILS)
          : previous.fossils
        return {
          ...previous,
          stage: mastered ? previous.stage : rite ? previous.stage : previous.stage + 1,
          status: mastered ? 'mastered' : 'composing',
          generation: rite ? previous.generation + 1 : previous.generation,
          riteCycle: rite && tested.cycle ? [...tested.cycle] : previous.riteCycle,
          edges: previous.edges.map(edge => usedEdges.has(edge.id)
            ? {
                ...edge,
                memory: clamp(edge.memory + memoryGain + (twistOf(previous.installed[edge.from]) === 'memoryBurn' ? 1 : 0), 0, 3),
                crossings: edge.crossings + 1,
                scars: edge.id === scarredEdgeId ? edge.scars + 1 : edge.scars
              }
            : edge),
          nodes: Object.fromEntries(Object.entries(previous.nodes).map(([id, node]) => [id, {
            ...node,
            awakenings: node.awakenings + (usedNodes.has(id) ? 1 : 0)
          }])),
          impulses: [...previous.impulses, record].slice(-6),
          fossils,
          vitalitySaved: clamp(starved ? vitalityRef.current - 10 : vitalityRef.current, 0, 220),
          log: [...previous.log, {
            id: record.id,
            stage: rite ? previous.generation + 1 : previous.stage + 1,
            text: starved
              ? `${tested.stage.success} // the run arrived famished; one seam carries a fresh scar`
              : tested.stage.success
          }].slice(-8)
        }
      })
      if (starved) flashImpact('shake')
      else flashImpact(rite ? 'bloom' : 'shake')
      const hungryMask = twistOf(current.installed.mask) === 'vitalityReturn' &&
        tested.stage.paths.flat().includes('mask')
      if (hungryMask && !starved) setVitality(value => clamp(value + 16, 0, 220))
      setMutation({
        id: record.id,
        nodes: [...new Set(tested.stage.paths.flat())],
        mastered,
        rite
      })
      setMessage(starved
        ? `the circuit completed on an empty vessel // a scar entered the skin — hold the palm to feed before performing again`
        : `${tested.stage.success}${rite ? '' : ` // ${mastered ? VOWS[current.vow]?.note || 'a temperament settles over the body' : 'new anatomy is unfolding from the remembered route'}`}${hungryMask && !starved ? ' // the hungry mirror returned vitality' : ''}`)
      beginDream(rite
        ? `generation ${romanFor(current.generation + 1)} begins // the body dreams while its newest sediment hardens`
        : mastered
          ? 'three awakenings complete // the familiar sleeps on what it became'
          : 'the awakening holds // the familiar sleeps and consolidates what crossed')
      if (!mastered && !rite) {
        const nextNode = NODES.find(node => node.unlockedAt === current.stage + 1)
        if (nextNode) setSelectedNodeId(nextNode.id)
      }
      mutationTimerRef.current = window.setTimeout(() => setMutation(null), reducedMotion ? 160 : 2100)
      playTones(tested.stage.paths, starved ? 'starved' : 'ready')
    } else {
      const fractures = current.fractures + 1
      const scarNodeId = tested.missingInstall?.[0] || tested.missingEdge?.[1] || 'mask'
      const scarEdgeId = tested.missingEdge ? edgeIdFor(...tested.missingEdge) : null
      setWorld(previous => ({
        ...previous,
        fractures,
        status: fractures >= MAX_FRACTURES ? 'ruined' : 'composing',
        nodes: {
          ...previous.nodes,
          [scarNodeId]: { ...previous.nodes[scarNodeId], scars: previous.nodes[scarNodeId].scars + 1 }
        },
        edges: previous.edges.map(edge => edge.id === scarEdgeId ? { ...edge, scars: edge.scars + 1 } : edge),
        log: [...previous.log, { id: `fracture-${Date.now()}`, stage: previous.stage, text: inspectWorld(previous, tested).title }].slice(-8)
      }))
      flashImpact('shake')
      setMessage(fractures >= MAX_FRACTURES
        ? 'four unfinished impulses hardened into reflex // the familiar can no longer distinguish response from wound'
        : `${inspectWorld(current, tested).title} // the first contradiction entered the skin as a visible scar`)
      playTones(tested.stage.paths, 'broken')
    }
    setPulse(null)
  }, [beginDream, flashImpact, playTones, reducedMotion])

  const sendImpulse = useCallback(() => {
    const current = worldRef.current
    if (!current.unlocked || current.status !== 'composing' || pulse || mutation || dreaming) return
    if (vitalityRef.current < IMPULSE_COST) {
      setMessage(`too empty to conduct // an impulse drinks ${IMPULSE_COST} vitality — hold the palm until the vessel fills`)
      return
    }
    const tested = validateWorld(current)
    tested.fed = vitalityRef.current >= FEED_MIN
    setVitality(value => clamp(value - IMPULSE_COST, 0, 220))
    setWorld(previous => ({ ...previous, history: [...previous.history, snapshotWorld(previous)].slice(-10) }))
    setPulse({ id: Date.now(), ready: tested.ready, fed: tested.fed, paths: tested.stage.paths.map(path => [...path]) })
    setMessage(tested.ready
      ? tested.fed
        ? 'impulse entering the authored anatomy // every crossing will become reusable memory'
        : 'a famished impulse enters the body // it will finish, but the skin pays for the haste'
      : 'an unfinished impulse entered the body // its first contradiction will become tissue')
    playTones(tested.stage.paths, tested.ready ? (tested.fed ? 'ready' : 'starved') : 'broken')
    pulseTimerRef.current = window.setTimeout(() => resolveImpulse(tested), reducedMotion ? 120 : 1450)
  }, [dreaming, mutation, playTones, pulse, reducedMotion, resolveImpulse])

  const doMolt = useCallback(() => {
    const current = worldRef.current
    if (current.status !== 'mastered') return
    const vow = current.vow || 'shelter'
    setWorld(previous => ({
      ...previous,
      status: 'composing',
      stage: STAGES.length,
      generation: previous.generation + 1,
      vow,
      riteCycle: null,
      fossils: [...previous.fossils, {
        generation: previous.generation,
        vow,
        bornAt: Date.now(),
        nodes: captureFossilNodes(previous)
      }].slice(-MAX_FOSSILS),
      log: [...previous.log, {
        id: `molt-${Date.now()}`,
        stage: STAGES.length,
        text: `the familiar molted its first skin // generation ${romanFor(previous.generation + 1)} inherits every memory`
      }].slice(-8)
    }))
    setSelectedNodeId('palm')
    commitVitality()
    setMessage(`the old skin settled into sediment // generational rite ${romanFor(current.generation + 1)} asks for a closed circuit`)
  }, [commitVitality])

  const applyGuidance = useCallback(() => {
    if (!editable) return
    if (guidance.kind === 'rite') {
      setArmedFromId('palm')
      setSelectedNodeId('palm')
      setMessage('the palm holds an unfinished nerve // draw it onward until a route returns home')
      return
    }
    if (guidance.kind === 'install') {
      installModule(guidance.moduleId, guidance.nodeId)
      return
    }
    if (guidance.kind === 'edge') {
      addEdge(guidance.from, guidance.to, true)
      return
    }
    if (guidance.kind === 'vow') chooseVow('shelter')
  }, [addEdge, chooseVow, editable, guidance, installModule])

  const rewind = useCallback(() => {
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current)
    if (mutationTimerRef.current) window.clearTimeout(mutationTimerRef.current)
    const current = worldRef.current
    const snapshot = current.history.at(-1)
    if (!snapshot) {
      setMessage('no earlier impulse remains beneath the skin')
      return
    }
    setWorld(previous => ({
      ...previous,
      ...snapshot,
      unlocked: true,
      history: previous.history.slice(0, -1)
    }))
    if (Number.isFinite(snapshot.vitalitySaved)) setVitality(clamp(snapshot.vitalitySaved, 4, 220))
    setPulse(null)
    setMutation(null)
    setSelectedEdgeId(null)
    setSelectedNodeId(snapshot.stage >= 2 ? 'mask' : snapshot.stage >= 1 ? 'bough' : 'palm')
    setMessage('one impulse lifted // organs, nerves, scars, sediment, and appetite returned together')
  }, [])

  const reset = useCallback(() => {
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current)
    if (mutationTimerRef.current) window.clearTimeout(mutationTimerRef.current)
    setWorld(freshWorld())
    setVitality(78)
    setSelectedNodeId('palm')
    setSelectedEdgeId(null)
    setArmedModuleId(null)
    setArmedFromId(null)
    setModuleDrag(null)
    setNodeDrag(null)
    setWireDrag(null)
    setPulse(null)
    setMutation(null)
    setMessage('a clean contact spark replaces every learned reflex')
  }, [])

  const handleNodeActivate = useCallback((nodeId) => {
    if (armedModuleId) {
      installModule(armedModuleId, nodeId)
      return
    }
    setSelectedNodeId(nodeId)
    const installedId = worldRef.current.installed[nodeId]
    const module = moduleById(installedId)
    setMessage(`${nodeById(nodeId).label} selected // ${module ? module.note : 'its socket is receptive to a loose organ'}`)
  }, [armedModuleId, installModule])

  const handleSurfaceKeyDown = useCallback((event) => {
    if (event.target.closest('button, a, input, textarea, select')) return
    const step = event.shiftKey ? 3 : 12
    if (event.key === 'ArrowLeft') { event.preventDefault(); nudgeSelected(-step, 0) }
    if (event.key === 'ArrowRight') { event.preventDefault(); nudgeSelected(step, 0) }
    if (event.key === 'ArrowUp') { event.preventDefault(); nudgeSelected(0, -step) }
    if (event.key === 'ArrowDown') { event.preventDefault(); nudgeSelected(0, step) }
    if (event.key.toLowerCase() === 'w') {
      event.preventDefault()
      setArmedFromId(selectedNodeId)
      setMessage(`${selectedNode.short} is holding an unfinished nerve // tap another node port`)
    }
    if (event.key.toLowerCase() === 'o') {
      event.preventDefault()
      const pool = [...unlockedModules.map(module => module.id), ...world.seeds]
      const currentIndex = Math.max(0, pool.findIndex(id => id === armedModuleId))
      const next = pool[(currentIndex + 1) % pool.length]
      setArmedModuleId(next || null)
      if (next) setMessage(`${moduleById(next).label} armed from the keyboard // tap a body socket`)
    }
    if (event.key.toLowerCase() === 'f' && !event.repeat) {
      event.preventDefault()
      startFeed('keyboard')
    }
    if (event.key.toLowerCase() === 'm') {
      event.preventDefault()
      doMolt()
    }
    if ((event.key === 'Backspace' || event.key === 'Delete') && selectedEdgeId) {
      event.preventDefault()
      cutEdge(selectedEdgeId)
    }
    if (event.key === ' ') {
      event.preventDefault()
      sendImpulse()
    }
  }, [armedModuleId, cutEdge, doMolt, nudgeSelected, selectedEdgeId, selectedNode.short, selectedNodeId, sendImpulse, startFeed, unlockedModules, world.seeds])

  const selectedInstalled = world.installed[selectedNodeId] ? moduleById(world.installed[selectedNodeId]) : null
  const vow = world.vow ? VOWS[world.vow] : null
  const pulsePaths = pulse?.paths || []

  const fossilLayer = useMemo(() => (
    world.fossils.map((fossil, fossilIndex) => {
      const rects = Object.entries(fossil.nodes)
        .filter(([id]) => nodeById(id)?.unlockedAt <= world.stage)
        .map(([id, rect]) => ({ node: nodeById(id), screen: screenRect(rect) }))
      if (rects.length < 2) return null
      const centroid = rects.reduce((acc, entry) => ({
        x: acc.x + entry.screen.x + entry.screen.width / 2,
        y: acc.y + entry.screen.y + entry.screen.height / 2
      }), { x: 0, y: 0 })
      centroid.x /= rects.length
      centroid.y /= rects.length
      return (
        <g
          key={`${fossil.generation}-${fossil.bornAt}`}
          className="ifm-fossil"
          style={{ '--fossil-index': world.fossils.length - fossilIndex }}
        >
          <title>{`sediment of generation ${romanFor(fossil.generation)} — ${VOWS[fossil.vow]?.label || 'unvowed'}, pressed ${formatAge(fossil.bornAt)} ago`}</title>
          {rects.map(entry => (
            <path
              key={entry.node.id}
              transform={`translate(${entry.screen.x} ${entry.screen.y})`}
              d={shapeFor(entry.node, entry.screen.width, entry.screen.height)}
            />
          ))}
          <text className="ifm-fossil-vow" transform={`translate(${centroid.x} ${centroid.y})`}>{VOWS[fossil.vow]?.mark || '·'}</text>
        </g>
      )
    })
  ), [screenRect, world.fossils, world.stage])

  return (
    <div className={`ifm-shell phase-${phase} ${portrait ? 'is-portrait' : ''} ${reducedMotion ? 'is-reduced-motion' : ''} ${vow ? `vow-${vow.id}` : ''} ${dreaming ? 'is-dreaming' : ''} ${feeding ? 'is-feeding' : ''} ${underfed ? 'is-underfed' : ''} ${impact ? `is-${impact.kind}` : ''}`}>
      <main
        ref={surfaceRef}
        className={`ifm-surface ${moduleDrag || nodeDrag || wireDrag ? 'is-dragging' : ''}`}
        tabIndex={0}
        onKeyDown={handleSurfaceKeyDown}
        data-playground-surface
        data-testid="familiar-metabolism-surface"
        aria-label="Persistent SVG familiar assembled from draggable interface organs, user-drawn nerves, and a living metabolism"
      >
        <section className="ifm-world" aria-label="living interface anatomy">
          <div className="ifm-corner-nav"><ExperimentNav /></div>

          <div className="ifm-passport">
            <span>living interface / generation {romanFor(Math.max(1, world.generation))}</span>
            <h1 style={{ color: experiment.color }}>{experiment.name}</h1>
            <p>{phase} // {world.impulses.length} remembered impulse{world.impulses.length === 1 ? '' : 's'} // vitality {Math.round(vitalityRatio * 100)}% // {formatAge(savedAt)}</p>
          </div>

          <button
            type="button"
            className="ifm-sound"
            onClick={() => {
              setSoundOn(current => !current)
              setMessage(soundOn ? 'the anatomy returns to silence' : 'organs will sound when an impulse crosses // dreams hum')
            }}
            aria-pressed={soundOn}
          >
            {soundOn ? 'tone on' : 'tone off'}
          </button>

          <svg
            ref={svgRef}
            className="ifm-anatomy"
            viewBox={portrait ? `0 0 ${PORTRAIT_VIEWBOX.width} ${PORTRAIT_VIEWBOX.height}` : `0 0 ${VIEWBOX.width} ${VIEWBOX.height}`}
            preserveAspectRatio="xMidYMid meet"
            aria-label={`${visibleNodes.length} awake body regions, ${world.edges.length} live nerves, and ${world.fossils.length} layers of sediment. Vitality ${Math.round(vitalityRatio * 100)} percent. ${validation.ready ? 'Current rite is coherent.' : guidance.title}.`}
          >
            <defs>
              <pattern id="ifm-paper-grid" width="30" height="30" patternUnits="userSpaceOnUse">
                <path d="M 30 0 H 0 V 30" fill="none" stroke="rgba(31,26,25,.075)" strokeWidth=".8" />
                <circle cx="0" cy="0" r="1.2" fill="rgba(31,26,25,.16)" />
              </pattern>
              <pattern id="ifm-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
                <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,.13)" strokeWidth="2" />
              </pattern>
              <filter id="ifm-grain" x="-10%" y="-10%" width="120%" height="120%">
                <feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="2" seed="228" result="noise" />
                <feColorMatrix in="noise" type="saturate" values="0" result="gray" />
                <feBlend in="SourceGraphic" in2="gray" mode="soft-light" />
              </filter>
              <filter id="ifm-glow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="7" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
              {NODES.map(node => {
                const screen = positions[node.id]
                return <clipPath key={node.id} id={`ifm-clip-${node.id}`}><path d={shapeFor(node, screen.width, screen.height)} /></clipPath>
              })}
            </defs>

            <rect className="ifm-ground" width={portrait ? PORTRAIT_VIEWBOX.width : VIEWBOX.width} height={portrait ? PORTRAIT_VIEWBOX.height : VIEWBOX.height} rx="28" />
            <rect className="ifm-grid" x="18" y="18" width={(portrait ? PORTRAIT_VIEWBOX.width : VIEWBOX.width) - 36} height={(portrait ? PORTRAIT_VIEWBOX.height : VIEWBOX.height) - 36} rx="22" fill="url(#ifm-paper-grid)" />
            <path className="ifm-registration-cut" d={portrait ? 'M 58 930 C 210 838 482 868 648 680 M 72 208 C 252 132 430 182 632 92' : 'M 58 660 C 288 592 390 686 604 616 C 786 554 870 638 1078 542 M 76 118 C 322 42 660 122 1048 60'} />

            <g className="ifm-fossil-layer" aria-hidden="true">{fossilLayer}</g>

            <g className="ifm-body-underlay">
              <path className="ifm-body-shadow" d={bodySpine} />
              <path className="ifm-body-spine" d={bodySpine} />
            </g>

            <g className="ifm-memory-layer" aria-hidden="true">
              {world.memories.map((edge, index) => (
                <path key={edge.id} d={edgePath(edge, true)} style={{ '--memory': edge.memory, '--memory-index': index }} />
              ))}
              {world.impulses.map((impulse, impulseIndex) => impulse.paths.map((path, pathIndex) => (
                <path
                  key={`${impulse.id}-${pathIndex}`}
                  d={pathForRoute(path)}
                  style={{ '--impulse-color': impulse.color, '--impulse-index': impulseIndex }}
                />
              )))}
            </g>

            <g className="ifm-nerve-layer">
              {world.edges.map((edge, index) => {
                const path = edgePath(edge)
                const required = stage.edges.some(([from, to]) => from === edge.from && to === edge.to)
                const selected = selectedEdgeId === edge.id
                const pulsing = pulsePaths.some(route => route.slice(0, -1).some((nodeId, routeIndex) => nodeId === edge.from && route[routeIndex + 1] === edge.to))
                const targeting = wireDrag?.targetId === edge.to
                return (
                  <g key={edge.id} className={`ifm-nerve ${required ? 'is-required' : ''} ${selected ? 'is-selected' : ''} ${pulsing ? 'is-pulsing' : ''} ${targeting ? 'is-targeting' : ''}`} style={{ '--edge-index': index, '--edge-memory': edge.memory }}>
                    <path className="ifm-nerve-bed" d={path} />
                    <path className="ifm-nerve-line" d={path} />
                    <path
                      className="ifm-nerve-hit"
                      d={path}
                      role="button"
                      tabIndex={editable ? 0 : -1}
                      aria-label={`Nerve from ${nodeById(edge.from).label} to ${nodeById(edge.to).label}. ${edge.memory} memory. Select to inspect or cut.`}
                      onClick={() => {
                        setSelectedEdgeId(edge.id)
                        setMessage(`${nodeById(edge.from).short} → ${nodeById(edge.to).short} selected // ${edge.memory ? `memory ${edge.memory}, ${edge.crossings} crossings` : 'untraveled nerve'}`)
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          setSelectedEdgeId(edge.id)
                        }
                      }}
                    />
                    {edge.memory > 0 && (
                      <g className="ifm-memory-knot" transform={`translate(${(portFor(edge.from).x + positions[edge.to].x + 8) / 2} ${(portFor(edge.from).y + positions[edge.to].y + positions[edge.to].height * 0.56) / 2})`}>
                        <circle r={8 + edge.memory * 2} />
                        <text y="4">{edge.memory}</text>
                      </g>
                    )}
                    {edge.scars > 0 && <path className="ifm-edge-scar" d={path} />}
                  </g>
                )
              })}
              {wireDrag?.moved && (
                <path className={`ifm-wire-draft ${wireDrag.targetId ? 'is-targeting' : ''}`} d={curveBetween(portFor(wireDrag.from), { x: wireDrag.x, y: wireDrag.y }, 24)} />
              )}
            </g>

            <g className="ifm-node-layer">
              {NODES.map((node, nodeIndex) => {
                const placement = positions[node.id]
                const unlocked = node.unlockedAt <= world.stage || world.status !== 'composing'
                const selected = selectedNodeId === node.id
                const installedId = world.installed[node.id]
                const module = installedId ? moduleById(installedId) : null
                const expectedModuleId = stage.installs[node.id]
                const correct = !expectedModuleId || satisfies(installedId, expectedModuleId)
                const dragTarget = moduleDrag?.targetId === node.id
                const wireTarget = wireDrag?.targetId === node.id
                const mutating = mutation?.nodes.includes(node.id)
                const port = { x: placement.width - 10, y: placement.height * 0.56 }
                const ringRadius = 19
                const ringCircumference = 2 * Math.PI * ringRadius
                return (
                  <g
                    key={node.id}
                    className={`ifm-node ${unlocked ? 'is-unlocked' : 'is-dormant'} ${selected ? 'is-selected' : ''} ${module ? 'is-inhabited' : ''} ${correct ? 'is-correct' : 'is-wrong'} ${dragTarget ? 'is-drop-target' : ''} ${wireTarget ? 'is-wire-target' : ''} ${mutating ? 'is-mutating' : ''} ${node.id === 'palm' && underfed ? 'is-hungry' : ''}`}
                    transform={`translate(${placement.x} ${placement.y})`}
                    style={{ '--node-color': node.color, '--node-index': nodeIndex }}
                    data-familiar-node={node.id}
                    onClick={(event) => {
                      event.stopPropagation()
                      if (unlocked) handleNodeActivate(node.id)
                    }}
                  >
                    <title>{`${node.label}. ${module ? `Contains ${module.label}.` : 'Empty organ socket.'} ${world.nodes[node.id].awakenings} awakenings, ${world.nodes[node.id].scars} scars.`}</title>
                    <path className="ifm-node-shadow" d={shapeFor(node, placement.width, placement.height)} transform="translate(8 10)" />
                    <path className="ifm-node-body" d={shapeFor(node, placement.width, placement.height)} filter="url(#ifm-grain)" />
                    <g clipPath={`url(#ifm-clip-${node.id})`}>
                      <rect className="ifm-node-wash" width={placement.width} height={placement.height} />
                      <FamiliarNodeInterior node={node} module={module} width={placement.width} height={placement.height} active={correct && Boolean(module)} />
                      <rect className="ifm-node-hatch" width={placement.width} height={placement.height} fill="url(#ifm-hatch)" />
                    </g>
                    <path className="ifm-node-border" d={shapeFor(node, placement.width, placement.height)} />

                    {unlocked ? (
                      <>
                        <g
                          className="ifm-node-grip"
                          role="button"
                          tabIndex={editable ? 0 : -1}
                          aria-label={`Move ${node.label}. Large drag handle.`}
                          onPointerDown={(event) => beginNodeDrag(event, node.id)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              event.stopPropagation()
                              setSelectedNodeId(node.id)
                            }
                          }}
                        >
                          <rect x="12" y="10" width={placement.width - 30} height="58" rx="19" />
                          <circle cx="38" cy="39" r="10" />
                          <text x="58" y="44">{node.mark} / {node.short}</text>
                          <path d={`M ${placement.width - 72} 30 h 34 M ${placement.width - 72} 40 h 34 M ${placement.width - 72} 50 h 34`} />
                        </g>

                        <g
                          className={`ifm-node-port ${armedFromId === node.id ? 'is-armed' : ''}`}
                          transform={`translate(${port.x} ${port.y})`}
                          role="button"
                          tabIndex={editable ? 0 : -1}
                          aria-label={`${armedFromId ? `Connect ${nodeById(armedFromId).label} to ${node.label}` : `Begin a nerve from ${node.label}`}. Drag or press.`}
                          onPointerDown={(event) => beginWire(event, node.id)}
                          onClick={(event) => {
                            event.stopPropagation()
                            if (suppressWireClickRef.current) return
                            if (!wireDrag?.moved) handlePortTap(node.id)
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              event.stopPropagation()
                              handlePortTap(node.id)
                            }
                          }}
                        >
                          <circle className="ifm-port-hit" r="36" />
                          <circle className="ifm-port-ring" r="20" />
                          <circle className="ifm-port-core" r="7" />
                          <path d="M -9 0 H 9 M 0 -9 V 9" />
                        </g>

                        <g
                          className={`ifm-node-socket ${module ? 'is-filled' : ''}`}
                          transform={`translate(${placement.width * 0.5} ${placement.height - 21})`}
                          role="button"
                          tabIndex={editable ? 0 : -1}
                          aria-label={`${node.label} organ socket. ${module ? `Contains ${module.label}; drag to move it.` : armedModuleId ? `Install ${moduleById(armedModuleId).label}.` : 'Empty.'}`}
                          onPointerDown={(event) => {
                            if (module) beginModuleDrag(event, installedId)
                          }}
                          onClick={(event) => {
                            event.stopPropagation()
                            if (suppressModuleClickRef.current) return
                            if (armedModuleId) installModule(armedModuleId, node.id)
                            else setSelectedNodeId(node.id)
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              event.stopPropagation()
                              if (armedModuleId) installModule(armedModuleId, node.id)
                              else setSelectedNodeId(node.id)
                            }
                          }}
                        >
                          <rect x="-36" y="-23" width="72" height="46" rx="22" />
                          <text y="6">{module?.mark || '＋'}</text>
                        </g>

                        {node.id === 'palm' && (
                          <g
                            className="ifm-feed-zone"
                            role="button"
                            tabIndex={world.unlocked ? 0 : -1}
                            aria-label={`Hold to feed the familiar vitality. Currently ${Math.round(vitality)} of ${maxVitality}.`}
                            onPointerDown={(event) => {
                              event.stopPropagation()
                              startFeed('pointer')
                            }}
                            onClick={(event) => event.stopPropagation()}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault()
                                event.stopPropagation()
                                startFeed('pointer')
                                window.setTimeout(stopFeed, 700)
                              }
                            }}
                          >
                            <title>{`Hold to feed // an impulse drinks ${IMPULSE_COST} vitality`}</title>
                            <circle className="ifm-feed-hit" cx={placement.width * 0.34} cy={placement.height - 43} r="34" />
                            {!reducedMotion && (
                              <g className="ifm-feed-motes" transform={`translate(${placement.width * 0.34} ${placement.height - 43})`} aria-hidden="true">
                                <circle className="ifm-feed-mote" r="2.6" style={{ '--mote-delay': '0s' }} />
                                <circle className="ifm-feed-mote" r="2" style={{ '--mote-delay': '.55s' }} />
                                <circle className="ifm-feed-mote" r="1.7" style={{ '--mote-delay': '1.1s' }} />
                              </g>
                            )}
                            <g transform={`translate(${placement.width * 0.34} ${placement.height - 43}) rotate(-90)`}>
                              <circle className={`ifm-vital-ring ${underfed ? 'is-low' : ''}`} r={ringRadius} strokeDasharray={`${vitalityRatio * ringCircumference} ${ringCircumference}`} />
                              <circle className="ifm-vital-track" r={ringRadius} />
                            </g>
                            <text className="ifm-vital-count" x={placement.width * 0.34} y={placement.height - 39}>{Math.round(vitality)}</text>
                          </g>
                        )}

                        {world.nodes[node.id].awakenings > 0 && (
                          <g className="ifm-awakening-marks" transform="translate(26 82)">
                            {Array.from({ length: Math.min(3, world.nodes[node.id].awakenings) }, (_, index) => <path key={index} d={`M ${index * 13} 0 v 18`} />)}
                          </g>
                        )}
                        {world.nodes[node.id].scars > 0 && <path className="ifm-node-scar" d={`M 19 ${placement.height - 62} l 20 16 -9 17 26 -11 17 14`} />}
                      </>
                    ) : (
                      <g className="ifm-dormant-mark" transform={`translate(${placement.width / 2} ${placement.height / 2})`}>
                        <circle r="29" />
                        <text y="6">{node.mark}</text>
                        <text y="49">awakening {node.unlockedAt + 1}</text>
                      </g>
                    )}
                  </g>
                )
              })}
            </g>

            <g className="ifm-live-impulses" filter="url(#ifm-glow)">
              {pulsePaths.map((path, pathIndex) => {
                const d = pathForRoute(path)
                if (!d) return null
                return (
                  <g key={`${pulse.id}-${pathIndex}`} className={pulse.ready ? (pulse.fed === false ? 'is-starved' : 'is-coherent') : 'is-breaking'}>
                    <path d={d} />
                    {!reducedMotion && (
                      <g>
                        <circle r="10" />
                        <path d="M -12 0 L 0 -8 L 12 0 L 0 8 Z" />
                        <animateMotion dur="1.34s" fill="freeze" path={d} />
                      </g>
                    )}
                  </g>
                )
              })}
              {!reducedMotion && autonomousPaths.map((path, pathIndex) => {
                const d = pathForRoute(path)
                if (!d) return null
                return (
                  <g key={`autonomous-${pathIndex}`} className={dreaming ? 'is-dream' : 'is-autonomous'} style={{ '--auto-index': pathIndex }}>
                    <circle r={pathIndex ? 7 : 9} />
                    <path d="M -10 0 L 0 -6 L 10 0 L 0 6 Z" />
                    <animateMotion dur={dreaming ? '6.4s' : vow?.id === 'witness' ? '7.2s' : vow?.id === 'wander' ? `${4.2 + pathIndex}s` : `${5.6 - pathIndex * 0.6}s`} begin={`${pathIndex * -1.7}s`} repeatCount="indefinite" path={d} />
                  </g>
                )
              })}
            </g>
          </svg>

          {dreaming && (
            <div className="ifm-dream-chip" role="status">
              <i>☾</i>
              <span>rem sleep // consolidating used seams</span>
              <small>editing rests until the dream ends</small>
            </div>
          )}

          <section className="ifm-stage-brief" aria-label="active awakening">
            <span>{stage.label}</span>
            <h2>{stage.title}</h2>
            <p>{stage.instruction}</p>
          </section>

          <ol className="ifm-chronicle" aria-label="familiar memory">
            {world.log.slice(-3).reverse().map((entry, index) => (
              <li key={entry.id} style={{ opacity: 1 - index * 0.24 }}><span>{String(entry.stage).padStart(2, '0')}</span>{entry.text}</li>
            ))}
          </ol>

          <div className="ifm-fractures" aria-label={`${world.fractures} of ${MAX_FRACTURES} reflex scars`}>
            <span>reflex scars</span>
            {Array.from({ length: MAX_FRACTURES }, (_, index) => <i key={index} className={world.fractures > index ? 'is-scarred' : ''} />)}
          </div>

          {!world.unlocked && (
            <div className="ifm-seal">
              <div className="ifm-seal-anatomy" aria-hidden="true"><i /><i /><i /><span>228</span></div>
              <p>UNINHABITED INTERFACE / LIVING METABOLISM 232</p>
              <h2>Every control is a small animal<br />waiting for a body — and a meal.</h2>
              <button type="button" onClick={wake} data-playground-primary>place a hand inside the interface</button>
              <small>drag organs • draw nerves • hold the palm to feed • harvest dream-seeds • molt generations</small>
            </div>
          )}

          {world.status === 'mastered' && !mutation && (
            <div className="ifm-outcome ifm-outcome-mastered">
              <span>mastery / three awakenings / {world.edges.reduce((sum, edge) => sum + edge.crossings, 0)} remembered crossings</span>
              <h2>THE INTERFACE HAS ACQUIRED A TEMPERAMENT</h2>
              <p>{vow?.note}. It can stay and circulate forever — or molt: press this silhouette into the sediment, carry its memories forward, and author the next body one generation deeper.</p>
              <div>
                <button type="button" onClick={rewind}>lift final awakening</button>
                <button type="button" onClick={reset}>unmake the familiar</button>
                <button type="button" className="ifm-molt-cta" onClick={doMolt} data-playground-action="molt-familiar">molt into generation {romanFor(world.generation + 1)}</button>
              </div>
            </div>
          )}

          {world.status === 'ruined' && (
            <div className="ifm-outcome ifm-outcome-ruined">
              <span>failure / four unfinished impulses became reflex</span>
              <h2>THE BODY ANSWERS BEFORE IT CAN FEEL</h2>
              <p>Lift the last impulse. Seat the first missing organ, molt the nerve blocking a required route, or complete the circuit before testing the skin again.</p>
              <div><button type="button" onClick={rewind}>lift last scar</button><button type="button" onClick={reset}>replace the body</button></div>
            </div>
          )}
        </section>

        <aside className="ifm-organ-ribbon" aria-label="loose organs, vitality, and nervous instructions">
          <div className="ifm-ribbon-tear" aria-hidden="true" />

          <section className={`ifm-vitals ${underfed ? 'is-low' : ''}`} aria-label="vitality vessel">
            <div className="ifm-section-heading"><span>vitality vessel</span><strong>{Math.round(vitality)} / {maxVitality}</strong></div>
            <div className="ifm-vital-bar" role="meter" aria-valuemin={0} aria-valuemax={maxVitality} aria-valuenow={Math.round(vitality)}>
              <i style={{ width: `${vitalityRatio * 100}%` }} />
              <em className="ifm-vital-min" style={{ left: `${(FEED_MIN / maxVitality) * 100}%` }} title="below this, performances arrive famished" />
              <em className="ifm-vital-cost" style={{ left: `${(IMPULSE_COST / maxVitality) * 100}%` }} title={`one impulse drinks ${IMPULSE_COST}`} />
            </div>
            <button
              type="button"
              className={`ifm-feed-button ${feeding ? 'is-feeding' : ''}`}
              onPointerDown={(event) => {
                event.preventDefault()
                startFeed('pointer')
              }}
              data-playground-action="feed-palm"
              aria-label="Hold to channel vitality into the palm"
            >
              <i>✋</i>
              <span>{feeding ? 'channeling…' : 'hold to feed'}</span>
              <small>+{FEED_RATE}/s • palm or F</small>
            </button>
            <p className="ifm-vital-note">
              an impulse drinks {IMPULSE_COST} // below {FEED_MIN} the run finishes famished and scars the skin{nourishRate > 0 ? ` // sediment feeds +${(nourishRate * 2).toFixed(1)}/s` : ''}
            </p>
          </section>

          <section className={`ifm-diagnostic is-${guidance.kind}`} aria-live="polite">
            <span>first unfinished consequence</span>
            <h2>{guidance.title}</h2>
            <p>{guidance.detail}</p>
            {guidance.kind !== 'ready' && (
              <button type="button" onClick={applyGuidance} disabled={!editable} data-playground-action="follow-anatomy-diagnostic">
                <i>{guidance.kind === 'install' ? MODULES[guidance.moduleId].mark : guidance.kind === 'edge' ? '↝' : guidance.kind === 'rite' ? '↻' : '⌂'}</i>
                {guidance.action}
              </button>
            )}
          </section>

          {(seedOffer || ownedSeeds.length > 0) && (
            <section className="ifm-seed-tray" aria-label="dream tray">
              <div className="ifm-section-heading"><span>dream tray</span><strong>{ownedSeeds.length}/{MAX_SEEDS} kept</strong></div>
              {seedOffer && (
                <div className="ifm-seed-offer" style={{ '--module-color': seedOffer.color }}>
                  <i>{seedOffer.mark}</i>
                  <div>
                    <strong>{seedOffer.label}</strong>
                    <small>{seedOffer.note}</small>
                  </div>
                  <div className="ifm-seed-choice">
                    <button type="button" onClick={acceptSeed} data-playground-action="accept-seed">keep()</button>
                    <button type="button" onClick={dismissSeed} data-playground-action="dismiss-seed">release()</button>
                  </div>
                </div>
              )}
              {ownedSeeds.map(seed => {
                const installedOn = Object.entries(world.installed).find(([, moduleId]) => moduleId === seed.id)?.[0]
                return (
                  <button
                    type="button"
                    key={seed.id}
                    className={`${armedModuleId === seed.id ? 'is-armed' : ''} ${installedOn ? 'is-installed' : ''}`}
                    style={{ '--module-color': seed.color }}
                    onPointerDown={(event) => beginModuleDrag(event, seed.id)}
                    onClick={() => {
                      if (suppressModuleClickRef.current || !editable) return
                      setArmedModuleId(armedModuleId === seed.id ? null : seed.id)
                      setMessage(`${seed.label} ${armedModuleId === seed.id ? 'slipped back into the tray' : `armed // tap a body to make it ${seed.verb}`}`)
                    }}
                    aria-pressed={armedModuleId === seed.id}
                    data-playground-action="arm-dream-seed"
                    disabled={!editable}
                  >
                    <i>{seed.mark}</i>
                    <span><strong>{seed.label}</strong><small>{installedOn ? `inside ${nodeById(installedOn).short}` : seed.note}</small></span>
                    <b>{installedOn ? nodeById(installedOn).mark : 'wild'}</b>
                  </button>
                )
              })}
            </section>
          )}

          <section className="ifm-organ-bank" aria-label="draggable interface organs">
            <div className="ifm-section-heading"><span>loose organs</span><strong>{armedModuleId ? `${moduleById(armedModuleId).mark} armed` : 'drag / tap'}</strong></div>
            <div className="ifm-organ-list">
              {unlockedModules.map(module => {
                const installedOn = Object.entries(world.installed).find(([, moduleId]) => moduleId === module.id)?.[0]
                return (
                  <button
                    type="button"
                    key={module.id}
                    className={`${armedModuleId === module.id ? 'is-armed' : ''} ${installedOn ? 'is-installed' : ''}`}
                    style={{ '--module-color': module.color }}
                    onPointerDown={(event) => beginModuleDrag(event, module.id)}
                    onClick={() => {
                      if (suppressModuleClickRef.current || !editable) return
                      setArmedModuleId(armedModuleId === module.id ? null : module.id)
                      setMessage(`${module.label} ${armedModuleId === module.id ? 'relaxed into the ribbon' : `armed // tap a body to make it ${module.verb}`}`)
                    }}
                    aria-pressed={armedModuleId === module.id}
                    data-playground-action="arm-interface-organ"
                    disabled={!editable}
                  >
                    <i>{module.mark}</i>
                    <span><strong>{module.label}</strong><small>{installedOn ? `inside ${nodeById(installedOn).short}` : module.note}</small></span>
                    <b>{installedOn ? nodeById(installedOn).mark : 'free'}</b>
                  </button>
                )
              })}
            </div>
          </section>

          {world.stage >= STAGES.length - 1 && world.status !== 'ruined' && (
            <section className="ifm-vow-bank" aria-label="autonomous temperament">
              <div className="ifm-section-heading"><span>lasting temperament</span><strong>{vow ? vow.mark : 'choose one'}</strong></div>
              <div>
                {Object.values(VOWS).map(option => (
                  <button
                    type="button"
                    key={option.id}
                    className={world.vow === option.id ? 'is-chosen' : ''}
                    style={{ '--vow-color': option.color }}
                    onClick={() => chooseVow(option.id)}
                    aria-pressed={world.vow === option.id}
                    data-playground-action="choose-temperament"
                    disabled={!editable}
                  >
                    <i>{option.mark}</i><span>{option.label}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="ifm-anatomy-tools" aria-label="selected body controls">
            <div className="ifm-section-heading"><span>active anatomy / {selectedNode.mark}</span><strong style={{ color: selectedNode.color }}>{selectedNode.short}</strong></div>
            <p>{selectedNode.note}</p>
            <div className="ifm-selected-readout">
              <span>{selectedInstalled ? selectedInstalled.mark : '○'}</span>
              <div><strong>{selectedInstalled?.label || 'receptive socket'}</strong><small>{selectedInstalled?.note || 'arm an organ, then tap this body'}</small></div>
              <button type="button" onClick={() => liftModule(selectedNodeId)} disabled={!selectedInstalled || !editable}>lift</button>
            </div>
            <div className="ifm-nudge-grid">
              <button type="button" onClick={() => nudgeSelected(0, -12)} aria-label="Move selected anatomy up">↑</button>
              <button type="button" onClick={() => nudgeSelected(-12, 0)} aria-label="Move selected anatomy left">←</button>
              <button type="button" onClick={() => nudgeSelected(12, 0)} aria-label="Move selected anatomy right">→</button>
              <button type="button" onClick={() => nudgeSelected(0, 12)} aria-label="Move selected anatomy down">↓</button>
              <span>arrows bend the body</span>
            </div>
          </section>

          <section className="ifm-nerve-ledger" aria-label="live nerve ledger">
            <div className="ifm-section-heading"><span>live nerves</span><strong>{world.edges.length} / {world.memories.length} shed</strong></div>
            <div>
              {world.edges.map(edge => (
                <button
                  type="button"
                  key={edge.id}
                  className={selectedEdgeId === edge.id ? 'is-selected' : ''}
                  onClick={() => {
                    setSelectedEdgeId(edge.id)
                    setMessage(`${nodeById(edge.from).short} → ${nodeById(edge.to).short} selected // delete key or molt button removes it`)
                  }}
                >
                  <span>{nodeById(edge.from).mark}</span><i>→</i><span>{nodeById(edge.to).mark}</span><small>{edge.memory ? `memory ${edge.memory}` : 'new'}</small>
                </button>
              ))}
            </div>
            <button type="button" className="ifm-cut-nerve" onClick={() => cutEdge(selectedEdgeId)} disabled={!selectedEdge || !editable}>
              molt selected nerve
            </button>
          </section>

          <section className="ifm-impulse-console">
            <div><span>{phase}</span><strong>{validation.ready ? (underfed ? `vessel low — famished run likely` : stage.isRite ? 'the body can circulate' : 'anatomy coherent') : guidance.title}</strong></div>
            <button
              type="button"
              className={validation.ready ? 'is-ready' : ''}
              onClick={sendImpulse}
              disabled={!world.unlocked || world.status !== 'composing' || busy || dreaming || vitality < IMPULSE_COST}
              data-playground-action="send-interface-impulse"
            >
              <span>{pulse ? 'signal in tissue' : mutation ? 'interface molting' : dreaming ? 'asleep' : validation.ready ? (stage.isRite ? `circuit of ${validation.cycle.length} regions accepted` : 'body accepts consequence') : `risk: ${guidance.title}`}</span>
              <strong>{pulse ? 'CONDUCTING…' : mutation ? 'MOLTING…' : dreaming ? 'DREAMING…' : stage.isRite ? `PERFORM CIRCUIT` : 'SEND IMPULSE'}</strong>
              <small>SPACE • −{IMPULSE_COST} vitality{vitality < IMPULSE_COST ? ' — empty' : underfed ? ' — famished' : ''}</small>
            </button>
            <div><button type="button" onClick={rewind} disabled={world.history.length === 0}>lift impulse</button><button type="button" onClick={reset}>clean body</button></div>
          </section>

          <p className="ifm-keys">drag organs • drag ports to draw nerves • drag crowns to bend • hold palm to feed • keyboard: arrows / W wire / O organ / F feed / M molt / Space impulse</p>
        </aside>

        {moduleDrag?.moved && (
          <div
            className={`ifm-drag-organ ${moduleDrag.targetId ? 'is-targeting' : ''}`}
            style={{ left: moduleDrag.x, top: moduleDrag.y, '--module-color': moduleById(moduleDrag.id).color }}
            aria-hidden="true"
          >
            <i>{moduleById(moduleDrag.id).mark}</i>
            <span>{moduleDrag.targetId ? `seat in ${nodeById(moduleDrag.targetId).short}` : `carry ${moduleById(moduleDrag.id).label}`}</span>
          </div>
        )}

        {impact?.kind === 'bloom' && <div className="ifm-impact-bloom" aria-hidden="true" />}
      </main>
    </div>
  )
}

export { freshWorld, validateWorld, findPalmCycle }
export default FamiliarMetabolism
