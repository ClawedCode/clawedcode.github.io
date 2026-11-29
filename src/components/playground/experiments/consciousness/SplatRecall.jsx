import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ExperimentNav from '../../ExperimentNav'
import { createSplatEngine, SplatUnavailableError, RES, PIXELS, MAX_SPLATS, VIEW_MAX, sampleField, gradientField, rng, removeSplats } from './splat/engine'
import { MEMORIES, INKS, paintMemory, paintImage, toRGB, keepsakeMask, psnr } from './splat/memories'
import { K } from './splat/shaders'
import { createRecallAudio } from './splat/audio'
import './SplatRecall.css'

const SAVE_KEY = 'splat-recall-v1'
const MAX_STEPS_PER_FRAME = 4
const GROW_EVERY = 110
const PRUNE_EVERY = 16
const HOLD_READINGS = 6
const ATTN_MAX = 9
const HISTORY = 140

const LENSES = [
  { id: 'recall', label: 'recall', key: '1', tip: 'the memory itself: every pixel is the normalized blend of its ten strongest splats, evaluated fresh at screen resolution. there are no pixels stored.' },
  { id: 'splats', label: 'splats', key: '2', tip: 'x-ray: each gaussian drawn at one sigma in its own colour, centre dotted. watch them stretch, rotate and crowd the detail.' },
  { id: 'owners', label: 'owners', key: '3', tip: 'which splat carries the most weight at each pixel. dark seams are where two splats nearly tie, the blend at work.' },
  { id: 'error', label: 'error', key: '4', tip: 'what the optimizer is fighting: brighter is wrong. striped teal is your attention, which weighs the loss and pulls new splats in.' }
]

const TOOLS = [
  { id: 'attend', label: 'attend', key: 'A', tip: 'paint attention: the loss weighs these pixels up to 9x, and new splats are sampled here.' },
  { id: 'forget', label: 'forget', key: 'F', tip: 'forget the splats under the brush. the budget they free regrows wherever error and attention are highest.' },
  { id: 'ink', label: 'ink', key: 'I', tip: 'ink on the memory itself. the splats chase the new error live.' }
]

const loadSave = () => {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY)
    const data = raw ? JSON.parse(raw) : null
    if (!data || typeof data !== 'object') return { kept: {}, at: 0 }
    return { kept: data.kept && typeof data.kept === 'object' ? data.kept : {}, at: Number(data.at) || 0 }
  } catch {
    return { kept: {}, at: 0 }
  }
}
const writeSave = data => {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data))
  } catch {
    /* storage refused: progress lives only in this tab */
  }
}

const unlockedCount = kept => {
  let n = 1
  for (let i = 0; i < MEMORIES.length - 1; i++) {
    if (kept[MEMORIES[i].id]) n = i + 2
    else break
  }
  return Math.min(n, MEMORIES.length)
}

const fmtDb = v => (v == null ? '--' : (Math.floor(v * 10) / 10).toFixed(1))

const blankAttention = () => new Float32Array(PIXELS).fill(1)

export default function SplatRecall ({ category, experiment }) {
  const [progress, setProgress] = useState(loadSave)
  const [memIndex, setMemIndex] = useState(() => { const s = loadSave(); return Math.max(0, Math.min(s.at, unlockedCount(s.kept) - 1)) })
  const [phase, setPhase] = useState('intro')
  const [status, setStatus] = useState('loading')
  const [statusMsg, setStatusMsg] = useState('')
  const [lens, setLens] = useState(0)
  const [tool, setTool] = useState(() => (MEMORIES[memIndex]?.needsInk ? 'ink' : 'attend'))
  const [ink, setInk] = useState(0)
  const [brush, setBrush] = useState(10)
  const [running, setRunning] = useState(true)
  const [muted, setMuted] = useState(false)
  const [reading, setReading] = useState(null)
  const [history, setHistory] = useState([])
  const [held, setHeld] = useState(null)
  const [keep, setKeep] = useState(MEMORIES[MEMORIES.length - 1].budget)
  const [ending, setEnding] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [penDown, setPenDown] = useState(false)
  const [sprouts, setSprouts] = useState([])
  const [flashes, setFlashes] = useState([])
  const [inked, setInked] = useState(false)
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

  const memory = MEMORIES[memIndex]
  const canvasRef = useRef(null)
  const stageRef = useRef(null)
  const attnCanvasRef = useRef(null)
  const thumbRef = useRef(null)
  const fileRef = useRef(null)
  const engineRef = useRef(null)
  const audioRef = useRef(null)
  const rgbRef = useRef(null)
  const attnRef = useRef(blankAttention())
  const statsRef = useRef(null)
  const markRef = useRef(null)
  const holdRef = useRef(0)
  const keptRef = useRef(false)
  const lastGrowRef = useRef(0)
  const growCountRef = useRef(0)
  const pruneAtRef = useRef(0)
  const strokeRef = useRef(null)
  const forgetQueueRef = useRef([])
  const sproutId = useRef(0)
  const liveRef = useRef({})

  const masks = useMemo(() => memory.keepsakes.map(keepsakeMask), [memory])
  const budget = memory.finale ? Math.min(keep, memory.budget) : memory.budget
  liveRef.current = { memIndex, memory, running, lens, budget, masks, phase, reduced, ending, inked }

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return undefined
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    audioRef.current = createRecallAudio()
    return () => audioRef.current?.destroy()
  }, [])

  const drawAttention = useCallback(() => {
    const c = attnCanvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(RES, RES)
    const a = attnRef.current
    for (let i = 0; i < PIXELS; i++) {
      const w = Math.min(1, (a[i] - 1) / (ATTN_MAX - 1))
      img.data[i * 4] = 110
      img.data[i * 4 + 1] = 255
      img.data[i * 4 + 2] = 220
      img.data[i * 4 + 3] = Math.round(w * 120)
    }
    ctx.putImageData(img, 0, 0)
  }, [])

  const drawThumb = useCallback(() => {
    const c = thumbRef.current
    const rgb = rgbRef.current
    if (!c || !rgb) return
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(RES, RES)
    for (let i = 0; i < PIXELS; i++) {
      img.data[i * 4] = rgb[i * 3] * 255
      img.data[i * 4 + 1] = rgb[i * 3 + 1] * 255
      img.data[i * 4 + 2] = rgb[i * 3 + 2] * 255
      img.data[i * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
  }, [])

  // Load a memory onto the engine: target, flat attention, gradient-guided seed.
  const loadMemory = useCallback((index, { rgb, keepAttention = false } = {}) => {
    const mem = MEMORIES[index]
    let target = rgb
    if (!target) target = mem.finale && markRef.current ? markRef.current.slice() : toRGB(paintMemory(mem))
    rgbRef.current = target
    if (!keepAttention) attnRef.current = blankAttention()
    statsRef.current = null
    holdRef.current = 0
    keptRef.current = false
    lastGrowRef.current = 0
    growCountRef.current = 0
    pruneAtRef.current = 0
    forgetQueueRef.current = []
    setHistory([])
    setReading(null)
    setHeld(null)
    setEnding(null)
    setSprouts([])
    if (mem.finale) setKeep(mem.budget)
    const engine = engineRef.current
    if (engine) {
      engine.setTarget(target, attnRef.current)
      engine.seed(target, attnRef.current, Math.ceil(mem.budget / 2), 17 + index)
    }
    drawAttention()
    drawThumb()
  }, [drawAttention, drawThumb])

  // Engine lifetime.
  useEffect(() => {
    let cancelled = false
    let engine = null
    createSplatEngine(canvasRef.current, {
      onLost: msg => { setStatus('lost'); setStatusMsg(msg) }
    }).then(e => {
      if (cancelled) { e.destroy(); return }
      engine = e
      engineRef.current = e
      const box = stageRef.current?.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (box) e.resize(Math.min(VIEW_MAX, Math.round(box.width * dpr)), Math.min(VIEW_MAX, Math.round(box.width * dpr)))
      setStatus('ok')
      loadMemory(liveRef.current.memIndex)
    }).catch(err => {
      if (cancelled) return
      setStatus(err instanceof SplatUnavailableError ? 'unavailable' : 'lost')
      setStatusMsg(err.message || String(err))
      rgbRef.current = toRGB(paintMemory(MEMORIES[liveRef.current.memIndex]))
      drawThumb()
    })
    return () => {
      cancelled = true
      engineRef.current = null
      engine?.destroy()
    }
  }, [loadMemory, drawThumb])

  useEffect(() => {
    const el = stageRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(([entry]) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.min(VIEW_MAX, Math.round(entry.contentRect.width * dpr))
      engineRef.current?.resize(w, w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Grow new splats where error x attention is highest (Image-GS's error-guided addition).
  const grow = useCallback(count => {
    const engine = engineRef.current
    const rgb = rgbRef.current
    if (!engine || !rgb || count <= 0) return
    const out = statsRef.current
    const attn = attnRef.current
    let field
    if (out) {
      field = new Float32Array(PIXELS)
      for (let i = 0; i < PIXELS; i++) {
        const e = Math.abs(out[i * 4] - rgb[i * 3]) + Math.abs(out[i * 4 + 1] - rgb[i * 3 + 1]) + Math.abs(out[i * 4 + 2] - rgb[i * 3 + 2])
        field[i] = e * e * attn[i] * attn[i]
      }
    } else {
      field = gradientField(rgb, attn)
    }
    const rand = rng(engine.steps * 31 + 7)
    const picks = sampleField(field, count, rand)
    const born = []
    engine.edit(state => {
      let n = state.n
      for (const pix of picks) {
        if (n >= MAX_SPLATS) break
        const x = pix % RES
        const y = (pix / RES) | 0
        const s0 = Math.log(2.4)
        state.p.set([x + rand(), y + rand(), s0, s0, rand() * Math.PI, rgb[pix * 3], rgb[pix * 3 + 1], rgb[pix * 3 + 2]], n * 8)
        state.m.fill(0, n * 8, n * 8 + 8)
        state.v.fill(0, n * 8, n * 8 + 8)
        born.push({ x: x + 0.5, y: y + 0.5 })
        n += 1
      }
      return n
    }).then(ok => {
      if (!ok || !born.length) return
      growCountRef.current += 1
      audioRef.current?.grow(growCountRef.current)
      if (liveRef.current.reduced) return
      const id = ++sproutId.current
      setSprouts(s => [...s.slice(-3), { id, pts: born.slice(0, 48) }])
      setTimeout(() => setSprouts(s => s.filter(x => x.id !== id)), 1100)
    })
  }, [])

  const forgetAt = useCallback((pts, r) => {
    const engine = engineRef.current
    if (!engine || !pts.length) return
    let removed = 0
    engine.edit(state => {
      const doomed = []
      for (let i = 0; i < state.n; i++) {
        const x = state.p[i * 8]
        const y = state.p[i * 8 + 1]
        if (pts.some(p => (p.x - x) ** 2 + (p.y - y) ** 2 <= r * r)) doomed.push(i)
      }
      removed = doomed.length
      return removeSplats(state, doomed)
    }).then(ok => {
      if (ok && removed) {
        audioRef.current?.forget()
        lastGrowRef.current = engine.steps - GROW_EVERY + 40
      }
    })
  }, [])

  const pruneTo = useCallback(target => {
    const engine = engineRef.current
    if (!engine) return
    engine.edit(state => {
      if (state.n <= target) return state.n
      // Forget a few at a time so the survivors can stretch over the gaps
      // before the next cut; importance is re-measured between cuts.
      const cut = Math.min(state.n - target, Math.max(1, Math.ceil(state.n * 0.03)))
      const order = Array.from({ length: state.n }, (_, i) => i).sort((a, b) => state.imp[a] - state.imp[b])
      return removeSplats(state, order.slice(0, cut))
    }).then(ok => {
      if (ok) {
        audioRef.current?.forget()
        pruneAtRef.current = engine.steps
        holdRef.current = 0
      }
    })
  }, [])

  // Main loop: optimize, grow on schedule, read stats a few times a second, draw.
  useEffect(() => {
    let raf = 0
    let lastRead = 0
    let lastDraw = 0
    let spf = 2
    const t0 = performance.now()
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const engine = engineRef.current
      if (!engine) return
      const live = liveRef.current

      const done = live.ending
      if (live.running && !done) {
        if (forgetQueueRef.current.length && !engine.busy) {
          const q = forgetQueueRef.current
          forgetQueueRef.current = []
          forgetAt(q.map(p => ({ x: p.x, y: p.y })), q[0].r)
        }
        // Adapt the optimizer's pace to the GPU: more steps while it keeps up.
        const idle = engine.inflight === 0
        if (engine.step(spf)) { if (idle && spf < MAX_STEPS_PER_FRAME) spf += 1 } else if (spf > 1) spf -= 1
        if (engine.n < live.budget && engine.steps - lastGrowRef.current >= GROW_EVERY && !engine.busy) {
          lastGrowRef.current = engine.steps
          grow(Math.min(live.budget - engine.n, Math.ceil(live.memory.budget / 8)))
        } else if (engine.n > live.budget && !engine.busy && engine.steps - pruneAtRef.current >= PRUNE_EVERY) {
          pruneTo(live.budget)
        }
      }
      // Draw at most ~60 times a second, whatever the display's refresh rate.
      const now = performance.now()
      if (now - lastDraw >= 15) {
        lastDraw = now
        engine.render(live.lens, (now - t0) / 1000, 0)
      }
      if (now - lastRead > 130) {
        lastRead = now
        engine.readStats().then(out => {
          if (!out || !rgbRef.current || engineRef.current !== engine) return
          statsRef.current = out
          const L = liveRef.current
          const db = psnr(rgbRef.current, out)
          const zones = L.memory.keepsakes.map((k, i) => {
            const v = psnr(rgbRef.current, out, L.masks[i])
            return { id: k.id, db: v, ok: v >= k.db }
          })
          const r = { db, zones, n: engine.n, steps: engine.steps }
          setReading(r)
          setHistory(h => [...h.slice(-(HISTORY - 1)), db])
          audioRef.current?.fidelity((db - 12) / 20)
          if (L.ending || (keptRef.current && !L.memory.finale)) return
          const grown = L.memory.finale ? engine.n <= L.memory.keepGoal : engine.n >= L.memory.budget
          const settled = L.memory.finale ? engine.steps - pruneAtRef.current > 260 : true
          const ok = grown && settled && (L.memory.goal == null || db >= L.memory.goal) && zones.every(z => z.ok) && (!L.memory.needsInk || L.inked)
          holdRef.current = ok ? holdRef.current + 1 : 0
          if (holdRef.current >= HOLD_READINGS) {
            holdRef.current = 0
            keptRef.current = true
            audioRef.current?.keep()
            if (L.memory.id === 'mark') markRef.current = rgbRef.current.slice()
            const record = { db: Math.round(db * 10) / 10, n: engine.n, steps: engine.steps }
            setProgress(p => {
              const next = { ...p, kept: { ...p.kept, [L.memory.id]: record } }
              writeSave(next)
              return next
            })
            if (L.memory.finale) setEnding(record)
            else setHeld(record)
          }
        })
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [grow, forgetAt, pruneTo])

  const selectMemory = useCallback(index => {
    setMemIndex(index)
    setProgress(p => {
      const next = { ...p, at: index }
      writeSave(next)
      return next
    })
    setInked(false)
    setTool(MEMORIES[index].needsInk ? 'ink' : 'attend')
    setLens(0)
    setRunning(true)
    loadMemory(index)
  }, [loadMemory])

  const toStage = e => {
    const r = stageRef.current.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * RES, y: ((e.clientY - r.top) / r.height) * RES }
  }

  const paintAttention = (from, to, sign = 1) => {
    const a = attnRef.current
    const r = brush
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2))
    let y0 = RES
    let y1 = 0
    for (let s = 0; s <= steps; s++) {
      const cx = from.x + ((to.x - from.x) * s) / steps
      const cy = from.y + ((to.y - from.y) * s) / steps
      for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(RES, Math.ceil(cy + r)); y++) {
        for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(RES, Math.ceil(cx + r)); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r
          if (d >= 1) continue
          const i = y * RES + x
          const add = 1.2 * (1 - d * d) * sign
          a[i] = Math.max(1, Math.min(ATTN_MAX, a[i] + add))
        }
      }
      y0 = Math.min(y0, Math.floor(cy - r))
      y1 = Math.max(y1, Math.ceil(cy + r))
    }
    engineRef.current?.patchTarget(rgbRef.current, a, y0, y1)
    drawAttention()
  }

  const paintInk = (from, to) => {
    const rgb = rgbRef.current
    const hex = INKS[ink].color
    const col = [1, 3, 5].map(o => parseInt(hex.slice(o, o + 2), 16) / 255)
    const r = Math.max(1.5, brush * 0.45)
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)))
    let y0 = RES
    let y1 = 0
    for (let s = 0; s <= steps; s++) {
      const cx = from.x + ((to.x - from.x) * s) / steps
      const cy = from.y + ((to.y - from.y) * s) / steps
      for (let y = Math.max(0, Math.floor(cy - r - 1)); y < Math.min(RES, Math.ceil(cy + r + 1)); y++) {
        for (let x = Math.max(0, Math.floor(cx - r - 1)); x < Math.min(RES, Math.ceil(cx + r + 1)); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
          const alpha = Math.max(0, Math.min(1, r - d + 0.5))
          if (alpha <= 0) continue
          const i = y * RES + x
          for (let c = 0; c < 3; c++) rgb[i * 3 + c] += (col[c] - rgb[i * 3 + c]) * alpha
        }
      }
      y0 = Math.min(y0, Math.floor(cy - r - 1))
      y1 = Math.max(y1, Math.ceil(cy + r + 1))
    }
    engineRef.current?.patchTarget(rgb, attnRef.current, y0, y1)
    drawThumb()
    if (!inked) setInked(true)
  }

  const applyTool = (from, to, e) => {
    if (tool === 'attend') paintAttention(from, to, e?.altKey || e?.button === 2 ? -1 : 1)
    else if (tool === 'ink') paintInk(from, to)
    else if (tool === 'forget') {
      forgetQueueRef.current.push({ x: to.x, y: to.y, r: brush })
      if (!reduced) {
        const id = ++sproutId.current
        setFlashes(f => [...f.slice(-6), { id, x: to.x, y: to.y, r: brush }])
        setTimeout(() => setFlashes(f => f.filter(x => x.id !== id)), 600)
      }
    }
  }

  const onPointerDown = e => {
    if (status !== 'ok' || phase !== 'play') return
    if (e.target.closest?.('.sr-card, .sr-intro, .sr-fallback, button')) return
    e.preventDefault()
    audioRef.current?.wake()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const p = toStage(e)
    strokeRef.current = { last: p, id: e.pointerId }
    applyTool(p, p, e)
  }
  const onPointerMove = e => {
    const p = toStage(e)
    setCursor(p)
    const s = strokeRef.current
    if (!s || s.id !== e.pointerId) return
    if (tool === 'forget' && Math.hypot(p.x - s.last.x, p.y - s.last.y) < brush * 0.5) return
    applyTool(s.last, p, e)
    s.last = p
  }
  const onPointerUp = e => {
    if (strokeRef.current?.id === e.pointerId) strokeRef.current = null
  }

  const clearAttention = () => {
    attnRef.current = blankAttention()
    engineRef.current?.patchTarget(rgbRef.current, attnRef.current, 0, RES)
    drawAttention()
  }

  const bringPicture = async file => {
    if (!file || !file.type?.startsWith('image/')) return
    const bmp = await createImageBitmap(file)
    const rgb = toRGB(paintImage(bmp))
    bmp.close?.()
    setInked(true)
    loadMemory(memIndex, { rgb })
  }

  const onKeepChange = v => {
    setKeep(v)
    holdRef.current = 0
  }

  // Forgetting is aimed at splat centres, so the forget brush brings the x-ray with it.
  const pickTool = id => {
    setTool(id)
    if (id === 'forget' && lens === 0) setLens(1)
  }

  useEffect(() => {
    const onKey = e => {
      if (e.target?.closest?.('input, textarea, select')) return
      const k = e.key.toLowerCase()
      const live = liveRef.current
      // Keyboard brush: with the stage focused, arrows move it and Enter lowers or lifts it.
      if (e.target === stageRef.current && live.phase === 'play' && status === 'ok') {
        const dirs = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }
        if (dirs[k]) {
          e.preventDefault()
          const step = e.shiftKey ? 12 : 4
          const from = cursor || { x: RES / 2, y: RES / 2 }
          const to = { x: Math.max(0, Math.min(RES, from.x + dirs[k][0] * step)), y: Math.max(0, Math.min(RES, from.y + dirs[k][1] * step)) }
          setCursor(to)
          if (penDown) applyTool(from, to)
          return
        }
        if (k === 'enter') {
          e.preventDefault()
          audioRef.current?.wake()
          const at = cursor || { x: RES / 2, y: RES / 2 }
          if (!cursor) setCursor(at)
          if (!penDown) applyTool(at, at)
          setPenDown(d => !d)
          return
        }
      }
      if (live.phase !== 'play') {
        if (k === 'enter' || k === ' ') { e.preventDefault(); begin() }
        return
      }
      if (k === ' ') { e.preventDefault(); setRunning(r => !r) } else if (['1', '2', '3', '4'].includes(k)) setLens(Number(k) - 1)
      else if (k === 'a') setTool('attend')
      else if (k === 'f') pickTool('forget')
      else if (k === 'i' && live.memory.needsInk) setTool('ink')
      else if (k === '[') setBrush(b => Math.max(3, b - 2))
      else if (k === ']') setBrush(b => Math.min(28, b + 2))
      else if (k === 'r') loadMemory(live.memIndex, { keepAttention: true, rgb: rgbRef.current })
      else if (k === 'm') { audioRef.current?.wake(); setMuted(m => { audioRef.current?.setMuted(!m); return !m }) } else if (live.memory.finale && (k === 'arrowleft' || k === 'arrowdown')) { e.preventDefault(); setKeep(v => Math.max(8, v - 8)) } else if (live.memory.finale && (k === 'arrowright' || k === 'arrowup')) { e.preventDefault(); setKeep(v => Math.min(live.memory.budget, v + 8)) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const begin = () => {
    audioRef.current?.wake()
    setPhase('play')
  }

  const unlocked = unlockedCount(progress.kept)
  const lensInfo = LENSES[lens]
  const tools = TOOLS.filter(t => t.id !== 'ink' || memory.needsInk)
  const toolInfo = TOOLS.find(t => t.id === tool) || TOOLS[0]
  const n = reading?.n ?? 0
  const pips = Array.from({ length: memory.finale ? memory.budget : budget }, (_, i) => i)
  const chart = useMemo(() => {
    if (history.length < 2) return ''
    const lo = 8
    const hi = 40
    return history.map((v, i) => `${((i / (HISTORY - 1)) * 200).toFixed(1)},${(60 - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 60).toFixed(1)}`).join(' ')
  }, [history])
  const goalY = 60 - (((memory.goal ?? 8) - 8) / 32) * 60
  const bytes = ending ? ending.n * 8 * 2 : 0
  const rawBytes = PIXELS * 3

  return (
    <div className={`sr-root ${reduced ? 'is-reduced' : ''}`} data-testid="splat-recall-root" data-psnr={reading ? reading.db.toFixed(2) : ''} data-splats={n} data-steps={reading?.steps ?? 0}>
      <header className="sr-top">
        <div className="sr-nav"><ExperimentNav currentCategory={category?.slug} currentExperiment={experiment?.slug} /></div>
        <div className="sr-title">
          <span className="sr-name">splat.recall()</span>
          <span className="sr-sub">a void cat remembers in gaussians</span>
        </div>
        <nav className="sr-memories" aria-label="Memories">
          {MEMORIES.map((m, i) => (
            <button
              key={m.id} type="button"
              className={`sr-mem ${i === memIndex ? 'is-on' : ''} ${progress.kept[m.id] ? 'is-kept' : ''}`}
              disabled={i >= unlocked}
              onClick={() => selectMemory(i)}
              aria-current={i === memIndex ? 'true' : undefined}
              data-playground-action={`memory-${i}`} data-testid={`sr-memory-${i}`}
            >
              <span className="sr-mem-i">{i + 1}</span>
              <span className="sr-mem-t">{m.title}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="sr-main">
        <section className="sr-stage-wrap">
          <div
            ref={stageRef}
            className={`sr-stage tool-${tool}`}
            data-playground-surface data-testid="sr-stage"
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
            onPointerLeave={() => { if (document.activeElement !== stageRef.current) setCursor(null) }}
            onBlur={() => setPenDown(false)}
            tabIndex={0}
            onContextMenu={e => e.preventDefault()}
            onDragOver={e => { if (memory.needsInk) e.preventDefault() }}
            onDrop={e => { if (!memory.needsInk) return; e.preventDefault(); bringPicture(e.dataTransfer.files?.[0]) }}
            role="application"
            aria-label={`Memory canvas: ${memory.title}. ${toolInfo.tip} With the canvas focused, arrow keys move the brush and Enter puts it down or lifts it.`}
          >
            <canvas ref={canvasRef} className="sr-canvas" />
            <canvas ref={attnCanvasRef} width={RES} height={RES} className={`sr-attn ${tool === 'attend' || lens === 3 ? 'is-on' : ''}`} aria-hidden="true" />
            <svg className="sr-overlay" viewBox={`0 0 ${RES} ${RES}`} aria-hidden="true">
              {memory.keepsakes.map((k, i) => {
                const z = reading?.zones[i]
                return (
                  <g key={k.id} className={`sr-keepsake ${z?.ok ? 'is-ok' : ''}`} data-testid={`sr-keepsake-${k.id}`} data-db={z ? z.db.toFixed(1) : ''}>
                    <circle cx={k.x} cy={k.y} r={k.r} />
                    <text x={k.lx} y={k.ly} textAnchor={k.anchor}>{k.label} {fmtDb(z?.db)}/{k.db}</text>
                  </g>
                )
              })}
              {sprouts.map(s => (
                <g key={s.id} className="sr-sprout">
                  {s.pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3" />)}
                </g>
              ))}
              {flashes.map(f => <circle key={f.id} className="sr-flash" cx={f.x} cy={f.y} r={f.r} />)}
              {cursor && phase === 'play' && (
                <circle className={`sr-cursor is-${tool} ${penDown ? 'is-down' : ''}`} cx={cursor.x} cy={cursor.y} r={tool === 'ink' ? Math.max(1.5, brush * 0.45) : brush} />
              )}
            </svg>
            {status === 'unavailable' || status === 'lost'
              ? (
                <div className="sr-fallback" data-testid="sr-fallback">
                  <img src={`${import.meta.env.BASE_URL}playground/splat-recall/still.jpg`} alt="A cat's eye rebuilt from soft coloured ellipses" />
                  <div className="sr-fallback-card">
                    <strong>{status === 'lost' ? 'the GPU let go of this memory' : 'this browser cannot run the optimizer'}</strong>
                    <p>splat.recall() fits dozens of 2D gaussians to a picture with WebGPU compute shaders, several gradient steps every frame. {status === 'lost' ? 'Reload to try again.' : 'Open it in a browser with WebGPU (recent Chrome, Edge or Safari) to train it yourself.'} Above: a memory it kept on a machine that could.</p>
                    {statusMsg && <small>{statusMsg}</small>}
                  </div>
                </div>
                )
              : null}
            {phase === 'intro' && status !== 'unavailable' && (
              <div className="sr-intro" data-testid="sr-intro">
                <h1>splat.recall()</h1>
                <p>a void cat keeps nothing as pixels. it keeps a few dozen soft ellipses and moves them until they look like what it saw.</p>
                <p className="sr-intro-small">that is Image-GS, 2D gaussian splatting fit by gradient descent, running live on your GPU. you decide what it pays attention to, and what it forgets.</p>
                <button type="button" className="sr-begin" onClick={begin} data-playground-primary data-testid="sr-begin">begin recall</button>
              </div>
            )}
            {held && (
              <div className="sr-card" data-testid="sr-held">
                <strong>kept.</strong>
                <span>{memory.title}: {held.db} dB in {held.n} splats, {held.n * 8} numbers, after {held.steps} steps.</span>
                {memIndex + 1 < MEMORIES.length && (
                  <button type="button" className="sr-btn is-hot" onClick={() => selectMemory(memIndex + 1)} data-testid="sr-next">next memory: {MEMORIES[memIndex + 1].title}</button>
                )}
                <button type="button" className="sr-btn" onClick={() => setHeld(null)} data-testid="sr-stay">stay and look</button>
              </div>
            )}
            {ending && (
              <div className="sr-card is-ending" data-testid="sr-ending">
                <strong>what survives</strong>
                <span>{ending.n} splats. {ending.n * 8} numbers. {bytes.toLocaleString()} bytes at half precision, against {rawBytes.toLocaleString()} bytes of pixels: {Math.round(rawBytes / bytes)}x smaller, {ending.db} dB.</span>
                <span className="sr-ending-line">nothing here was stored as an image. it was argued into place, one gradient at a time, and you chose what it was allowed to forget.</span>
                <button type="button" className="sr-btn" onClick={() => { setEnding(null); onKeepChange(memory.budget) }} data-testid="sr-again">remember more</button>
              </div>
            )}
          </div>
          <p className="sr-lens-tip" aria-live="polite"><b>{lensInfo.label}</b> {lensInfo.tip}</p>
        </section>

        <aside className="sr-ledger" aria-label="Recall ledger">
          <div className="sr-block sr-memory">
            <div className="sr-kicker">memory {memIndex + 1} of {MEMORIES.length}</div>
            <h2>{memory.title}</h2>
            <p>{memory.line}</p>
            <p className="sr-hint">{memory.hint}</p>
          </div>

          <div className="sr-block sr-fidelity">
            <div className="sr-db" data-testid="sr-db">
              <span className="sr-db-v">{fmtDb(reading?.db)}</span>
              <span className="sr-db-u">dB</span>
              <span className="sr-db-goal">{memory.goal == null ? `keep ${memory.keepGoal} or fewer` : `hold ${memory.goal}+`}</span>
            </div>
            <svg className="sr-chart" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
              {memory.goal != null && <line x1="0" x2="200" y1={goalY} y2={goalY} className="sr-chart-goal" />}
              {chart && <polyline points={chart} />}
            </svg>
            <div className="sr-pips" aria-label={`${n} of ${budget} splats placed`} data-testid="sr-pips">
              {pips.map(i => <i key={i} className={`${i < n ? 'is-on' : ''} ${i >= budget ? 'is-cut' : ''}`} />)}
            </div>
            <div className="sr-count">{n} / {budget} splats · {reading?.steps ?? 0} steps · K = {K}</div>
            {memory.keepsakes.length > 0 && (
              <ul className="sr-zones">
                {memory.keepsakes.map((k, i) => {
                  const z = reading?.zones[i]
                  const pct = z ? Math.max(0, Math.min(1, (z.db - 10) / (k.db - 10))) : 0
                  return (
                    <li key={k.id} className={z?.ok ? 'is-ok' : ''}>
                      <span>{k.label}</span>
                      <span className="sr-zone-bar"><i style={{ width: `${pct * 100}%` }} /></span>
                      <span className="sr-zone-v">{fmtDb(z?.db)} / {k.db}</span>
                    </li>
                  )
                })}
              </ul>
            )}
            {memory.finale && (
              <label className="sr-keep">
                <span>keep <b>{keep}</b> splats <small>(goal {memory.keepGoal} or fewer)</small></span>
                <input
                  type="range" min="8" max={memory.budget} step="1" value={keep}
                  onChange={e => onKeepChange(Number(e.target.value))}
                  data-playground-action="keep" data-testid="sr-keep"
                />
              </label>
            )}
          </div>

          <div className="sr-block sr-tools">
            <div className="sr-row" role="group" aria-label="Brush">
              {tools.map(t => (
                <button
                  key={t.id} type="button" className={`sr-btn tool ${tool === t.id ? 'is-on' : ''}`}
                  onClick={() => pickTool(t.id)} aria-pressed={tool === t.id}
                  data-playground-action={`tool-${t.id}`} data-testid={`sr-tool-${t.id}`}
                >{t.label} <kbd>{t.key}</kbd></button>
              ))}
            </div>
            <p className="sr-tool-tip">{toolInfo.tip}</p>
            {tool === 'ink' && (
              <div className="sr-row sr-inks" role="group" aria-label="Ink">
                {INKS.map((c, i) => (
                  <button key={c.id} type="button" className={`sr-ink ${ink === i ? 'is-on' : ''}`} style={{ '--ink': c.color }} onClick={() => setInk(i)} aria-label={c.label} aria-pressed={ink === i} data-testid={`sr-ink-${c.id}`} />
                ))}
              </div>
            )}
            <label className="sr-size">
              <span>brush <kbd>[</kbd><kbd>]</kbd></span>
              <input type="range" min="3" max="28" value={brush} onChange={e => setBrush(Number(e.target.value))} data-testid="sr-brush" />
            </label>
            <div className="sr-row">
              <button type="button" className="sr-btn" onClick={clearAttention} data-testid="sr-clear-attention">clear attention</button>
              {memory.needsInk && (
                <>
                  <button type="button" className="sr-btn" onClick={() => fileRef.current?.click()} data-testid="sr-bring">bring a picture</button>
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => bringPicture(e.target.files?.[0])} />
                </>
              )}
            </div>
          </div>

          <div className="sr-block sr-lenses">
            <div className="sr-row" role="group" aria-label="Lens">
              {LENSES.map((l, i) => (
                <button
                  key={l.id} type="button" className={`sr-btn lens ${lens === i ? 'is-on' : ''}`}
                  onClick={() => setLens(i)} aria-pressed={lens === i}
                  data-playground-action={`lens-${l.id}`} data-testid={`sr-lens-${l.id}`}
                >{l.label} <kbd>{l.key}</kbd></button>
              ))}
            </div>
            <div className="sr-row">
              <button type="button" className={`sr-btn is-hot ${running ? '' : 'is-paused'}`} onClick={() => { audioRef.current?.wake(); setRunning(r => !r) }} aria-pressed={running} data-testid="sr-run">
                {running ? 'pause' : 'recall'} <kbd>space</kbd>
              </button>
              <button type="button" className="sr-btn" onClick={() => loadMemory(memIndex, { keepAttention: true, rgb: rgbRef.current })} data-playground-action="begin-again" data-testid="sr-reset">begin again <kbd>R</kbd></button>
              <button type="button" className={`sr-btn ${muted ? '' : 'is-on'}`} aria-pressed={!muted} onClick={() => { audioRef.current?.wake(); audioRef.current?.setMuted(!muted); setMuted(!muted) }} data-testid="sr-sound">sound <kbd>M</kbd></button>
            </div>
          </div>

          <div className="sr-block sr-reference">
            <canvas ref={thumbRef} width={RES} height={RES} aria-label="What it saw: the target picture" role="img" />
            <ol className="sr-how">
              <li><b>seed</b> half the budget where the picture's gradient is steep</li>
              <li><b>blend</b> each pixel from its {K} strongest splats, normalized</li>
              <li><b>descend</b> eight numbers per splat with Adam, from a hand-derived backward pass</li>
              <li><b>grow</b> new splats where error × your attention is highest</li>
            </ol>
          </div>
          <p className="sr-credit">after Image-GS: Zhang et al., content-adaptive image representation via 2D gaussians, SIGGRAPH 2025. squared loss here, WebGPU compute.</p>
        </aside>
      </main>
    </div>
  )
}
