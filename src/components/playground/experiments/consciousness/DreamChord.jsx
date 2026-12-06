import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ExperimentNav from '../../ExperimentNav'
import { createGpuEngine, createCpuEngine, schedule, lrAt, EXTENT } from './dream/engine'
import { DREAMS, EAR, makeMask, paintDream, paintWord, paintStroke, sampleMask, ghostGrid } from './dream/dreams'
import { sampleTimes, rng, DEFAULTS } from './dream/net'
import { seedPaths, field } from './dream/lens'
import { createDreamAudio } from './dream/audio'
import './DreamChord.css'

const SAVE_KEY = 'dream-chord-v1'
const STEP_CHOICES = [1, 2, 4, 16]
const MIX_CHOICES = [0, 0.25, 0.5, 0.75]
const BREATH_MS = 2600
const HISTORY = 90
const AMBIENT = [{ x: -1.1, y: -0.9 }, { x: 1.15, y: -0.35 }, { x: 0.4, y: 1.2 }]
const PLANE = 150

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
    /* storage refused: the dreams live only in this tab */
  }
}
const unlocked = kept => {
  let n = 1
  for (let i = 0; i < DREAMS.length - 1; i++) {
    if (kept[DREAMS[i].id]) n = i + 2
    else break
  }
  return n
}
const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const pct = v => (v == null ? '--' : `${Math.round(v * 100)}`)
const coarse = () => window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 720

/** Thin a one-step batch into a small keepsake: 900 points at 2 decimals. */
const keepsake = samples => {
  const out = []
  const n = Math.min(900, samples.length / 2)
  for (let i = 0; i < n; i++) out.push(Math.round(samples[i * 2] * 100), Math.round(samples[i * 2 + 1] * 100))
  return out
}

function Thumb ({ points, label }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')
    const s = c.width
    ctx.fillStyle = '#120b18'
    ctx.fillRect(0, 0, s, s)
    ctx.fillStyle = 'rgba(250, 196, 120, 0.75)'
    for (let i = 0; i < points.length; i += 2) {
      const x = (points[i] / 100 / EXTENT * 0.5 + 0.5) * s
      const y = (points[i + 1] / 100 / EXTENT * 0.5 + 0.5) * s
      ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2)
    }
  }, [points])
  return (
    <figure className="dc-thumb">
      <canvas ref={ref} width="132" height="132" aria-hidden="true" />
      <figcaption>{label}</figcaption>
    </figure>
  )
}

export default function DreamChord ({ category, experiment }) {
  const saved = useMemo(loadSave, [])
  const [progress, setProgress] = useState(saved)
  const [dreamIdx, setDreamIdx] = useState(() => Math.max(0, Math.min(saved.at, unlocked(saved.kept) - 1)))
  const [phase, setPhase] = useState('intro')
  const [backend, setBackend] = useState(() => (navigator.gpu ? 'gpu' : 'cpu'))
  const [status, setStatus] = useState('loading')
  const [gpuNote, setGpuNote] = useState('')
  const [mode, setMode] = useState('mean')
  const [jumps, setJumps] = useState(1)
  const [mix, setMix] = useState(DEFAULTS.mix)
  const [lens, setLens] = useState({ paths: true, field: false, ghost: true })
  const [tool, setTool] = useState('seed')
  const [running, setRunning] = useState(true)
  const [muted, setMuted] = useState(false)
  const [fidelity, setFidelity] = useState(null)
  const [history, setHistory] = useState([])
  const [steps, setSteps] = useState(0)
  const [tasks, setTasks] = useState({})
  const [word, setWord] = useState('')
  const [breath, setBreath] = useState(null)
  const [rt, setRt] = useState({ r: 0, t: 1 })
  const [brush, setBrush] = useState(0.09)
  const [landing, setLanding] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [flash, setFlash] = useState(null)
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

  const dream = DREAMS[dreamIdx]
  const kept = progress.kept
  const isKept = Boolean(kept[dream.id])
  const free = Object.keys(kept).length >= DREAMS.length

  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const overlayRef = useRef(null)
  const engineRef = useRef(null)
  const audioRef = useRef(null)
  const masksRef = useRef({})
  const seedRef = useRef({ x: 0.55, y: -0.25 })
  const paramsRef = useRef(null)
  const lensRef = useRef({ paths: null, arrows: null })
  const sinceRef = useRef(0)
  const fidRef = useRef({ ema: null, held: 0 })
  const strokeRef = useRef(null)
  const lastSampleRef = useRef(0)
  const metricSamplesRef = useRef(null)
  const sizeRef = useRef({ w: 1, h: 1, css: 1 })
  const liveRef = useRef({})
  liveRef.current = { mode, jumps, mix, lens, tool, running, breath, rt, reduced, phase, dream, dreamIdx, tasks, isKept, brush, cursor, landing }

  const timePoints = useMemo(() => {
    const rand = rng(31)
    const o = { ...DEFAULTS, mix }
    return Array.from({ length: 140 }, () => sampleTimes(rand, o))
  }, [mix])

  // ---- environment ------------------------------------------------------
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return undefined
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    audioRef.current = createDreamAudio()
    return () => audioRef.current?.destroy()
  }, [])
  useEffect(() => { audioRef.current?.setMuted(muted) }, [muted])

  // ---- dreams -------------------------------------------------------------
  const maskFor = useCallback(idx => {
    const id = DREAMS[idx].id
    if (!masksRef.current[id]) {
      const c = makeMask()
      paintDream(c.getContext('2d', { willReadFrequently: true }), id)
      masksRef.current[id] = c
    }
    return masksRef.current[id]
  }, [])

  const upload = useCallback((idx, resetClock = true) => {
    const e = engineRef.current
    if (!e) return 0
    const m = maskFor(idx)
    const s = sampleMask(m.getContext('2d', { willReadFrequently: true }), 3 + idx)
    e.setData(s.points, s.count, ghostGrid(m))
    if (resetClock) {
      sinceRef.current = e.steps
      fidRef.current = { ema: null, held: 0 }
    }
    return s.area
  }, [maskFor])

  // ---- engine -------------------------------------------------------------
  useEffect(() => {
    let cancelled = false
    let eng = null
    setStatus('loading')
    const boot = async () => {
      const canvas = canvasRef.current
      if (!canvas) return
      const small = coarse()
      if (backend === 'gpu') {
        try {
          eng = await createGpuEngine(canvas, {
            batch: small ? 512 : 1024,
            dreamN: small ? 4096 : 8192,
            onLost: msg => { setGpuNote(msg); setBackend('cpu') }
          })
        } catch (err) {
          if (!cancelled) { setGpuNote(err?.message || 'WebGPU failed to start.'); setBackend('cpu') }
          return
        }
      } else {
        eng = createCpuEngine(canvas)
      }
      if (cancelled) { eng.destroy(); return }
      engineRef.current = eng
      const { w, h } = sizeRef.current
      eng.resize(w, h)
      upload(liveRef.current.dreamIdx)
      setStatus(backend)
    }
    boot()
    return () => {
      cancelled = true
      engineRef.current?.destroy()
      engineRef.current = null
      paramsRef.current = null
    }
  }, [backend, upload])

  // size the canvases to the stage
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return undefined
    const fit = () => {
      const r = stage.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(r.width * dpr))
      const h = Math.max(1, Math.round(r.height * dpr))
      sizeRef.current = { w, h, css: r.width }
      engineRef.current?.resize(w, h)
      const o = overlayRef.current
      if (o && (o.width !== w || o.height !== h)) { o.width = w; o.height = h }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [backend])

  // switching dreams repaints the data; the weights carry over, so the old
  // dream visibly unlearns into the new one
  useEffect(() => {
    if (status === 'loading') return
    upload(dreamIdx)
    setFidelity(null)
    setHistory([])
    setTasks({})
    setLanding(null)
    setTool(DREAMS[dreamIdx].needs === 'own' ? 'paint' : 'seed')
    if (DREAMS[dreamIdx].needs === 'ear') seedRef.current = { x: 0.6, y: 0.9 }
  }, [dreamIdx, status, upload])

  // ---- lens (CPU, from read-back EMA weights) ------------------------------
  const recomputeLens = useCallback(() => {
    const p = paramsRef.current
    if (!p) return
    const L = liveRef.current
    const seeds = [seedRef.current, ...(L.lens.paths ? AMBIENT : [])]
    const paths = seedPaths(p, seeds)
    lensRef.current.paths = paths
    lensRef.current.arrows = L.lens.field ? field(p, L.rt.r, L.rt.t) : null
    const land = paths[0].land
    setLanding(prev => (prev && Math.abs(prev.x - land.x) < 0.004 && Math.abs(prev.y - land.y) < 0.004 ? prev : { x: land.x, y: land.y }))
    if (L.dream.needs === 'ear' && !L.tasks.ear && L.phase !== 'intro') {
      if (Math.hypot(land.x - EAR.x, land.y - EAR.y) < EAR.r) {
        setTasks(t => ({ ...t, ear: true }))
        setFlash({ x: land.x, y: land.y, at: performance.now(), label: 'it lands in the ear' })
        audioRef.current?.tick(1.5)
      }
    }
  }, [])

  useEffect(() => { recomputeLens() }, [lens, rt, recomputeLens])

  // ---- fidelity and keeping -----------------------------------------------
  const keep = useCallback(() => {
    const L = liveRef.current
    const pts = metricSamplesRef.current
    const id = L.dream.id
    setProgress(prev => {
      const next = { kept: { ...prev.kept, [id]: pts ? keepsake(pts) : [] }, at: L.dreamIdx }
      writeSave(next)
      return next
    })
    audioRef.current?.keep()
    setPhase(Object.keys(kept).length + 1 >= DREAMS.length && !kept[id] ? 'ending' : 'kept')
  }, [kept])

  const onMetric = useCallback(m => {
    if (!m) return
    const L = liveRef.current
    const e = engineRef.current
    if (!e || e.nData === 0) return
    metricSamplesRef.current = m.samples
    const f = fidRef.current
    f.ema = f.ema == null ? m.fidelity : f.ema * 0.6 + m.fidelity * 0.4
    setFidelity(f.ema)
    setHistory(h => [...h.slice(-(HISTORY - 1)), f.ema])
    audioRef.current?.setFidelity(f.ema)
    const since = e.steps - sinceRef.current
    const need = L.dream.needs
    const taskDone = need === 'compare' ? L.tasks.compare : need === 'ear' ? L.tasks.ear : L.tasks.own
    if (f.ema >= L.dream.keepAt && since > L.dream.minSteps) f.held++
    else f.held = 0
    if (L.phase === 'play' && !L.isKept && taskDone && f.held >= 3) keep()
  }, [keep])

  // the compare task: look at the instant one-step dream for a moment
  useEffect(() => {
    if (dream.needs !== 'compare' || tasks.compare || phase !== 'play') return undefined
    if (!(mode === 'instant' && jumps === 1)) return undefined
    const id = setTimeout(() => setTasks(t => ({ ...t, compare: true })), 1400)
    return () => clearTimeout(id)
  }, [dream, tasks.compare, mode, jumps, phase])

  // ---- main loop ------------------------------------------------------------
  useEffect(() => {
    if (status === 'loading') return undefined
    let raf = 0
    let perFrame = status === 'gpu' ? 4 : 1
    let lastMetric = 0
    let lastParams = 0
    let lastSteps = 0
    const loop = now => {
      raf = requestAnimationFrame(loop)
      const e = engineRef.current
      if (!e) return
      const L = liveRef.current
      if (e.kind === 'gpu' && e.inflight > 1) { drawOverlay(now); return }
      if (e.kind === 'gpu' && e.gpuMs != null) {
        if (e.gpuMs < 11 && perFrame < 12) perFrame++
        else if (e.gpuMs > 16 && perFrame > 1) perFrame--
      }
      const since = e.steps - sinceRef.current
      e.setOpts({ lr: lrAt(since), mix: L.mix })
      let plan
      let decay = 0.9
      if (L.breath) {
        const k = Math.min(1, (now - L.breath.start) / BREATH_MS)
        const s = 1 - ease(k)
        if (L.mode === 'mean') plan = [{ r: s, t: 1, dt: 1 - s }]
        else {
          const n = Math.max(1, Math.ceil(16 * (1 - s)))
          const dt = (1 - s) / n
          plan = Array.from({ length: n }, (_, i) => ({ r: 1 - i * dt, t: 1 - i * dt, dt }))
        }
        decay = 0.5
        L.breath.s = s
        L.breath.nfe = plan.length
        if (k >= 1 && now - L.breath.start > BREATH_MS + 600) setBreath(null)
      } else {
        plan = schedule(L.jumps, L.mode)
        if (L.reduced) decay = 0.7
      }
      const n = Math.max(512, Math.floor(e.dreamN / plan.length))
      const accum = (1 - 0.86) / (1 - decay)
      const out = e.frame({
        train: L.running ? perFrame : 0,
        dream: { jumps: plan, n, decay, gain: 0.075 * (16384 / n) / accum, ghost: L.lens.ghost ? 0.55 : 0, time: (now % 10000) / 1000, glow: 1 },
        metric: now - lastMetric > 380,
        readParams: now - lastParams > 220
      })
      if (out.metric) { lastMetric = now; out.metric.then(onMetric) }
      if (out.params) {
        lastParams = now
        out.params.then(p => { if (p) { paramsRef.current = p; recomputeLens() } })
      }
      if (now - lastSteps > 250) { lastSteps = now; setSteps(e.steps) }
      drawOverlay(now)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
    // drawOverlay reads refs only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, onMetric, recomputeLens])

  // ---- overlay ----------------------------------------------------------------
  const drawOverlay = now => {
    const c = overlayRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    const { w, h } = sizeRef.current
    ctx.clearRect(0, 0, w, h)
    const L = liveRef.current
    const s = w / (2 * EXTENT)
    const X = p => (p.x + EXTENT) * s
    const Y = p => (p.y + EXTENT) * s
    const px = w / 600
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const arrows = lensRef.current.arrows
    if (L.lens.field && arrows) {
      ctx.strokeStyle = 'rgba(185, 170, 255, 0.5)'
      ctx.fillStyle = 'rgba(185, 170, 255, 0.8)'
      ctx.lineWidth = 1.1 * px
      arrows.forEach(a => {
        const x0 = X(a), y0 = Y(a)
        const x1 = X({ x: a.x + a.dx, y: a.y + a.dy }), y1 = Y({ x: a.x + a.dx, y: a.y + a.dy })
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
        ctx.beginPath(); ctx.arc(x1, y1, 1.8 * px, 0, Math.PI * 2); ctx.fill()
      })
    }

    if (L.dream.needs === 'ear' && !L.tasks.ear && L.phase === 'play') {
      ctx.save()
      ctx.setLineDash([5 * px, 5 * px])
      ctx.lineDashOffset = L.reduced ? 0 : -now / 60
      ctx.strokeStyle = 'rgba(255, 236, 200, 0.85)'
      ctx.lineWidth = 1.5 * px
      ctx.beginPath(); ctx.arc(X(EAR), Y(EAR), EAR.r * s, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()
      ctx.fillStyle = 'rgba(255, 236, 200, 0.9)'
      ctx.font = `${12 * px}px ui-monospace, Menlo, monospace`
      ctx.fillText('land here', X(EAR) + EAR.r * s + 6 * px, Y(EAR) + 4 * px)
    }

    const paths = lensRef.current.paths
    const showSeed = L.tool === 'seed' || L.lens.paths
    if (paths && showSeed) {
      paths.forEach((p, i) => {
        if (i > 0 && !L.lens.paths) return
        const main = i === 0
        const a = main ? 1 : 0.55
        if (L.lens.paths) {
          // the old way: small instant steps along the tangent
          ctx.strokeStyle = `rgba(255, 98, 64, ${0.9 * a})`
          ctx.lineWidth = 1.6 * px
          ctx.beginPath()
          p.curve.forEach((q, j) => (j ? ctx.lineTo(X(q), Y(q)) : ctx.moveTo(X(q), Y(q))))
          ctx.stroke()
          ctx.fillStyle = `rgba(255, 98, 64, ${0.9 * a})`
          p.curve.forEach(q => { ctx.beginPath(); ctx.arc(X(q), Y(q), 1.6 * px, 0, Math.PI * 2); ctx.fill() })
          // the mean flow's own trajectory, every point one evaluation from e
          ctx.strokeStyle = `rgba(250, 200, 120, ${0.8 * a})`
          ctx.lineWidth = 1 * px
          ctx.setLineDash([2 * px, 3 * px])
          ctx.beginPath()
          p.mean.forEach((q, j) => (j ? ctx.lineTo(X(q), Y(q)) : ctx.moveTo(X(q), Y(q))))
          ctx.stroke()
          ctx.setLineDash([])
        }
        // the chord: one jump, x = e - u(e, 0, 1)
        ctx.strokeStyle = `rgba(255, 248, 232, ${0.95 * a})`
        ctx.lineWidth = (main ? 2.2 : 1.4) * px
        ctx.beginPath(); ctx.moveTo(X(p.e), Y(p.e)); ctx.lineTo(X(p.land), Y(p.land)); ctx.stroke()
        ctx.beginPath(); ctx.arc(X(p.e), Y(p.e), (main ? 7 : 4.5) * px, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(255, 248, 232, ${a})`
        ctx.lineWidth = 1.5 * px
        ctx.stroke()
        ctx.fillStyle = `rgba(255, 248, 232, ${a})`
        ctx.beginPath(); ctx.arc(X(p.land), Y(p.land), (main ? 4.5 : 3) * px, 0, Math.PI * 2); ctx.fill()
        if (main) {
          ctx.font = `italic ${14 * px}px Georgia, serif`
          ctx.fillText('e', X(p.e) + 10 * px, Y(p.e) - 8 * px)
          ctx.fillText('x', X(p.land) + 8 * px, Y(p.land) - 6 * px)
        }
      })
    }

    if ((L.tool === 'paint' || L.tool === 'erase') && L.cursor) {
      ctx.strokeStyle = L.tool === 'erase' ? 'rgba(255, 98, 64, 0.9)' : 'rgba(185, 170, 255, 0.9)'
      ctx.lineWidth = 1.5 * px
      ctx.beginPath(); ctx.arc(X(L.cursor), Y(L.cursor), (L.brush / 2) * s, 0, Math.PI * 2); ctx.stroke()
    }
  }

  // ---- input -----------------------------------------------------------------
  const toWorld = (cx, cy) => {
    const r = stageRef.current.getBoundingClientRect()
    return { x: ((cx - r.left) / r.width * 2 - 1) * EXTENT, y: ((cy - r.top) / r.height * 2 - 1) * EXTENT }
  }

  const wake = () => {
    audioRef.current?.start()
    if (phase === 'intro') setPhase('play')
  }

  const moveSeed = p => {
    seedRef.current = { x: Math.max(-EXTENT, Math.min(EXTENT, p.x)), y: Math.max(-EXTENT, Math.min(EXTENT, p.y)) }
    recomputeLens()
  }

  const commitMask = () => {
    const area = upload(dreamIdx, true)
    if (dream.needs === 'own' && area > 0.006) setTasks(t => ({ ...t, own: true }))
  }

  const onPointerDown = ev => {
    // cards and their buttons sit inside the stage: leave their clicks alone
    if (ev.target.closest?.('button, input, a, .dc-card')) return
    wake()
    const p = toWorld(ev.clientX, ev.clientY)
    ev.currentTarget.setPointerCapture?.(ev.pointerId)
    if (tool === 'seed') {
      moveSeed(p)
      strokeRef.current = { kind: 'seed' }
    } else {
      const m = maskFor(dreamIdx).getContext('2d', { willReadFrequently: true })
      paintStroke(m, p, p, brush, tool === 'erase')
      strokeRef.current = { kind: 'paint', last: p }
      lastSampleRef.current = performance.now()
    }
  }
  const onPointerMove = ev => {
    const p = toWorld(ev.clientX, ev.clientY)
    if (tool !== 'seed') setCursor(p)
    const st = strokeRef.current
    if (!st) return
    if (st.kind === 'seed') moveSeed(p)
    else {
      const m = maskFor(dreamIdx).getContext('2d', { willReadFrequently: true })
      paintStroke(m, st.last, p, brush, tool === 'erase')
      st.last = p
      if (performance.now() - lastSampleRef.current > 180) {
        lastSampleRef.current = performance.now()
        commitMask()
      }
    }
  }
  const onPointerUp = () => {
    const st = strokeRef.current
    strokeRef.current = null
    if (!st) return
    if (st.kind === 'seed') audioRef.current?.tick(1)
    else commitMask()
  }

  const submitWord = ev => {
    ev.preventDefault()
    wake()
    const text = word.trim()
    if (!text) return
    const m = maskFor(dreamIdx).getContext('2d', { willReadFrequently: true })
    paintWord(m, text)
    commitMask()
    audioRef.current?.tick(0.75)
  }

  const clearMask = () => {
    const m = maskFor(dreamIdx).getContext('2d', { willReadFrequently: true })
    if (dream.needs === 'own') m.clearRect(0, 0, m.canvas.width, m.canvas.height)
    else paintDream(m, dream.id)
    upload(dreamIdx, true)
  }

  const startBreath = useCallback(() => {
    if (liveRef.current.reduced) return
    audioRef.current?.start()
    audioRef.current?.breath(BREATH_MS / 1000)
    setBreath({ start: performance.now(), s: 1, nfe: 1 })
  }, [])

  const forget = () => {
    engineRef.current?.resetWeights(Math.floor(Math.random() * 1e6))
    engineRef.current?.clearDream()
    sinceRef.current = engineRef.current?.steps ?? 0
    fidRef.current = { ema: null, held: 0 }
    setHistory([])
    setFidelity(null)
  }

  const selectDream = idx => {
    if (idx >= unlocked(kept) && !free) return
    setDreamIdx(idx)
    setPhase('play')
    setProgress(prev => { const next = { ...prev, at: idx }; writeSave(next); return next })
  }

  const toggleLens = k => setLens(l => ({ ...l, [k]: !l[k] }))

  // keyboard
  useEffect(() => {
    const onKey = ev => {
      const tag = ev.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || ev.metaKey || ev.ctrlKey || ev.altKey) return
      const k = ev.key.toLowerCase()
      const step = ev.shiftKey ? 0.15 : 0.05
      if (['1', '2', '3', '4'].includes(k)) { setJumps(STEP_CHOICES[Number(k) - 1]); wake() } else if (k === 'c') setMode(m => (m === 'mean' ? 'instant' : 'mean'))
      else if (k === 'b') startBreath()
      else if (k === 'p') toggleLens('paths')
      else if (k === 'f') toggleLens('field')
      else if (k === 'g') toggleLens('ghost')
      else if (k === 's') setTool('seed')
      else if (k === 'd') setTool('paint')
      else if (k === 'e') setTool('erase')
      else if (k === 'm') setMuted(v => !v)
      else if (k === ' ' && tag !== 'BUTTON') { ev.preventDefault(); setRunning(v => !v) } else if (k.startsWith('arrow')) {
        ev.preventDefault()
        wake()
        const s = seedRef.current
        const d = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[k]
        setTool('seed')
        moveSeed({ x: s.x + d[0], y: s.y + d[1] })
      } else return
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // ---- time plane -----------------------------------------------------------
  const planeXY = (r, t) => ({ x: 14 + r * (PLANE - 24), y: PLANE - 14 - t * (PLANE - 24) })
  const dialPoints = useMemo(() => schedule(jumps, mode).map(j => ({ r: j.r, t: j.t })), [jumps, mode])
  const onPlane = ev => {
    const svg = ev.currentTarget
    const b = svg.getBoundingClientRect()
    const x = (ev.clientX - b.left) / b.width * PLANE
    const y = (ev.clientY - b.top) / b.height * PLANE
    let r = Math.max(0, Math.min(1, (x - 14) / (PLANE - 24)))
    let t = Math.max(0, Math.min(1, (PLANE - 14 - y) / (PLANE - 24)))
    if (r > t) { const m = (r + t) / 2; r = m; t = m }
    setRt({ r, t })
    setLens(l => (l.field ? l : { ...l, field: true }))
    wake()
  }
  const onPlaneKey = ev => {
    const d = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[ev.key]
    if (!d) return
    ev.preventDefault()
    ev.stopPropagation()
    setRt(({ r, t }) => {
      let nr = Math.max(0, Math.min(1, r + d[0]))
      const nt = Math.max(0, Math.min(1, t + d[1]))
      if (nr > nt) nr = nt
      return { r: nr, t: nt }
    })
    setLens(l => (l.field ? l : { ...l, field: true }))
  }

  const need = dream.needs
  const taskOk = need === 'compare' ? tasks.compare : need === 'ear' ? tasks.ear : tasks.own
  const fidOk = fidelity != null && fidelity >= dream.keepAt
  const nfe = breath ? (breath.nfe || 1) : jumps
  const spark = history.length > 1
    ? history.map((v, i) => `${(i / (HISTORY - 1)) * 200},${40 - v * 38}`).join(' ')
    : ''
  const flashOn = flash && performance.now() - flash.at < 2200
  useEffect(() => {
    if (!flash) return undefined
    const id = setTimeout(() => setFlash(null), 2200)
    return () => clearTimeout(id)
  }, [flash])

  return (
    <div className={`dc-root ${reduced ? 'is-reduced' : ''}`} data-testid="dream-chord-root" data-fidelity={fidelity != null ? fidelity.toFixed(3) : ''} data-steps={steps} data-backend={status}>
      <header className="dc-head">
        <div className="dc-nav"><ExperimentNav currentCategory={category?.slug} currentExperiment={experiment?.slug} /></div>
        <h1 className="dc-title">dream<span>.</span>chord()</h1>
        <ol className="dc-dreams" aria-label="dreams">
          {DREAMS.map((d, i) => {
            const open = i < unlocked(kept) || free
            return (
              <li key={d.id}>
                <button
                  type="button"
                  className={`dc-dream ${i === dreamIdx ? 'is-on' : ''} ${kept[d.id] ? 'is-kept' : ''}`}
                  onClick={() => selectDream(i)}
                  disabled={!open}
                  aria-current={i === dreamIdx ? 'step' : undefined}
                  data-playground-action={`dream-${d.id}`}
                  data-testid={`dc-dream-${d.id}`}
                >
                  <span className="dc-num">{['i', 'ii', 'iii'][i]}</span>
                  <span className="dc-dname">{open ? d.title : 'unopened'}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </header>

      <main className="dc-main">
        <section className="dc-stage-wrap" aria-label="the dream">
          <div
            ref={stageRef}
            className={`dc-stage tool-${tool}`}
            tabIndex={0}
            role="application"
            aria-label="Dream plane. Drag to move the noise seed, or paint the dream with the brush tools. Arrow keys move the seed."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={() => setCursor(null)}
            data-playground-surface
            data-testid="dc-stage"
          >
            <canvas key={backend} ref={canvasRef} className="dc-canvas" aria-hidden="true" />
            <canvas ref={overlayRef} className="dc-overlay" aria-hidden="true" />
            <div className="dc-corner dc-tl" aria-live="polite">
              {breath
                ? <span>breath s = {(breath.s ?? 1).toFixed(2)} · evaluations this frame <b>{nfe}</b></span>
                : <span>{mode === 'mean' ? 'chord' : 'tangent'} · {jumps} {jumps === 1 ? 'jump' : 'jumps'} · nfe <b>{nfe}</b></span>}
            </div>
            <div className="dc-corner dc-tr" data-testid="dc-truth-corner">truth <b>{pct(fidelity)}%</b> / {Math.round(dream.keepAt * 100)}</div>
            <div className="dc-corner dc-br">
              {landing && (tool === 'seed' || lens.paths)
                ? <span>e → x = e − u(e, 0, 1) = ({landing.x.toFixed(2)}, {landing.y.toFixed(2)})</span>
                : <span>{status === 'cpu' ? 'cpu' : 'webgpu'} · {steps.toLocaleString()} steps</span>}
            </div>
            {flashOn && <div className="dc-flash" style={{ left: `${(flash.x / EXTENT * 0.5 + 0.5) * 100}%`, top: `${(flash.y / EXTENT * 0.5 + 0.5) * 100}%` }}>{flash.label}</div>}
            {!running && <div className="dc-paused">training paused · space</div>}
            {status === 'loading' && <div className="dc-loading" role="status">waking the gpu</div>}

            {phase === 'intro' && (
              <div className="dc-card dc-intro" data-testid="dc-intro">
                <p className="dc-kicker">a void that dreams in one jump</p>
                <h2>it is learning right now, on your {status === 'cpu' ? 'cpu' : 'gpu'}</h2>
                <p className="dc-why">Diffusion and flow models dream by walking from noise to a picture in dozens of small steps along a curved path. <em>MeanFlow</em> (Geng, Deng, Bai, Kolter &amp; He, 2025) trains a network on the <b>average</b> velocity over any stretch of that path: the chord, not the tangent. Then one jump is enough.</p>
                <p className="dc-how">The network here is 41,602 weights, trained from nothing while you watch. Its training target needs one forward-mode derivative, a JVP, every step.</p>
                <button type="button" className="dc-btn is-hot" onClick={() => { wake(); setPhase('play') }} data-playground-primary data-testid="dc-begin">enter the dream</button>
              </div>
            )}
            {phase === 'kept' && (
              <div className="dc-card" data-testid="dc-kept">
                <p className="dc-kicker">kept in one jump</p>
                <h2>{dream.title}</h2>
                <p>{dreamIdx === 0 ? 'The tangent alone, in one step, can only reach the average of everything: one smear between two eyes. The chord gets both.' : 'Every seed of noise has one place it lands. Move a seed a hair and the landing moves a hair. The map is continuous, which is why thin threads hang between separate islands.'}</p>
                {dreamIdx + 1 < DREAMS.length && <button type="button" className="dc-btn is-hot" onClick={() => selectDream(dreamIdx + 1)} data-testid="dc-next">next: {DREAMS[dreamIdx + 1].title}</button>}
                <button type="button" className="dc-btn" onClick={() => setPhase('play')} data-testid="dc-stay">stay with this one</button>
              </div>
            )}
            {phase === 'ending' && (
              <div className="dc-card is-ending" data-testid="dc-ending">
                <p className="dc-kicker">three dreams · one network evaluation each</p>
                <div className="dc-thumbs">
                  {DREAMS.map(d => <Thumb key={d.id} points={kept[d.id] || []} label={d.title} />)}
                </div>
                <p>A noise point went in, an average velocity came out, and the dream was one subtraction away. Same weights, retrained three times. Nothing was stored but the way to jump.</p>
                <button type="button" className="dc-btn is-hot" onClick={() => setPhase('play')} data-testid="dc-free">keep dreaming</button>
              </div>
            )}
          </div>
          {status === 'cpu' && (
            <p className="dc-fallback" data-testid="dc-fallback">
              No WebGPU here{gpuNote ? ` (${gpuNote.slice(0, 80)})` : ''}, so the void trains on your CPU: 48 samples a step instead of 1,024. The dream forms, slowly. A browser with WebGPU shows the full piece.
            </p>
          )}
        </section>

        <aside className="dc-panel" aria-label="instruments">
          <div className="dc-plate dc-story">
            <p className="dc-kicker">dream {['i', 'ii', 'iii'][dreamIdx]}{isKept ? ' · kept' : ''}</p>
            <h2>{dream.title}</h2>
            <p className="dc-line">{dream.line}</p>
            <ul className="dc-tasks">
              <li className={taskOk ? 'is-done' : ''} data-testid="dc-task">{dream.task}</li>
              <li className={fidOk ? 'is-done' : ''}>hold one-step truth above {Math.round(dream.keepAt * 100)}%</li>
            </ul>
            {need === 'own' && (
              <form className="dc-word" onSubmit={submitWord}>
                <label htmlFor="dc-word-input">a word to dream</label>
                <div className="dc-word-row">
                  <input id="dc-word-input" value={word} maxLength={12} onChange={e => setWord(e.target.value)} placeholder="meow" autoComplete="off" data-testid="dc-word" />
                  <button type="submit" className="dc-btn" data-playground-action="word" data-testid="dc-word-go">feed it</button>
                </div>
              </form>
            )}
          </div>

          <div className="dc-plate dc-truth" data-testid="dc-truth">
            <div className="dc-truth-row">
              <span className="dc-big">{pct(fidelity)}<small>%</small></span>
              <span className="dc-cap">one-step truth<br /><small>sliced Wasserstein, 2048 jumps vs the dream</small></span>
            </div>
            <svg viewBox="0 0 200 42" className="dc-spark" aria-hidden="true">
              <line x1="0" x2="200" y1={40 - dream.keepAt * 38} y2={40 - dream.keepAt * 38} className="dc-spark-keep" />
              {spark && <polyline points={spark} />}
            </svg>
          </div>

          <div className="dc-plate dc-dial">
            <p className="dc-kicker">sampler</p>
            <div className="dc-seg" role="radiogroup" aria-label="how to move">
              <button type="button" role="radio" aria-checked={mode === 'mean'} className={mode === 'mean' ? 'is-on' : ''} onClick={() => { setMode('mean'); wake() }} data-playground-action="mode-mean" data-testid="dc-mode-mean">chord <small>average u(z,r,t)</small></button>
              <button type="button" role="radio" aria-checked={mode === 'instant'} className={`is-warm ${mode === 'instant' ? 'is-on' : ''}`} onClick={() => { setMode('instant'); wake() }} data-playground-action="mode-instant" data-testid="dc-mode-instant">tangent <small>instant v(z,t)</small></button>
            </div>
            <div className="dc-steps" role="radiogroup" aria-label="jumps from noise to dream">
              {STEP_CHOICES.map((k, i) => (
                <button key={k} type="button" role="radio" aria-checked={jumps === k} className={jumps === k ? 'is-on' : ''} onClick={() => { setJumps(k); wake() }} data-playground-action={`steps-${k}`} data-testid={`dc-steps-${k}`}>
                  {k}<small>{i + 1}</small>
                </button>
              ))}
            </div>
            <button type="button" className="dc-btn dc-breathe" onClick={startBreath} disabled={reduced || Boolean(breath)} data-playground-action="breathe" data-testid="dc-breathe">
              {reduced ? 'breath off (reduced motion)' : 'breathe: noise → dream (B)'}
            </button>
          </div>

          <div className="dc-plate dc-plane-plate">
            <p className="dc-kicker">time plane: where training asks</p>
            <div className="dc-plane-row">
              <svg
                viewBox={`0 0 ${PLANE} ${PLANE}`}
                className="dc-plane"
                onPointerDown={onPlane}
                onKeyDown={onPlaneKey}
                tabIndex={0}
                role="slider"
                aria-label={`Field lens time pair: r ${rt.r.toFixed(2)}, t ${rt.t.toFixed(2)}. Arrow keys move it.`}
                aria-valuenow={Math.round(rt.t * 100)}
                data-testid="dc-plane"
              >
                <polygon points={[planeXY(0, 0), planeXY(0, 1), planeXY(1, 1)].map(p => `${p.x},${p.y}`).join(' ')} className="dc-tri" />
                <line {...{ x1: planeXY(0, 0).x, y1: planeXY(0, 0).y, x2: planeXY(1, 1).x, y2: planeXY(1, 1).y }} className="dc-diag" />
                {timePoints.map(([r, t], i) => {
                  const p = planeXY(r, t)
                  return <circle key={i} cx={p.x} cy={p.y} r={1.6} className={r === t ? 'dc-tp is-fm' : 'dc-tp'} />
                })}
                {dialPoints.map((d, i) => { const p = planeXY(d.r, d.t); return <circle key={`d${i}`} cx={p.x} cy={p.y} r={4.5} className="dc-dialpt" /> })}
                {lens.field && (() => { const p = planeXY(rt.r, rt.t); return <circle cx={p.x} cy={p.y} r={6} className="dc-rt" /> })()}
                <text x={planeXY(0, 1).x + 4} y={planeXY(0, 1).y - 2} className="dc-plane-label">one jump</text>
                <text x={planeXY(0.52, 0.42).x} y={planeXY(0.52, 0.42).y} className="dc-plane-label is-fm">r = t</text>
                <text x={PLANE / 2} y={PLANE - 2} className="dc-plane-axis">r →</text>
                <text x={2} y={PLANE / 2} className="dc-plane-axis" transform={`rotate(-90 6 ${PLANE / 2})`}>t →</text>
              </svg>
              <div className="dc-mix">
                <span className="dc-mini">off the diagonal</span>
                {MIX_CHOICES.map(v => (
                  <button key={v} type="button" className={`dc-chip ${mix === v ? 'is-on' : ''}`} aria-pressed={mix === v} onClick={() => { setMix(v); wake() }} data-playground-action={`mix-${v * 100}`} data-testid={`dc-mix-${v * 100}`}>
                    {v * 100}%
                  </button>
                ))}
                <span className="dc-mini">{mix === 0 ? 'plain flow matching: the chord is never taught' : 'r < t samples teach the chord'}</span>
              </div>
            </div>
          </div>

          <div className="dc-plate dc-tools">
            <div className="dc-row" role="group" aria-label="tools">
              <button type="button" className={`dc-chip ${tool === 'seed' ? 'is-on' : ''}`} aria-pressed={tool === 'seed'} onClick={() => setTool('seed')} data-playground-action="tool-seed" data-testid="dc-tool-seed">seed <small>S</small></button>
              <button type="button" className={`dc-chip ${tool === 'paint' ? 'is-on' : ''}`} aria-pressed={tool === 'paint'} onClick={() => setTool('paint')} data-playground-action="tool-paint" data-testid="dc-tool-paint">paint <small>D</small></button>
              <button type="button" className={`dc-chip ${tool === 'erase' ? 'is-on' : ''}`} aria-pressed={tool === 'erase'} onClick={() => setTool('erase')} data-playground-action="tool-erase" data-testid="dc-tool-erase">unmake <small>E</small></button>
              <input type="range" min="0.04" max="0.24" step="0.01" value={brush} onChange={e => setBrush(Number(e.target.value))} aria-label="brush width" className="dc-range" data-testid="dc-brush" />
            </div>
            <div className="dc-row" role="group" aria-label="lenses">
              <button type="button" className={`dc-chip ${lens.paths ? 'is-on' : ''}`} aria-pressed={lens.paths} onClick={() => toggleLens('paths')} data-playground-action="lens-paths" data-testid="dc-lens-paths">paths <small>P</small></button>
              <button type="button" className={`dc-chip ${lens.field ? 'is-on' : ''}`} aria-pressed={lens.field} onClick={() => toggleLens('field')} data-playground-action="lens-field" data-testid="dc-lens-field">field <small>F</small></button>
              <button type="button" className={`dc-chip ${lens.ghost ? 'is-on' : ''}`} aria-pressed={lens.ghost} onClick={() => toggleLens('ghost')} data-testid="dc-lens-ghost">target <small>G</small></button>
            </div>
            <div className="dc-row" role="group" aria-label="training">
              <button type="button" className="dc-chip" aria-pressed={!running} onClick={() => setRunning(v => !v)} data-testid="dc-pause">{running ? 'pause' : 'train'} <small>space</small></button>
              <button type="button" className="dc-chip" onClick={clearMask} data-testid="dc-clear">{need === 'own' ? 'clear' : 'restore dream'}</button>
              <button type="button" className="dc-chip is-warm" onClick={forget} data-testid="dc-forget">forget weights</button>
              <button type="button" className="dc-chip" aria-pressed={muted} onClick={() => setMuted(v => !v)} data-testid="dc-mute">{muted ? 'sound off' : 'sound on'} <small>M</small></button>
            </div>
            <p className="dc-legend">
              <span className="k-chord">━ chord: one jump</span>
              <span className="k-tan">● tangent: 16 small steps</span>
              <span className="k-mean">┄ mean-flow path</span>
              <span className="k-field">↗ field (t−r)·u</span>
            </p>
          </div>
        </aside>
      </main>
    </div>
  )
}
