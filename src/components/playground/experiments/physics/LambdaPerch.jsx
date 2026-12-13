import { useCallback, useEffect, useRef, useState } from 'react'
import ExperimentNav from '../../ExperimentNav'
import { Joint, PENALTY_MAX } from './lambda-perch/avbd'
import { TRIALS, make, hookReady, hookTarget, tryHook, setStrength } from './lambda-perch/trials'
import { draw, makeCamera, stiffColor } from './lambda-perch/draw'
import { createPerchAudio } from './lambda-perch/audio'
import './LambdaPerch.css'

const SAVE_KEY = 'lambda-perch-v1'
const DT = 1 / 60
const UI_MS = 120
const RELEASE_STEPS = 20
const BETAS = [1e5, 1e6, 1e7]
const FIXED_KS = [1e4, 1e6, 1e8]
const TOOLS = [
  { id: 'grab', label: 'grab', key: 'Q' },
  { id: 'mote', label: 'mote', key: 'W' },
  { id: 'plank', label: 'plank', key: 'E' },
  { id: 'core', label: 'core', key: 'T' },
  { id: 'pin', label: 'pin', key: 'P' },
  { id: 'erase', label: 'erase', key: 'X' }
]
const FOCUS = { hold: 'plank', hang: 'last', snap: 'deck', studio: 'plank' }

const loadSave = () => {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY)
    const data = raw ? JSON.parse(raw) : null
    return data && typeof data.done === 'object' && data.done ? data : { done: {} }
  } catch {
    return { done: {} }
  }
}
const writeSave = data => {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data))
  } catch {
    /* storage refused: progress lives only in this tab */
  }
}

const sci = v => {
  if (v == null || !Number.isFinite(v)) return v === Infinity ? '∞' : v === -Infinity ? '-∞' : '--'
  const a = Math.abs(v)
  if (a === 0) return '0'
  if (a >= 1e4 || a < 1e-2) {
    const e = Math.floor(Math.log10(a))
    return `${(v / 10 ** e).toFixed(1)}e${e}`
  }
  return a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2)
}
const strengthOf = v => 10 ** (1 + v / 250)
const dialOf = s => Math.round((Math.log10(Math.max(10, s)) - 1) * 250)
const coarse = () => window.matchMedia?.('(pointer: coarse)').matches ?? false

function Residual ({ data, augmented }) {
  const W = 220
  const H = 58
  const lo = -7
  const hi = 1
  const pts = data.map((r, i) => {
    const x = data.length > 1 ? (i / (data.length - 1)) * (W - 10) + 5 : W / 2
    const v = Math.log10(Math.max(r, 1e-7))
    const y = H - 6 - ((v - lo) / (hi - lo)) * (H - 12)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  return (
    <svg className="lp-resid" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="constraint error per solver iteration in the last step" data-testid="lp-residual">
      {[-6, -4, -2, 0].map(e => {
        const y = H - 6 - ((e - lo) / (hi - lo)) * (H - 12)
        return (
          <g key={e}>
            <line x1="0" x2={W} y1={y} y2={y} className="lp-resid-rule" />
            <text x={2} y={y - 2} className="lp-resid-label">1e{e}</text>
          </g>
        )
      })}
      <polyline points={pts.join(' ')} className={augmented ? 'lp-resid-line' : 'lp-resid-line is-fixed'} />
      {pts.map((p, i) => {
        const [x, y] = p.split(',')
        return <circle key={i} cx={x} cy={y} r="2.2" className={augmented ? 'lp-resid-dot' : 'lp-resid-dot is-fixed'} />
      })}
    </svg>
  )
}

function Inspector ({ data }) {
  if (!data) return <p className="lp-muted">grab or tap a body to open its local solve</p>
  const L = data.lhs
  const rows = data.rows.slice(0, 8)
  return (
    <div className="lp-insp" data-testid="lp-inspector">
      <p className="lp-insp-head">
        <b>{data.kind === 'link' ? 'rope mote' : data.kind}</b> · {sci(data.mass)} kg · colour {data.color}
      </p>
      <div className="lp-eq" aria-label="the body's 3 by 3 Newton step">
        <div className="lp-mat">
          {[0, 1, 2].map(r => (
            <div key={r} className="lp-mat-row">
              {[0, 1, 2].map(c => <span key={c}>{sci(L[r * 3 + c])}</span>)}
            </div>
          ))}
        </div>
        <span className="lp-op">Δx =</span>
        <div className="lp-vec">
          <span>{(data.dx[0] * 1000).toFixed(2)} mm</span>
          <span>{(data.dx[1] * 1000).toFixed(2)} mm</span>
          <span>{(data.dx[2] * 1000).toFixed(2)} mrad</span>
        </div>
      </div>
      <p className="lp-muted lp-small">lhs = M/h² + Σ k JJᵀ + G, rhs = M/h²(x - y) + Σ J f, one 3x3 solve per body</p>
      <table className="lp-rows">
        <thead><tr><th>row</th><th>C</th><th>k</th><th>λ</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{r.kind}{r.hard ? '' : '*'}</td>
              <td>{(r.C * 1000).toFixed(2)}</td>
              <td style={{ color: stiffColor(r.k) }}>{sci(r.k)}</td>
              <td>{sci(r.lambda)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="lp-muted lp-small">C in mm (angle rows scaled), k in N/m, λ in N. * soft row</p>
    </div>
  )
}

function pushTrail (d, x, y) {
  const last = d.trail[d.trail.length - 1]
  if (last && Math.hypot(x - last.x, y - last.y) < 0.03) {
    last.x = x
    last.y = y
  } else if (d.trail.length < 400) d.trail.push({ x, y })
  else d.trail[d.trail.length - 1] = { x, y }
}

export default function LambdaPerch ({ category, experiment }) {
  const [save, setSave] = useState(loadSave)
  const [trialIdx, setTrialIdx] = useState(0)
  const [phase, setPhase] = useState('intro')
  const [augmented, setAugmented] = useState(true)
  const [iterations, setIterations] = useState(12)
  const [beta, setBeta] = useState(1e6)
  const [fixedK, setFixedK] = useState(1e4)
  const [lens, setLens] = useState({ forces: true, stiff: true, graph: false })
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(false)
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  const [judge, setJudge] = useState(null)
  const [inspect, setInspect] = useState(null)
  const [residual, setResidual] = useState([])
  const [stats, setStats] = useState({ colors: 0, bodies: 0, ms: 0 })
  const [strength, setStrengthState] = useState(1e5)
  const [peaks, setPeaks] = useState({ cat: 0, core: 0 })
  const [tool, setTool] = useState('grab')
  const [failNote, setFailNote] = useState('')
  const [pinFrom, setPinFrom] = useState(null)
  const [hookGlow, setHookGlow] = useState(false)

  const trial = TRIALS[trialIdx]
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const sceneRef = useRef(null)
  const dragRef = useRef(null)
  const clawRef = useRef(null)
  const fxRef = useRef([])
  const shakeRef = useRef({ until: 0, mag: 0 })
  const audioRef = useRef(null)
  const stepOnceRef = useRef(false)
  const sizeRef = useRef({ w: 1, h: 1, dpr: 1 })
  const camRef = useRef(null)
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const liveRef = useRef({})
  liveRef.current = { trialIdx, phase, augmented, iterations, beta, fixedK, lens, paused, muted, reduced, strength, tool, pinFrom, trial }

  const params = useCallback(() => ({ augmented, iterations, beta, fixedPenalty: fixedK }), [augmented, iterations, beta, fixedK])

  // ---- environment ------------------------------------------------------
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return undefined
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => () => audioRef.current?.destroy(), [])

  const wake = useCallback(() => {
    if (!audioRef.current) audioRef.current = createPerchAudio()
    audioRef.current?.resume()
    audioRef.current?.setMuted(liveRef.current.muted)
  }, [])

  // ---- scene --------------------------------------------------------------
  const build = useCallback((idx, opts = {}) => {
    const t = TRIALS[idx]
    const live = liveRef.current
    const p = { augmented: live.augmented, iterations: live.iterations, beta: live.beta, fixedPenalty: live.fixedK }
    const scene = t.id === 'snap' ? t.build(p, opts.strength ?? live.strength) : t.build(p)
    const focus = FOCUS[t.id]
    const r = scene.refs
    const pick = focus === 'last' ? r.links[r.links.length - 1] : focus === 'deck' ? r.decks[2] : r.plank
    scene.world.inspectId = pick ? pick.id : null
    sceneRef.current = scene
    dragRef.current = null
    fxRef.current = []
    clawRef.current = { x: scene.view.x, y: scene.view.y, holding: false }
    setPeaks({ cat: 0, core: 0 })
    setFailNote('')
    setPinFrom(null)
    setInspect(null)
  }, [])

  useEffect(() => {
    build(trialIdx)
  }, [trialIdx, build])

  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    Object.assign(s.world.params, params())
  }, [params, trialIdx])

  // ---- canvas size --------------------------------------------------------
  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    if (!stage || !canvas) return undefined
    const fit = () => {
      const r = stage.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(r.width * dpr))
      canvas.height = Math.max(1, Math.round(r.height * dpr))
      sizeRef.current = { w: r.width, h: r.height, dpr }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [])

  // ---- main loop ------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    let raf = 0
    let last = performance.now()
    let acc = 0
    let lastUi = 0
    let ms = 0
    let lastJudge = null

    const onEvents = (events, now) => {
      const live = liveRef.current
      for (const e of events) {
        if (e.type === 'impact') {
          if (e.load < 25) continue
          audioRef.current?.thud(e.load, e.mass)
          if (fxRef.current.length < 40 && e.load > 120) fxRef.current.push({ type: 'impact', x: e.x, y: e.y, at: now, life: 520, size: Math.min(1.4, 0.2 + Math.log10(e.load) * 0.18) })
          if (e.mass > 100 && !live.reduced) shakeRef.current = { until: now + 260, mag: 5 }
        } else if (e.type === 'snap') {
          audioRef.current?.snap(e.load)
          fxRef.current.push({ type: 'snap', x: e.x, y: e.y, at: now, life: 1400, load: e.load, seed: Math.random() * 6 })
          if (!live.reduced) shakeRef.current = { until: now + 320, mag: 7 }
        }
      }
    }

    const frame = now => {
      raf = requestAnimationFrame(frame)
      const scene = sceneRef.current
      if (!scene) return
      const live = liveRef.current
      const dtReal = Math.min(0.1, (now - last) / 1000)
      last = now
      const world = scene.world
      let steps = 0
      if (!live.paused) {
        acc += dtReal
        while (acc >= DT && steps < 3) {
          acc -= DT
          steps++
        }
        if (steps === 3) acc = 0
      } else if (stepOnceRef.current) {
        stepOnceRef.current = false
        steps = 1
      }
      for (let i = 0; i < steps; i++) {
        const d = dragRef.current
        if (d && d.joint.dead) dragRef.current = null
        else if (d && d.releasing) {
          const u = --d.releasing / RELEASE_STEPS
          const mg = d.body.mass * 10
          d.joint.fmin[0] = -3 * mg * u
          d.joint.fmax[0] = 3 * mg * u
          d.joint.fmin[1] = -(2 * mg + 20) * u
          d.joint.fmax[1] = 3 * mg * u
          d.joint.fmin[2] = -3 * mg * d.joint.arm * u
          d.joint.fmax[2] = 3 * mg * d.joint.arm * u
          if (d.releasing === 0) {
            world.dropForce(d.joint)
            dragRef.current = null
          }
        } else if (d) {
          // the claw retraces the pointer's own path at a bounded speed, so a
          // dropped frame never cuts a corner through the tower
          let budget = (d.body.mass > 100 ? 5 : 14) * DT
          while (d.trail.length && budget > 0) {
            const g = d.trail[0]
            const gx = g.x - d.joint.rA[0]
            const gy = g.y - d.joint.rA[1]
            const gl = Math.hypot(gx, gy)
            if (gl <= budget) {
              d.joint.rA[0] = g.x
              d.joint.rA[1] = g.y
              d.trail.shift()
              budget -= gl
            } else {
              d.joint.rA[0] += gx * budget / gl
              d.joint.rA[1] += gy * budget / gl
              budget = 0
            }
          }
          // a release waits until the claw has arrived, then opens
          if (d.letGo && !d.trail.length) {
            d.releasing = RELEASE_STEPS
            if (scene.refs.core === d.body && live.trial.id === 'hang' && tryHook(scene)) audioRef.current?.hook()
          }
          const b = d.body
          b.vel[0] *= 0.9
          b.vel[1] *= 0.9
          b.vel[2] *= 0.9
        }
        const t0 = performance.now()
        world.step()
        ms = ms * 0.9 + (performance.now() - t0) * 0.1
        onEvents(world.events, now)
        if (live.phase === 'play') {
          const held = dragRef.current
          const j = live.trial.judge(scene, held && !held.joint.dead ? held.body : null, DT, world.events)
          lastJudge = j
          if (scene.settled) {
            // a finished trial keeps running as a sandbox
          } else if (j.done) {
            scene.settled = true
            live.phase = 'won'
            setPhase('won')
            audioRef.current?.win()
            if (live.trial.id !== 'studio') {
              setSave(prev => {
                const next = { ...prev, done: { ...prev.done, [live.trial.id]: true } }
                writeSave(next)
                return next
              })
            }
          } else if (j.failed) {
            scene.settled = true
            live.phase = 'failed'
            setPhase('failed')
            setFailNote(j.failNote || '')
            audioRef.current?.fail()
          }
        }
        // anything that falls out of the world is gone
        for (const b of world.bodies.slice()) if (!b.fixed && b.pos[1] < -30) world.remove(b)
      }
      if (!lastJudge && live.phase !== 'play') lastJudge = live.trial.judge(scene, null, 0, [])

      // draw
      const { w, h, dpr } = sizeRef.current
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const sh = shakeRef.current
      const shake = sh.until > now ? [(Math.random() - 0.5) * sh.mag * ((sh.until - now) / 300), (Math.random() - 0.5) * sh.mag * ((sh.until - now) / 300)] : null
      const cat = scene.refs.cat
      const tSec = now / 1000
      const goal = (c, cam) => goalMarks(c, cam, scene, live, tSec)
      fxRef.current = fxRef.current.filter(fx => now - fx.at < fx.life)
      camRef.current = draw(ctx, w, h, scene, {
        t: live.reduced ? 0 : tSec,
        now,
        blink: tSec % 4.3 < 0.13,
        alarmed: cat ? Math.hypot(cat.vel[0], cat.vel[1]) > 2.5 : false,
        lens: live.lens,
        reduced: live.reduced,
        selectedId: world.inspectId,
        fx: fxRef.current,
        shake,
        goal,
        floorPad: live.trial.id === 'studio' && w < 900 ? 58 : 0,
        claw: document.activeElement === stageRef.current && clawRef.current?.keyed ? clawRef.current : null
      })

      if (now - lastUi > UI_MS) {
        lastUi = now
        if (lastJudge) setJudge(lastJudge)
        setResidual(world.residual.slice())
        setInspect(world.inspect ? { ...world.inspect } : null)
        setStats({ colors: world.colors, bodies: world.bodies.filter(b => !b.fixed).length, ms })
        if (live.trial.id === 'snap') setPeaks({ cat: scene.peakCat, core: scene.peakCore })
        if (live.trial.id === 'hang') setHookGlow(hookReady(scene))
        const root = stageRef.current
        const core = scene.refs.core
        const cam = camRef.current
        if (root && core && cam) root.dataset.core = `${cam.x(core.pos[0]).toFixed(0)},${cam.y(core.pos[1]).toFixed(0)}`
        if (root && cam && live.trial.id === 'hang') {
          const t = hookTarget(scene)
          root.dataset.hook = `${cam.x(t.x).toFixed(0)},${cam.y(t.y).toFixed(0)}`
        }
        if (root && cam && scene.refs.plank) root.dataset.plank = `${cam.x(scene.refs.plank.pos[0]).toFixed(0)},${cam.y(scene.refs.plank.pos[1]).toFixed(0)}`
        if (root && cam) root.dataset.scale = cam.s.toFixed(2)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  // ---- pointer ----------------------------------------------------------------
  const toWorld = e => {
    const r = stageRef.current.getBoundingClientRect()
    const cam = camRef.current || makeCamera(sceneRef.current.view, r.width, r.height)
    return { x: cam.wx(e.clientX - r.left), y: cam.wy(e.clientY - r.top) }
  }

  const grab = useCallback((body, local, at) => {
    const world = sceneRef.current.world
    const prev = dragRef.current
    if (prev) world.dropForce(prev.joint)
    const k = 1000 * Math.max(body.mass, 0.4)
    // heavy loads are gripped level, like a crane hook; light ones swing free
    const joint = new Joint(world, null, body, [at.x, at.y], local, { stiffness: [k, k, body.mass > 100 ? k : 0], kind: 'drag' })
    // the claw lifts freely but presses down with at most twice the body's weight
    joint.fmin[1] = -(2 * body.mass * 10 + 20)
    dragRef.current = { joint, body, releasing: 0, trail: [] }
    world.inspectId = body.id
  }, [])

  const release = useCallback(() => {
    const d = dragRef.current
    const scene = sceneRef.current
    if (!d || !scene || d.releasing) return
    // the claw finishes its travel, then opens over a third of a second so
    // the multipliers can take the load
    d.letGo = true
  }, [])

  const onPointerDown = e => {
    const scene = sceneRef.current
    if (!scene || phaseRef.current === 'intro') return
    wake()
    if (clawRef.current) clawRef.current.keyed = false
    const p = toWorld(e)
    const live = liveRef.current
    const world = scene.world
    const pad = e.pointerType === 'touch' || coarse() ? 0.35 : 0.12
    const hit = world.pick(p.x, p.y, pad)
    if (live.trial.id === 'studio' && live.tool !== 'grab') {
      if (live.tool === 'erase') {
        if (hit && hit.body !== scene.refs.cat) world.remove(hit.body)
        return
      }
      if (live.tool === 'pin') {
        if (!hit) return
        if (!pinFrom) {
          setPinFrom({ id: hit.body.id })
          world.inspectId = hit.body.id
          return
        }
        const A = world.bodies.find(b => b.id === pinFrom.id)
        if (A && A !== hit.body) {
          const c = Math.cos(A.pos[2])
          const s = Math.sin(A.pos[2])
          const dx = p.x - A.pos[0]
          const dy = p.y - A.pos[1]
          new Joint(world, A, hit.body, [dx * c + dy * s, -dx * s + dy * c], hit.local, { stiffness: [Infinity, Infinity, 0] })
          audioRef.current?.hook()
        }
        setPinFrom(null)
        return
      }
      if (!hit) {
        if (world.bodies.filter(b => !b.fixed).length < 90) {
          const b = make(world, live.tool, p.x, p.y)
          world.inspectId = b.id
        }
        return
      }
    }
    if (!hit) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    grab(hit.body, hit.local, p)
  }

  const onPointerMove = e => {
    const d = dragRef.current
    if (!d || d.joint.dead || d.releasing || d.letGo) return
    const p = toWorld(e)
    pushTrail(d, p.x, p.y)
    clawRef.current = { x: p.x, y: p.y, holding: true }
  }

  const onPointerUp = () => {
    release()
    if (clawRef.current) clawRef.current.holding = false
  }

  // ---- phase helpers -------------------------------------------------------------

  const reset = useCallback(() => {
    build(liveRef.current.trialIdx)
    setPhase('play')
    setJudge(null)
  }, [build])

  const chooseTrial = useCallback(idx => {
    wake()
    if (idx === liveRef.current.trialIdx) build(idx)
    setTrialIdx(idx)
    setPhase('play')
    setJudge(null)
  }, [wake, build])

  const changeStrength = v => {
    const s = strengthOf(Number(v))
    setStrengthState(s)
    if (sceneRef.current && liveRef.current.trial.id === 'snap') setStrength(sceneRef.current, s)
  }

  // ---- keyboard ------------------------------------------------------------------
  useEffect(() => {
    const onKey = e => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const onStage = e.target === stageRef.current
      const onControl = tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY'
      const live = liveRef.current
      const k = e.key
      if (k === ' ' && !onControl) {
        e.preventDefault()
        setPaused(v => !v)
      } else if (k === '.') {
        setPaused(true)
        stepOnceRef.current = true
      } else if (k === 'a' || k === 'A') setAugmented(v => !v)
      else if (k === 'f' || k === 'F') setLens(l => ({ ...l, forces: !l.forces }))
      else if (k === 'k' || k === 'K') setLens(l => ({ ...l, stiff: !l.stiff }))
      else if (k === 'g' || k === 'G') setLens(l => ({ ...l, graph: !l.graph }))
      else if (k === '[') setIterations(n => Math.max(1, n - 1))
      else if (k === ']') setIterations(n => Math.min(30, n + 1))
      else if (k === 'r' || k === 'R') reset()
      else if (k === 'm' || k === 'M') setMuted(v => !v)
      else if (k >= '1' && k <= '4') chooseTrial(Number(k) - 1)
      else if (live.trial.id === 'studio' && !onControl) {
        const t = TOOLS.find(x => x.key.toLowerCase() === k.toLowerCase())
        if (t) setTool(t.id)
      }
      if (!onStage) return
      const claw = clawRef.current
      const scene = sceneRef.current
      if (!claw || !scene) return
      if (k.startsWith('Arrow') || k === 'Enter' || k === 'c' || k === 'C') claw.keyed = true
      const stepSize = e.shiftKey ? 1 : 0.25
      let moved = false
      if (k === 'ArrowLeft') { claw.x -= stepSize; moved = true }
      if (k === 'ArrowRight') { claw.x += stepSize; moved = true }
      if (k === 'ArrowUp') { claw.y += stepSize; moved = true }
      if (k === 'ArrowDown') { claw.y -= stepSize; moved = true }
      if (moved) {
        e.preventDefault()
        const d = dragRef.current
        if (d && !d.joint.dead && !d.releasing && !d.letGo) {
          pushTrail(d, claw.x, claw.y)
        }
      }
      if (k === 'Enter') {
        e.preventDefault()
        if (phaseRef.current === 'intro') return
        wake()
        if (dragRef.current) {
          release()
          claw.holding = false
        } else {
          const hit = scene.world.pick(claw.x, claw.y, 0.4)
          if (hit) {
            grab(hit.body, hit.local, claw)
            claw.holding = true
          } else if (live.trial.id === 'studio' && ['mote', 'plank', 'core'].includes(live.tool)) {
            make(scene.world, live.tool, claw.x, claw.y)
          }
        }
      }
      if (k === 'c' || k === 'C') {
        const core = scene.refs.core
        if (core && scene.world.bodies.includes(core)) {
          claw.x = core.pos[0]
          claw.y = core.pos[1]
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reset, chooseTrial, grab, release, wake])

  useEffect(() => {
    audioRef.current?.setMuted(muted)
  }, [muted])

  const doneCount = TRIALS.filter(t => t.id !== 'studio' && save.done[t.id]).length
  const next = TRIALS[trialIdx + 1]
  const progress = judge ? judge.progress : 0

  return (
    <div
      className={`lp-root ${reduced ? 'is-reduced' : ''}`}
      data-testid="lambda-perch-root"
      data-trial={trial.id}
      data-phase={phase}
      data-solver={augmented ? 'avbd' : 'fixed'}
      data-progress={progress.toFixed(2)}
    >
      <header className="lp-head">
        <div className="lp-nav"><ExperimentNav currentCategory={category?.slug} currentExperiment={experiment?.slug} /></div>
        <h1 className="lp-title">λ<span>.perch()</span></h1>
        <nav className="lp-trials" aria-label="trials">
          {TRIALS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              className={`lp-trial ${i === trialIdx ? 'is-on' : ''} ${save.done[t.id] ? 'is-done' : ''}`}
              aria-current={i === trialIdx ? 'step' : undefined}
              onClick={() => chooseTrial(i)}
              data-playground-action={`trial-${t.id}`}
              data-testid={`lp-trial-${t.id}`}
            >
              <i>{t.numeral}</i> {t.title}{save.done[t.id] ? ' ✓' : ''}
            </button>
          ))}
        </nav>
      </header>

      <main className="lp-main">
        <section className="lp-stagewrap">
          <div
            ref={stageRef}
            className="lp-stage"
            tabIndex={0}
            role="application"
            aria-label="Perch stage. Drag bodies with a pointer, or use arrow keys to move the claw, Enter to grab and release, C to jump the claw to the core."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            data-playground-surface
            data-testid="lp-stage"
          >
            <canvas ref={canvasRef} aria-hidden="true" />
            <div className="lp-corner lp-tl" aria-live="polite">
              <b>{augmented ? 'AVBD' : 'fixed k'}</b> · {iterations} it<span className="lp-wide"> · {stats.colors} colours</span>
            </div>
            {trial.id === 'hang' && hookGlow && <div className="lp-corner lp-hookcue" data-testid="lp-hook-ready">release to hook</div>}
            {judge && phase === 'play' && <div className="lp-hint" data-testid="lp-hint">{judge.hint}</div>}

            {phase === 'intro' && (
              <div className="lp-card lp-intro" data-testid="lp-intro">
                <p className="lp-kicker">augmented vertex block descent · SIGGRAPH 2025</p>
                <h2>A thousand kilos on half-kilo motes. One cat on top.</h2>
                <p>Ordinary game physics gives way when one body outweighs another two thousand times. This solver keeps a Lagrange multiplier, λ, in every contact and joint, and ramps each one's stiffness until it pushes back with exactly the right force.</p>
                <p>Hold the core up. Hang it from a rope. Then read λ and snap a bridge on purpose.</p>
                <button type="button" className="lp-btn is-hot" onClick={() => { wake(); setPhase('play') }} data-playground-primary data-testid="lp-begin">wake the perch</button>
              </div>
            )}
            {phase === 'won' && (
              <div className="lp-card" data-testid="lp-won">
                <p className="lp-kicker">trial {trial.numeral} · {trial.title}</p>
                <h2>{doneCount >= 3 && trial.id === 'snap' ? 'The ledger balances.' : trial.winTitle}</h2>
                <p>{trial.win}</p>
                {doneCount >= 3 && trial.id === 'snap' && <p>All three trials are done. The void now holds whatever mass you give it. The studio is yours.</p>}
                <div className="lp-row">
                  {next && <button type="button" className="lp-btn is-hot" onClick={() => chooseTrial(trialIdx + 1)} data-testid="lp-next">next: {next.numeral} {next.title}</button>}
                  <button type="button" className="lp-btn" onClick={() => setPhase('play')} data-testid="lp-stay">keep playing</button>
                </div>
              </div>
            )}
            {phase === 'failed' && (
              <div className="lp-card is-fail" data-testid="lp-failed">
                <p className="lp-kicker">trial {trial.numeral} · {trial.title}</p>
                <h2>The perch let go.</h2>
                <p>{failNote}</p>
                <div className="lp-row">
                  <button type="button" className="lp-btn is-hot" onClick={reset} data-testid="lp-retry">try again</button>
                  <button type="button" className="lp-btn" onClick={() => { setAugmented(true); reset() }} data-testid="lp-retry-avbd">retry with AVBD</button>
                </div>
              </div>
            )}

            <div className="lp-dock" onPointerDown={e => e.stopPropagation()}>
              <button type="button" className="lp-icon" onClick={() => setPaused(v => !v)} aria-pressed={paused} data-playground-action="pause" data-testid="lp-pause">{paused ? '▶' : '❚❚'}<small>space</small></button>
              <button type="button" className="lp-icon" onClick={() => { setPaused(true); stepOnceRef.current = true }} data-playground-action="step" data-testid="lp-step">+1<small>step .</small></button>
              <button type="button" className="lp-icon" onClick={reset} data-playground-action="reset" data-testid="lp-reset">↺<small>reset R</small></button>
              <button type="button" className="lp-icon" onClick={() => { wake(); setMuted(v => !v) }} aria-pressed={muted} data-testid="lp-mute">{muted ? '♪̸' : '♪'}<small>M</small></button>
            </div>
            {trial.id === 'studio' && (
              <div className="lp-tools" role="toolbar" aria-label="studio tools" onPointerDown={e => e.stopPropagation()}>
                {TOOLS.map(t => (
                  <button key={t.id} type="button" className={`lp-tool ${tool === t.id ? 'is-on' : ''}`} aria-pressed={tool === t.id} onClick={() => { setTool(t.id); setPinFrom(null) }} data-playground-action={`tool-${t.id}`} data-testid={`lp-tool-${t.id}`}>
                    {t.label}<small>{t.key}</small>
                  </button>
                ))}
                {pinFrom && <span className="lp-pinnote">tap the second body</span>}
              </div>
            )}
          </div>
        </section>

        <aside className="lp-ledger" aria-label="solver ledger">
          <section className="lp-plate lp-task" data-testid="lp-task">
            <p className="lp-kicker">trial {trial.numeral} · {trial.lesson}</p>
            <p className="lp-taskline">{trial.task}</p>
            {trial.id !== 'studio' && (
              <div className="lp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="trial progress">
                <span style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
            )}
            {judge && (
              <dl className="lp-read">
                {judge.readout.map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                ))}
              </dl>
            )}
            {trial.id === 'snap' && (
              <div className="lp-dial">
                <label htmlFor="lp-strength">joint strength <b>{Math.round(strength)} N</b></label>
                <div className="lp-dial-track">
                  <input id="lp-strength" type="range" min="0" max="1000" step="1" value={dialOf(strength)} onChange={e => changeStrength(e.target.value)} data-playground-action="strength" data-testid="lp-strength" />
                  {peaks.cat > 0 && <span className="lp-mark is-cat" style={{ left: `${dialOf(peaks.cat) / 10}%` }} title="peak load under the cat">cat</span>}
                  {peaks.core > 0 && <span className="lp-mark is-core" style={{ left: `${Math.min(100, dialOf(peaks.core) / 10)}%` }} title="peak load under the core">core</span>}
                </div>
                <div className="lp-dial-scale"><span>10 N</span><span>1 kN</span><span>100 kN</span></div>
              </div>
            )}
          </section>

          <section className="lp-plate">
            <h3>solver</h3>
            <div className="lp-seg" role="radiogroup" aria-label="solver">
              <button type="button" role="radio" aria-checked={augmented} className={augmented ? 'is-on' : ''} onClick={() => setAugmented(true)} data-playground-action="solver-avbd" data-testid="lp-solver-avbd">AVBD<small>λ + ramped k</small></button>
              <button type="button" role="radio" aria-checked={!augmented} className={!augmented ? 'is-on is-warn' : ''} onClick={() => setAugmented(false)} data-playground-action="solver-fixed" data-testid="lp-solver-fixed">VBD, fixed k<small>no multiplier</small></button>
            </div>
            {augmented
              ? (
                <div className="lp-chips" role="group" aria-label="penalty ramp beta">
                  <span className="lp-chiplabel">β ramp</span>
                  {BETAS.map(b => <button key={b} type="button" className={`lp-chip ${beta === b ? 'is-on' : ''}`} aria-pressed={beta === b} onClick={() => setBeta(b)} data-testid={`lp-beta-${Math.log10(b)}`}>1e{Math.log10(b)}</button>)}
                </div>
                )
              : (
                <div className="lp-chips" role="group" aria-label="fixed stiffness">
                  <span className="lp-chiplabel">k</span>
                  {FIXED_KS.map(k => <button key={k} type="button" className={`lp-chip ${fixedK === k ? 'is-on' : ''}`} aria-pressed={fixedK === k} onClick={() => setFixedK(k)} data-testid={`lp-k-${Math.log10(k)}`}>1e{Math.log10(k)}</button>)}
                </div>
                )}
            <div className="lp-iter">
              <span className="lp-chiplabel">iterations</span>
              <button type="button" className="lp-chip" onClick={() => setIterations(n => Math.max(1, n - 1))} aria-label="fewer iterations" data-testid="lp-iter-down">−</button>
              <b data-testid="lp-iterations">{iterations}</b>
              <button type="button" className="lp-chip" onClick={() => setIterations(n => Math.min(30, n + 1))} aria-label="more iterations" data-testid="lp-iter-up">+</button>
              <span className="lp-muted lp-small">{stats.ms.toFixed(2)} ms/step · {stats.bodies} bodies</span>
            </div>
            <p className="lp-muted lp-small">{augmented ? 'Each hard row keeps λ between frames and raises its own k by β|C| while it is violated.' : 'Every row is a plain spring of stiffness k. Soft k lets the core sink; stiff k cannot converge in a few iterations.'}</p>
            <h4>constraint error per iteration</h4>
            <Residual data={residual} augmented={augmented} />
          </section>

          <section className="lp-plate">
            <h3>lens</h3>
            <div className="lp-chips">
              <button type="button" className={`lp-chip ${lens.forces ? 'is-on' : ''}`} aria-pressed={lens.forces} onClick={() => setLens(l => ({ ...l, forces: !l.forces }))} data-playground-action="lens-forces" data-testid="lp-lens-forces">λ forces <small>F</small></button>
              <button type="button" className={`lp-chip ${lens.stiff ? 'is-on' : ''}`} aria-pressed={lens.stiff} onClick={() => setLens(l => ({ ...l, stiff: !l.stiff }))} data-playground-action="lens-stiff" data-testid="lp-lens-stiff">k heat <small>K</small></button>
              <button type="button" className={`lp-chip ${lens.graph ? 'is-on' : ''}`} aria-pressed={lens.graph} onClick={() => setLens(l => ({ ...l, graph: !l.graph }))} data-playground-action="lens-graph" data-testid="lp-lens-graph">colours <small>G</small></button>
            </div>
            <div className="lp-legend" aria-hidden="true">
              <span>k = 1</span>
              <i style={{ background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map(t => stiffColor(10 ** (t * Math.log10(PENALTY_MAX)))).join(',')})` }} />
              <span>1e9</span>
            </div>
            <p className="lp-muted lp-small">Bar length is λ at each contact; rings are joint loads. In colours, bodies that share a number never touch, so a GPU solves them all at once. This page runs them one colour at a time on your CPU.</p>
            <h4>local solve</h4>
            <Inspector data={inspect} />
          </section>

          <details className="lp-plate lp-how">
            <summary>how the perch holds</summary>
            <ol>
              <li>Each body predicts where it would go alone, y = x + v·h + g·h².</li>
              <li>One colour at a time, each body takes a single Newton step on its own 3×3 system, with its neighbours held still.</li>
              <li>After each pass every hard row updates λ ← clamp(k·C + λ). Contacts may only push, and friction is boxed by μ|λ|.</li>
              <li>While a row is still violated its stiffness ramps, k ← k + β|C|. λ carries the real force, so k never has to be infinite.</li>
              <li>A last pass removes leftover overlap without adding speed. Velocity is (x − x₀)/h.</li>
            </ol>
            <p className="lp-muted lp-small">After Giles, Diaz &amp; Yuksel, “Augmented Vertex Block Descent”, ACM Transactions on Graphics 44(4), SIGGRAPH 2025.</p>
          </details>
        </aside>
      </main>
    </div>
  )
}

function goalMarks (ctx, cam, scene, live, t) {
  const id = live.trial.id
  const pulse = live.reduced ? 0.6 : 0.45 + 0.35 * Math.sin(t * 3)
  if (id === 'hold') {
    const { plank, core } = scene.refs
    const on = core && Math.abs(core.pos[1] - (plank.pos[1] + 0.925)) < 0.25 && Math.abs(core.pos[0] - plank.pos[0]) < 1.8
    if (on) return
    const x = plank.pos[0] + 0.95
    const y = plank.pos[1] + 0.175 + 0.75
    ctx.setLineDash([5, 5])
    ctx.strokeStyle = `rgba(240, 180, 85, ${pulse})`
    ctx.lineWidth = 1.5
    ctx.strokeRect(cam.x(x - 0.75), cam.y(y + 0.75), 1.5 * cam.s, 1.5 * cam.s)
    ctx.setLineDash([])
  } else if (id === 'hang') {
    if (scene.refs.hook && !scene.refs.hook.dead) return
    const h = hookTarget(scene)
    const ready = hookReady(scene)
    ctx.strokeStyle = ready ? `rgba(255, 122, 69, ${0.6 + pulse * 0.4})` : `rgba(240, 180, 85, ${pulse})`
    ctx.lineWidth = ready ? 3 : 1.5
    ctx.beginPath()
    ctx.arc(cam.x(h.x), cam.y(h.y), (ready ? 0.45 : 0.3) * cam.s, 0, Math.PI * 2)
    ctx.stroke()
  }
}
