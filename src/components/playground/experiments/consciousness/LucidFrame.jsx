import { useCallback, useEffect, useRef, useState } from 'react'
import ExperimentNav from '../../ExperimentNav'
import { W, H, K, makeRoom, step, render, makePilot, findCat, rng, FLOOR, WALL, CAT, EYE, YARN, FISH, CAT_W, CAT_H } from './lucid-frame/world'
import { parseModel, createCpuDreamer, createGpuDreamer, decode } from './lucid-frame/net'
import { createDreamAudio } from './lucid-frame/audio'
import './LucidFrame.css'

const HW = W * H
const SAVE_KEY = 'lucid-frame-v1'
const FIRST_ROOM = 7
const PILOT_AFTER_MS = 12000
const RECEPTIVE = 37 // 1 + 2 x (1 + 2 + 4 + 8 + 1 + 2)
const ROT_ARM = 0.05
const COLOURS = ['floor', 'rug', 'wall', 'cat', 'eye', 'yarn', 'fish']
const DREAM_RGB = [[36, 26, 58], [74, 47, 99], [185, 166, 224], [8, 6, 14], [141, 255, 176], [255, 107, 139], [127, 214, 255]]
const LUCID_RGB = [[52, 34, 52], [112, 58, 84], [246, 214, 178], [10, 8, 16], [255, 236, 140], [255, 120, 96], [150, 240, 220]]
const WAKE_RGB = DREAM_RGB.map(([r, g, b]) => {
  const l = r * 0.3 + g * 0.55 + b * 0.15
  return [l * 0.85 + 18, l * 0.85 + 18, l * 0.85 + 22]
})
const TOOLS = [
  { id: 'steer', label: 'look', key: '1', note: 'hover or tap a pixel to see what the dreamer weighed for it' },
  { id: 'wall', label: 'wall', key: '2', note: 'drag to paint walls into the dream' },
  { id: 'fish', label: 'fish', key: '3', note: 'tap to drop a fish into the dream' },
  { id: 'yarn', label: 'yarn', key: '4', note: 'tap to drop a ball of yarn' },
  { id: 'erase', label: 'erase', key: '5', note: 'drag to wipe walls back to floor' }
]
const TRIALS = [
  { id: 'steer', title: 'steer the dream', hint: 'Arrow keys, WASD or the pad. Every move is an action token the network reads; nothing else tells it you pressed a key.' },
  { id: 'feed', title: 'feed it a fish', hint: 'Walk onto a fish. The waking room hides a new one at random. The dreamer cannot know where, so it never guesses one: in the dream that fish is simply gone, and pink marks show where the waking one landed.' },
  { id: 'wall', title: 'a wall it never saw', hint: 'Pick wall, paint across the cat\'s path, then walk into it. The dream stops the cat. The waking room has no such wall.' },
  { id: 'rot', title: 'let it rot, then heal it', hint: 'Switch to the naive dreamer and raise the temperature until 5% of the room is wrong. Then switch back to hardened and let it clean itself, without waking it.' }
]
const DIRKEYS = { ArrowUp: 1, KeyW: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3, ArrowRight: 4, KeyD: 4 }
const ARROWS = ['○', '↑', '↓', '←', '→']

const loadSave = () => {
  try {
    const data = JSON.parse(window.localStorage.getItem(SAVE_KEY) || 'null')
    return data && typeof data === 'object' && data.done && typeof data.done === 'object' ? { done: data.done, record: Number(data.record) || 0 } : { done: {}, record: 0 }
  } catch {
    return { done: {}, record: 0 }
  }
}
const writeSave = data => {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data))
  } catch {
    /* storage refused: progress lives only in this tab */
  }
}

const paintFrame = (ctx, img, frame, rgb, extra) => {
  const d = img.data
  for (let p = 0; p < HW; p++) {
    const c = rgb[frame[p]]
    d[p * 4] = c[0]
    d[p * 4 + 1] = c[1]
    d[p * 4 + 2] = c[2]
    d[p * 4 + 3] = 255
  }
  if (extra) extra(d)
  ctx.putImageData(img, 0, 0)
}

const countIn = (frame, colour, x0, y0, x1, y1) => {
  let n = 0
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) if (frame[y * W + x] === colour) n++
  }
  return n
}

export default function LucidFrame () {
  const [save, setSave] = useState(loadSave)
  const [status, setStatus] = useState('loading')
  const [backend, setBackend] = useState('')
  const [note, setNote] = useState('')
  const [dreamer, setDreamer] = useState('hardened')
  const [temp, setTemp] = useState(0.45)
  const [tool, setTool] = useState('steer')
  const [lens, setLens] = useState({ doubt: true, diff: true })
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(false)
  const [hud, setHud] = useState({ tick: 0, rot: 0, unsure: 0, ms: 0, action: 0, pilot: true, moves: 0, streak: 0, cat: '' })
  const [rotTrack, setRotTrack] = useState([])
  const [inspect, setInspect] = useState(null)
  const [probs, setProbs] = useState(null)
  const [flash, setFlash] = useState(null)
  const [pulse, setPulse] = useState(0)
  const [params, setParams] = useState(0)
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

  const done = save.done
  const lucid = TRIALS.every(t => done[t.id])
  const nextTrial = TRIALS.find(t => !done[t.id])

  const mainRef = useRef(null)
  const twinRef = useRef(null)
  const stripRefs = [useRef(null), useRef(null), useRef(null)]
  const stageRef = useRef(null)
  const dreamersRef = useRef({})
  const audioRef = useRef(null)
  const roomRef = useRef(FIRST_ROOM)
  const simRef = useRef(null)
  const inputRef = useRef({ held: 0, pending: 0, last: -Infinity, moves: 0 })
  const busyRef = useRef(false)
  const paintRef = useRef(null)
  const randRef = useRef(rng(20261220))
  const saveRef = useRef(save)
  saveRef.current = save
  const liveRef = useRef({})
  liveRef.current = { dreamer, temp, tool, lens, paused, reduced, lucid, inspect, status }

  // ---- the two worlds -----------------------------------------------------
  const resetSim = useCallback(seed => {
    const world = makeRoom(seed, seed === FIRST_ROOM ? { blocks: 3, rugs: 2, balls: 1, fish: 2 } : {})
    // the dream starts from two real frames, so moving things carry velocity
    const first = render(world)
    step(world, 0)
    const frame = render(world)
    simRef.current = {
      world,
      pilot: makePilot(seed * 31 + 5),
      eng: frame,
      engPrev: first,
      prev: first.slice(),
      cur: frame.slice(),
      next: new Uint8Array(HW),
      unsure: new Float32Array(HW),
      conf: new Float32Array(HW).fill(1),
      logits: new Float32Array(HW * K),
      inPrev: first.slice(),
      inCur: frame.slice(),
      lastAction: 0,
      painted: new Uint8Array(HW),
      tick: 0,
      rotPeak: 0,
      armed: false,
      streak: 0,
      hasLogits: false
    }
  }, [])
  if (!simRef.current) resetSim(FIRST_ROOM)

  const complete = useCallback(id => {
    const cur = saveRef.current
    if (cur.done[id]) return
    const next = { ...cur, done: { ...cur.done, [id]: Date.now() } }
    saveRef.current = next
    setSave(next)
    writeSave(next)
    const allDone = TRIALS.every(t => next.done[t.id])
    setFlash({ id, text: allDone ? 'lucid: the room is yours' : `${TRIALS.find(t => t.id === id).title}: held`, at: Date.now() })
    audioRef.current?.chime()
  }, [])

  // ---- environment --------------------------------------------------------
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return undefined
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // ---- load both dreamers ---------------------------------------------------
  useEffect(() => {
    let dead = false
    let device = null
    const base = `${import.meta.env.BASE_URL}playground/lucid-frame/`
    const load = async () => {
      const [hard, naive] = await Promise.all(['hardened', 'naive'].map(async n => {
        const r = await fetch(`${base}${n}.bin`)
        if (!r.ok) throw new Error(`the ${n} dreamer did not load (${r.status})`)
        return parseModel(await r.arrayBuffer())
      }))
      if (dead) return
      setParams(hard.params)
      let made = null
      if (navigator.gpu) {
        try {
          const adapter = await navigator.gpu.requestAdapter()
          if (adapter) {
            device = await adapter.requestDevice()
            device.lost.then(info => {
              if (dead || info.reason === 'destroyed') return
              dreamersRef.current = { hardened: createCpuDreamer(hard), naive: createCpuDreamer(naive) }
              setBackend('cpu')
              setNote('The GPU went away mid-dream; the CPU took over, more slowly.')
            })
            made = { hardened: await createGpuDreamer(device, hard), naive: await createGpuDreamer(device, naive) }
          }
        } catch (e) {
          made = null
          setNote(`WebGPU refused (${e.message}); dreaming on the CPU instead.`)
        }
      } else {
        setNote('This browser has no WebGPU, so the dreamer runs on the CPU: same network, fewer frames a second.')
      }
      if (dead) {
        if (made) Object.values(made).forEach(d => d.destroy())
        return
      }
      dreamersRef.current = made || { hardened: createCpuDreamer(hard), naive: createCpuDreamer(naive) }
      setBackend(made ? 'gpu' : 'cpu')
      setStatus('ready')
    }
    load().catch(e => {
      if (!dead) {
        setStatus('error')
        setNote(e.message)
      }
    })
    return () => {
      dead = true
      Object.values(dreamersRef.current).forEach(d => d.destroy())
      dreamersRef.current = {}
      device?.destroy()
    }
  }, [])

  // ---- one predicted frame ---------------------------------------------------
  const tick = useCallback(async () => {
    const L = liveRef.current
    const s = simRef.current
    const net = dreamersRef.current[L.dreamer]
    if (!net || busyRef.current) return
    busyRef.current = true
    const input = inputRef.current
    const now = performance.now()
    const piloting = now - input.last > PILOT_AFTER_MS
    let action = input.pending || input.held
    input.pending = 0
    if (piloting) action = s.pilot(s.world)
    const t0 = performance.now()
    const logits = await net.run(s.prev, s.cur, action)
    const ms = performance.now() - t0
    if (!logits || simRef.current !== s) {
      busyRef.current = false
      return
    }
    s.inPrev.set(s.prev)
    s.inCur.set(s.cur)
    s.lastAction = action
    s.logits.set(logits)
    s.hasLogits = true
    const unsure = decode(logits, L.temp, randRef.current, s.next, s.unsure, s.conf)
    const before = s.cur
    const after = s.next
    s.next = s.prev
    s.prev = before
    s.cur = after

    // the waking room takes the same action
    s.engPrev.set(s.eng)
    const ev = step(s.world, action)
    render(s.world, s.eng)
    s.tick++

    let wrong = 0
    for (let p = 0; p < HW; p++) if (!s.painted[p] && s.cur[p] !== s.eng[p]) wrong++
    const rot = wrong / HW

    // read what happened inside the dream, from its pixels alone
    const a = findCat(before)
    const b = findCat(after)
    const moved = a && b && (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 0.5)
    const audio = audioRef.current
    if (moved && !piloting) audio?.step()
    if (ev.kicked) audio?.kick()
    if (a) {
      const cx = Math.round(a.x) - 2
      const cy = Math.round(a.y) - 1
      const box = [cx - 2, cy - 2, cx + CAT_W + 1, cy + CAT_H + 1]
      if (countIn(before, FISH, ...box) >= 2 && countIn(after, FISH, ...box) === 0) {
        audio?.eat()
        if (!piloting && action) complete('feed')
      }
      if (action && !moved && !piloting) {
        audio?.bump()
        // which painted wall did it stop against?
        const [dx, dy] = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]][action]
        let hit = false
        for (let j = -1; j <= CAT_H; j++) {
          for (let i = -1; i <= CAT_W; i++) {
            const inside = i >= 0 && i < CAT_W && j >= 0 && j < CAT_H
            if (inside) continue
            if (dx && Math.sign(i - (dx > 0 ? CAT_W - 1 : 0)) !== dx) continue
            if (dy && Math.sign(j - (dy > 0 ? CAT_H - 1 : 0)) !== dy) continue
            const x = cx + i
            const y = cy + j
            if (x < 0 || y < 0 || x >= W || y >= H) continue
            if (s.painted[y * W + x] && after[y * W + x] === WALL) hit = true
          }
        }
        if (hit) complete('wall')
      }
    }
    if (!piloting && action && moved) {
      input.moves++
      if (input.moves >= 12) complete('steer')
    }

    // rot, then heal
    if (L.dreamer === 'naive' && L.temp > 0 && rot >= ROT_ARM) {
      s.armed = true
      s.rotPeak = Math.max(s.rotPeak, rot)
    }
    if (s.armed && L.dreamer === 'hardened' && rot <= s.rotPeak * 0.5) {
      s.armed = false
      complete('rot')
    }
    // lucid record: ticks of real dreaming with the room still whole
    if (L.temp >= 0.8 && rot < 0.03) s.streak++
    else s.streak = 0
    if (L.lucid && s.streak > saveRef.current.record) {
      const next = { ...saveRef.current, record: s.streak }
      saveRef.current = next
      if (s.streak % 10 === 0) {
        setSave(next)
        writeSave(next)
      }
    }

    audio?.setRot(rot, unsure)
    setHud({ tick: s.tick, rot, unsure, ms, action, pilot: piloting, moves: input.moves, streak: s.streak, armed: s.armed, peak: s.rotPeak, cat: b ? `${b.x.toFixed(1)},${b.y.toFixed(1)}` : '' })
    setRotTrack(tr => {
      const n = tr.length > 119 ? tr.slice(tr.length - 119) : tr.slice()
      n.push(rot)
      return n
    })
    setPulse(p => p + 1)
    busyRef.current = false
  }, [complete])

  // ---- drawing ----------------------------------------------------------------
  const drawRef = useRef(null)
  useEffect(() => {
    const off = document.createElement('canvas')
    off.width = W
    off.height = H
    const offCtx = off.getContext('2d')
    const img = offCtx.createImageData(W, H)
    const doubt = document.createElement('canvas')
    doubt.width = W
    doubt.height = H
    const doubtCtx = doubt.getContext('2d')
    const doubtImg = doubtCtx.createImageData(W, H)
    const small = document.createElement('canvas')
    small.width = W
    small.height = H
    const smallCtx = small.getContext('2d')
    const smallImg = smallCtx.createImageData(W, H)

    drawRef.current = time => {
      const s = simRef.current
      const L = liveRef.current
      const rgb = L.lucid ? LUCID_RGB : DREAM_RGB
      const canvas = mainRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        const size = canvas.width
        const cell = size / W
        paintFrame(offCtx, img, s.cur, rgb)
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(off, 0, 0, size, size)
        // the pixel grid: a dream made of tiles
        if (cell >= 6) {
          ctx.strokeStyle = 'rgba(8, 4, 18, 0.32)'
          ctx.lineWidth = Math.max(1, cell * 0.07)
          ctx.beginPath()
          for (let i = 1; i < W; i++) {
            ctx.moveTo(i * cell, 0)
            ctx.lineTo(i * cell, size)
            ctx.moveTo(0, i * cell)
            ctx.lineTo(size, i * cell)
          }
          ctx.stroke()
        }
        // doubt lens: entropy of every pixel's prediction, as a haze
        if (L.lens.doubt && s.hasLogits) {
          const d = doubtImg.data
          const wob = L.reduced ? 0 : time * 0.0006
          for (let p = 0; p < HW; p++) {
            const u = Math.min(1, Math.sqrt(s.unsure[p]) * 1.6)
            const hue = (p % W) * 0.13 + ((p / W) | 0) * 0.07 + wob
            d[p * 4] = 160 + 95 * Math.sin(hue)
            d[p * 4 + 1] = 120 + 110 * Math.sin(hue + 2.1)
            d[p * 4 + 2] = 200 + 55 * Math.sin(hue + 4.2)
            d[p * 4 + 3] = u * 235
          }
          doubtCtx.putImageData(doubtImg, 0, 0)
          ctx.save()
          ctx.imageSmoothingEnabled = true
          ctx.globalCompositeOperation = 'screen'
          ctx.filter = `blur(${Math.max(2, cell * 0.5)}px)`
          ctx.drawImage(doubt, 0, 0, size, size)
          ctx.filter = 'none'
          ctx.globalCompositeOperation = 'source-over'
          ctx.imageSmoothingEnabled = false
          ctx.restore()
          // guesses: pixels drawn from a weak vote get a bright rim
          ctx.strokeStyle = 'rgba(255, 244, 200, 0.85)'
          ctx.lineWidth = Math.max(1, cell * 0.12)
          ctx.beginPath()
          for (let p = 0; p < HW; p++) {
            if (s.conf[p] < 0.5) ctx.rect((p % W) * cell + cell * 0.15, ((p / W) | 0) * cell + cell * 0.15, cell * 0.7, cell * 0.7)
          }
          ctx.stroke()
        }
        // where the dream and the waking room disagree
        if (L.lens.diff && !L.lucid) {
          ctx.fillStyle = 'rgba(255, 60, 140, 0.9)'
          const m = Math.max(1.5, cell * 0.22)
          for (let p = 0; p < HW; p++) {
            if (s.painted[p] || s.cur[p] === s.eng[p]) continue
            const x = (p % W) * cell
            const y = ((p / W) | 0) * cell
            ctx.fillRect(x, y, m, m)
            ctx.fillRect(x + cell - m, y + cell - m, m, m)
          }
        }
        // a halo on the dreamer's cat, wherever the dream currently puts it
        const me = findCat(s.cur)
        if (me && me.n <= 6) {
          const gx = (me.x + 0.5) * cell
          const gy = (me.y + 1) * cell
          const pulse = L.reduced ? 1 : 0.85 + 0.15 * Math.sin(time * 0.003)
          const halo = ctx.createRadialGradient(gx, gy, cell, gx, gy, cell * 7)
          halo.addColorStop(0, L.lucid ? `rgba(255, 220, 140, ${0.3 * pulse})` : `rgba(141, 255, 176, ${0.26 * pulse})`)
          halo.addColorStop(1, 'rgba(141, 255, 176, 0)')
          ctx.save()
          ctx.globalCompositeOperation = 'screen'
          ctx.fillStyle = halo
          ctx.fillRect(gx - cell * 7, gy - cell * 7, cell * 14, cell * 14)
          ctx.restore()
        }
        // the edge of the dream falls away into night
        const vg = ctx.createRadialGradient(size / 2, size / 2, size * 0.32, size / 2, size / 2, size * 0.74)
        vg.addColorStop(0, 'rgba(6, 3, 16, 0)')
        vg.addColorStop(1, L.lucid ? 'rgba(40, 14, 20, 0.42)' : 'rgba(6, 3, 16, 0.5)')
        ctx.fillStyle = vg
        ctx.fillRect(0, 0, size, size)
        // inspector: a pixel, its receptive field
        if (L.inspect) {
          const { x, y } = L.inspect
          const r = (RECEPTIVE - 1) / 2
          ctx.strokeStyle = 'rgba(141, 255, 176, 0.55)'
          ctx.setLineDash([cell * 0.6, cell * 0.4])
          ctx.lineWidth = Math.max(1, cell * 0.1)
          ctx.strokeRect(Math.max(0, x - r) * cell, Math.max(0, y - r) * cell, (Math.min(W - 1, x + r) - Math.max(0, x - r) + 1) * cell, (Math.min(H - 1, y + r) - Math.max(0, y - r) + 1) * cell)
          ctx.setLineDash([])
          ctx.strokeStyle = '#fff'
          ctx.lineWidth = Math.max(1.5, cell * 0.16)
          ctx.strokeRect(x * cell, y * cell, cell, cell)
        }
      }
      const twin = twinRef.current
      if (twin) {
        const ctx = twin.getContext('2d')
        paintFrame(smallCtx, smallImg, s.eng, WAKE_RGB, d => {
          for (let p = 0; p < HW; p++) {
            if (s.painted[p] || s.cur[p] === s.eng[p]) continue
            d[p * 4] = 255
            d[p * 4 + 1] = 60
            d[p * 4 + 2] = 140
          }
        })
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(small, 0, 0, twin.width, twin.height)
      }
      const strip = [s.inPrev, s.inCur, s.cur]
      stripRefs.forEach((ref, i) => {
        const c = ref.current
        if (!c) return
        const ctx = c.getContext('2d')
        paintFrame(smallCtx, smallImg, strip[i], rgb)
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(small, 0, 0, c.width, c.height)
      })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- canvas sizing ----------------------------------------------------------
  useEffect(() => {
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const c = mainRef.current
      if (c) {
        const css = c.clientWidth
        const px = Math.max(W, Math.round(css * dpr / W) * W)
        if (c.width !== px) {
          c.width = px
          c.height = px
        }
      }
      for (const ref of [twinRef, ...stripRefs]) {
        const el = ref.current
        if (!el) continue
        const px = Math.max(W, Math.round(el.clientWidth * dpr / W) * W)
        if (el.width !== px) {
          el.width = px
          el.height = px
        }
      }
    }
    fit()
    const ro = new ResizeObserver(fit)
    if (mainRef.current) ro.observe(mainRef.current)
    if (twinRef.current) ro.observe(twinRef.current)
    return () => ro.disconnect()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lucid])

  // ---- the loop -----------------------------------------------------------------
  useEffect(() => {
    let raf = 0
    let lastTick = 0
    let lastDraw = 0
    const loop = time => {
      raf = requestAnimationFrame(loop)
      const L = liveRef.current
      const every = L.reduced ? 160 : 110
      if (L.status === 'ready' && !L.paused && time - lastTick >= every) {
        lastTick = time
        tick()
      }
      if (time - lastDraw >= 16) {
        lastDraw = time
        drawRef.current?.(time)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [tick])

  // ---- probabilities for the inspected pixel ------------------------------------
  useEffect(() => {
    const s = simRef.current
    if (!inspect || !s.hasLogits) {
      setProbs(null)
      return
    }
    const p = inspect.y * W + inspect.x
    const l = s.logits.subarray(p * K, p * K + K)
    const m = Math.max(...l)
    const e = Array.from(l, v => Math.exp(v - m))
    const z = e.reduce((a, b) => a + b, 0)
    setProbs({ p: e.map(v => v / z), pick: s.cur[p], truth: s.eng[p] })
  }, [inspect, pulse])

  // ---- audio --------------------------------------------------------------------
  const wakeAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = createDreamAudio()
      audioRef.current?.setMuted(muted)
    }
    audioRef.current?.resume()
  }, [muted])
  useEffect(() => audioRef.current?.setMuted(muted), [muted])
  useEffect(() => () => audioRef.current?.close(), [])

  // ---- actions --------------------------------------------------------------------
  const touchInput = useCallback(() => {
    inputRef.current.last = performance.now()
    wakeAudio()
  }, [wakeAudio])
  const press = useCallback(dir => {
    touchInput()
    inputRef.current.held = dir
    inputRef.current.pending = dir
  }, [touchInput])
  const release = useCallback(dir => {
    if (inputRef.current.held === dir) inputRef.current.held = 0
  }, [])

  const wake = useCallback(() => {
    touchInput()
    const s = simRef.current
    s.prev.set(s.engPrev)
    s.cur.set(s.eng)
    s.painted.fill(0)
    s.unsure.fill(0)
    s.conf.fill(1)
    s.armed = false
    s.rotPeak = 0
    s.streak = 0
    audioRef.current?.wake()
    setRotTrack([])
    setFlash({ id: 'wake', text: 'woken: the dream starts again from the waking frame', at: Date.now() })
  }, [touchInput])

  const newRoom = useCallback(() => {
    touchInput()
    roomRef.current += 1
    resetSim(roomRef.current)
    setRotTrack([])
    setInspect(null)
  }, [resetSim, touchInput])

  const stepOnce = useCallback(() => {
    touchInput()
    setPaused(true)
    tick()
  }, [tick, touchInput])

  const pickTool = useCallback(id => {
    setTool(id)
    if (id !== 'steer') setInspect(null)
  }, [])

  // keyboard
  useEffect(() => {
    const down = e => {
      if (e.target.closest?.('input, textarea, select')) return
      if (e.target.closest?.('[role="menu"], #experiment-nav-panel')) return
      const dir = DIRKEYS[e.code]
      if (dir) {
        e.preventDefault()
        if (!e.repeat) press(dir)
        else inputRef.current.held = dir
        return
      }
      if (e.code === 'Space') {
        e.preventDefault()
        touchInput()
        setPaused(p => !p)
      } else if (e.code === 'Period') {
        e.preventDefault()
        stepOnce()
      } else if (e.code === 'KeyQ') {
        wake()
      } else if (e.code === 'KeyN') {
        touchInput()
        setDreamer(d => (d === 'hardened' ? 'naive' : 'hardened'))
      } else {
        const t = TOOLS.find(x => `Digit${x.key}` === e.code)
        if (t) pickTool(t.id)
      }
    }
    const up = e => {
      const dir = DIRKEYS[e.code]
      if (dir) release(dir)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [press, release, stepOnce, wake, pickTool, touchInput])

  // painting and looking
  const cellAt = e => {
    const r = mainRef.current.getBoundingClientRect()
    const x = Math.floor((e.clientX - r.left) / r.width * W)
    const y = Math.floor((e.clientY - r.top) / r.height * H)
    return x >= 0 && y >= 0 && x < W && y < H ? { x, y } : null
  }
  const stamp = (cell, kind) => {
    const s = simRef.current
    const put = (x, y, v) => {
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return
      const p = y * W + x
      if (s.cur[p] === CAT || s.cur[p] === EYE) return
      s.cur[p] = v
      s.prev[p] = v
      s.painted[p] = 1
    }
    const { x, y } = cell
    if (kind === 'wall' || kind === 'erase') {
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) put(x + i, y + j, kind === 'wall' ? WALL : FLOOR)
    } else if (kind === 'fish') {
      put(x - 1, y, FISH)
      put(x, y, FISH)
      put(x - 1, y + 1, FISH)
      put(x, y + 1, FISH)
      put(x + 1, y + 1, FISH)
    } else if (kind === 'yarn') {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) put(x + i, y + j, YARN)
    }
  }
  const onPointerDown = e => {
    touchInput()
    const cell = cellAt(e)
    if (!cell) return
    if (tool === 'steer') {
      setInspect(i => (i && i.x === cell.x && i.y === cell.y && e.pointerType !== 'mouse' ? null : cell))
      return
    }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    paintRef.current = cell
    stamp(cell, tool)
  }
  const onPointerMove = e => {
    const cell = cellAt(e)
    if (tool === 'steer') {
      if (e.pointerType === 'mouse' && cell) setInspect(cell)
      return
    }
    if (!paintRef.current || !cell || (tool !== 'wall' && tool !== 'erase')) return
    // fill the gap since the last sample so fast strokes stay unbroken
    const from = paintRef.current
    const n = Math.max(Math.abs(cell.x - from.x), Math.abs(cell.y - from.y))
    for (let i = 1; i <= n; i++) stamp({ x: Math.round(from.x + (cell.x - from.x) * i / n), y: Math.round(from.y + (cell.y - from.y) * i / n) }, tool)
    paintRef.current = cell
  }
  const onPointerUp = () => {
    paintRef.current = null
  }

  useEffect(() => {
    if (!flash) return undefined
    const id = setTimeout(() => setFlash(null), 3200)
    return () => clearTimeout(id)
  }, [flash])

  const takeControls = () => {
    touchInput()
    stageRef.current?.focus()
  }

  const resetTrials = () => {
    const next = { done: {}, record: 0 }
    saveRef.current = next
    setSave(next)
    writeSave(next)
  }

  const pct = v => `${(v * 100).toFixed(1)}%`
  const spark = rotTrack.length > 1
    ? rotTrack.map((v, i) => `${(i / 119) * 200},${40 - Math.min(1, v / 0.15) * 38}`).join(' ')
    : ''
  const toolNote = TOOLS.find(t => t.id === tool).note

  return (
    <div className={`lf-root ${reduced ? 'is-reduced' : ''} ${lucid ? 'is-lucid' : ''}`} data-testid="lucid-frame-root" data-backend={backend} data-status={status} data-tick={hud.tick} data-rot={hud.rot.toFixed(4)} data-cat={hud.cat}>
      <header className="lf-head">
        <div className="lf-title">
          <h1>lucid.frame()</h1>
          <p>Nothing in the big window is drawn by a game. Each frame is guessed by a neural network from the last two frames and your key.</p>
        </div>
        <div className="lf-nav"><ExperimentNav /></div>
      </header>

      <main className="lf-main">
        <section className="lf-dream-col" aria-label="The dream">
          <div
            className={`lf-stage tool-${tool}`}
            ref={stageRef}
            tabIndex={0}
            data-playground-surface
            data-testid="lf-stage"
            aria-label="The dreamt room. Arrow keys or WASD move the cat; space pauses; Q wakes the dream."
          >
            <canvas
              ref={mainRef}
              className="lf-canvas"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onPointerLeave={e => { if (e.pointerType === 'mouse' && tool === 'steer') setInspect(null) }}
              data-testid="lf-canvas"
            />
            <div className="lf-corner lf-tl">
              <span className={`lf-dot ${status === 'ready' && !paused ? 'is-live' : ''}`} />
              {status === 'loading' ? 'waking the dreamer…' : status === 'error' ? 'the dreamer is missing' : paused ? 'paused' : hud.pilot ? 'the cat is dreaming itself' : 'you are steering'}
            </div>
            <div className="lf-corner lf-tr" data-testid="lf-rot">
              {lucid ? <>lucid run <b>{hud.streak}</b></> : <>wrong vs waking <b>{pct(hud.rot)}</b></>}
            </div>
            <div className="lf-corner lf-bl">frame {hud.tick} · {ARROWS[hud.action]} · {dreamer} · {temp === 0 ? 'argmax' : `T ${temp.toFixed(2)}`}</div>
            {hud.pilot && status === 'ready' && (
              <button type="button" className="lf-take" onClick={takeControls} data-playground-primary data-testid="lf-take">take the controls</button>
            )}
            {flash && <div className="lf-flash" key={flash.at} data-testid="lf-flash">{flash.text}</div>}
            {inspect && probs && tool === 'steer' && (
              <div className={`lf-probe ${inspect.x > W / 2 ? 'is-left' : ''} ${inspect.y > H / 2 ? 'is-up' : ''}`} style={{ '--fx': (inspect.x + 0.5) / W, '--fy': (inspect.y + 0.5) / H }} data-testid="lf-probe">
                <div className="lf-probe-title">pixel {inspect.x},{inspect.y}: the vote</div>
                {probs.p.map((v, k) => (
                  <div className={`lf-bar ${k === probs.pick ? 'is-pick' : ''}`} key={COLOURS[k]}>
                    <span className="lf-swatch" style={{ background: `rgb(${(lucid ? LUCID_RGB : DREAM_RGB)[k].join(',')})` }} />
                    <span className="lf-bar-name">{COLOURS[k]}</span>
                    <span className="lf-bar-track"><span style={{ width: `${Math.max(1, v * 100)}%` }} /></span>
                    <span className="lf-bar-v">{v < 0.001 ? '<0.1' : (v * 100).toFixed(1)}</span>
                  </div>
                ))}
                <div className="lf-probe-foot">waking room says <b>{COLOURS[probs.truth]}</b> · sees {RECEPTIVE}×{RECEPTIVE} px</div>
              </div>
            )}
            {status === 'error' && <p className="lf-fallback" data-testid="lf-fallback">{note} The room cannot dream without its network. Reload to try again.</p>}
          </div>

          <div className="lf-controls-row">
            <div className="lf-pad" role="group" aria-label="Move the cat">
              {[[1, 'up', 'lf-up'], [3, 'left', 'lf-left'], [2, 'down', 'lf-down'], [4, 'right', 'lf-right']].map(([dir, label, cls]) => (
                <button
                  key={label}
                  type="button"
                  className={`lf-padbtn ${cls}`}
                  aria-label={`move ${label}`}
                  onPointerDown={e => { e.preventDefault(); press(dir) }}
                  onPointerUp={() => release(dir)}
                  onPointerLeave={() => release(dir)}
                  onPointerCancel={() => release(dir)}
                  onKeyDown={e => { if (e.key === 'Enter') press(dir) }}
                  onKeyUp={e => { if (e.key === 'Enter') release(dir) }}
                  data-testid={`lf-pad-${label}`}
                >{ARROWS[dir]}</button>
              ))}
            </div>
            <div className="lf-tools" role="radiogroup" aria-label="What your pointer does to the dream">
              {TOOLS.map(t => (
                <button key={t.id} type="button" role="radio" aria-checked={tool === t.id} className={`lf-tool ${tool === t.id ? 'is-on' : ''}`} onClick={() => pickTool(t.id)} data-playground-action={t.id === 'wall' ? 'paint-wall' : undefined} data-testid={`lf-tool-${t.id}`}>
                  <i className={`lf-ico ico-${t.id}`} aria-hidden="true" />{t.label}<kbd>{t.key}</kbd>
                </button>
              ))}
            </div>
            <p className="lf-toolnote">{toolNote}</p>
          </div>

          <figure className="lf-strip" aria-label="What the network sees for one frame" data-testid="lf-strip">
            <div className="lf-strip-frame"><canvas ref={stripRefs[0]} /><span>frame t−1</span></div>
            <div className="lf-strip-frame"><canvas ref={stripRefs[1]} /><span>frame t</span></div>
            <div className="lf-strip-key"><b>{ARROWS[simRef.current.lastAction]}</b><span>your key</span></div>
            <div className="lf-net" key={pulse % 2} aria-hidden="true">
              {[1, 2, 4, 8, 1, 2].map((d, i) => <span key={i} style={{ '--i': i, '--d': d }}>{d}</span>)}
            </div>
            <div className="lf-strip-frame is-out"><canvas ref={stripRefs[2]} /><span>frame t+1, guessed</span></div>
            <figcaption>
              The whole memory of the dream is two frames and one key. Six 3×3 convolutions, spaced 1, 2, 4, 8, 1, 2 pixels apart, let each pixel look {RECEPTIVE} pixels wide. They score seven colours for every pixel, {params ? params.toLocaleString() : '56,359'} weights in all{backend === 'gpu' ? `, run as WGSL compute on your GPU (${hud.ms.toFixed(1)} ms a frame)` : backend === 'cpu' ? `, run on your CPU (${hud.ms.toFixed(0)} ms a frame)` : ''}.
            </figcaption>
          </figure>
        </section>

        <aside className="lf-side">
          <section className="lf-panel lf-trials" aria-label="Trials" data-testid="lf-trials">
            <h2>{lucid ? 'lucid' : 'four ways to wake up inside it'}</h2>
            <ol>
              {TRIALS.map(t => (
                <li key={t.id} className={`${done[t.id] ? 'is-done' : ''} ${nextTrial?.id === t.id ? 'is-next' : ''}`} data-testid={`lf-trial-${t.id}`}>
                  <span className="lf-check" aria-hidden="true">{done[t.id] ? '◆' : '◇'}</span>
                  <div>
                    <b>{t.title}</b>
                    {nextTrial?.id === t.id && <p>{t.hint}</p>}
                    {t.id === 'steer' && nextTrial?.id === 'steer' && <p className="lf-meter">{Math.min(12, hud.moves)} / 12 moves</p>}
                    {t.id === 'rot' && nextTrial?.id === 'rot' && <p className="lf-meter">{hud.armed ? `rotted to ${pct(hud.peak)}: now heal it with the hardened dreamer` : `wrong now ${pct(hud.rot)}, needs 5% on the naive dreamer`}</p>}
                  </div>
                </li>
              ))}
            </ol>
            {lucid && (
              <p className="lf-lucid-note" data-testid="lf-lucid">
                You broke it and mended it from the inside. The waking room has let go: now the dream is the only room. Keep the temperature at 0.8 or above and see how long it stays whole. Longest run: <b>{save.record}</b> frames.
                <button type="button" className="lf-link" onClick={resetTrials} data-testid="lf-reset-trials">start the trials again</button>
              </p>
            )}
          </section>

          <section className="lf-panel lf-dial" aria-label="The dreamer">
            <h2>the dreamer</h2>
            <div className="lf-seg" role="radiogroup" aria-label="Which network dreams">
              <button type="button" role="radio" aria-checked={dreamer === 'hardened'} className={dreamer === 'hardened' ? 'is-on' : ''} onClick={() => { touchInput(); setDreamer('hardened') }} data-testid="lf-dreamer-hardened">
                <b>hardened</b><span>trained on its own mistakes too: noisy memories in, clean frame out</span>
              </button>
              <button type="button" role="radio" aria-checked={dreamer === 'naive'} className={dreamer === 'naive' ? 'is-on' : ''} onClick={() => { touchInput(); setDreamer('naive') }} data-playground-action="naive" data-testid="lf-dreamer-naive">
                <b>naive</b><span>trained only on perfect memories; never saw itself wrong</span>
              </button>
            </div>
            <label className="lf-slider" htmlFor="lf-temp">
              <span>temperature <b>{temp === 0 ? '0 · always the likeliest colour' : `${temp.toFixed(2)} · each pixel rolls its own dice`}</b></span>
              <input id="lf-temp" type="range" min="0" max="1.6" step="0.05" value={temp} onChange={e => { touchInput(); setTemp(Number(e.target.value)) }} onPointerUp={e => e.currentTarget.blur()} data-testid="lf-temp" />
            </label>
            <div className="lf-row">
              <button type="button" className="lf-btn is-hot" onClick={wake} data-playground-action="wake" data-testid="lf-wake">wake it <kbd>Q</kbd></button>
              <button type="button" className="lf-btn" onClick={() => { touchInput(); setPaused(p => !p) }} aria-pressed={paused} data-testid="lf-pause">{paused ? 'resume' : 'pause'} <kbd>space</kbd></button>
              <button type="button" className="lf-btn" onClick={stepOnce} data-testid="lf-step">one frame <kbd>.</kbd></button>
              <button type="button" className="lf-btn" onClick={newRoom} data-playground-action="new-room" data-testid="lf-new-room">another room</button>
            </div>
            <div className="lf-row lf-lenses">
              <button type="button" className={`lf-btn ${lens.doubt ? 'is-on' : ''}`} aria-pressed={lens.doubt} onClick={() => setLens(l => ({ ...l, doubt: !l.doubt }))} data-testid="lf-lens-doubt">doubt haze</button>
              {!lucid && <button type="button" className={`lf-btn ${lens.diff ? 'is-on' : ''}`} aria-pressed={lens.diff} onClick={() => setLens(l => ({ ...l, diff: !l.diff }))} data-testid="lf-lens-diff">wrong pixels</button>}
              <button type="button" className={`lf-btn ${muted ? '' : 'is-on'}`} aria-pressed={!muted} onClick={() => setMuted(m => !m)} data-testid="lf-sound">sound</button>
            </div>
          </section>

          {!lucid && (
            <section className="lf-panel lf-twin" aria-label="The waking room" data-testid="lf-twin">
              <h2>the waking room</h2>
              <div className="lf-twin-body">
                <canvas ref={twinRef} aria-label="The real game state, for comparison" />
                <div>
                  <p>A plain game engine takes the same keys. The network never reads it. Pink marks every pixel where the dream has drifted from it. Your paint is left out of the count.</p>
                  <svg viewBox="0 0 200 42" className="lf-spark" aria-hidden="true">
                    <line x1="0" x2="200" y1={40 - (ROT_ARM / 0.15) * 38} y2={40 - (ROT_ARM / 0.15) * 38} className="lf-spark-arm" />
                    {spark && <polyline points={spark} />}
                  </svg>
                  <span className="lf-spark-label">wrong pixels, last 120 frames (dashes mark 5%)</span>
                </div>
              </div>
            </section>
          )}

          <section className="lf-panel lf-how" aria-label="How it works">
            <h2>what you are playing inside</h2>
            <p>
              A <b>world model</b>: a network that has learned a game well enough to stand in for it. Since 2024 this is how GameNGen ran DOOM as a diffusion model and how Genie 3 turns a prompt into a world you can walk through. This one is tiny, trained here on the waking room, and it guesses one colour per pixel instead of denoising a whole image, so you can see every vote.
            </p>
            <p>
              Its weak spot is the same as theirs. Every guess becomes the next frame's memory, so errors breed. The <b>hardened</b> dreamer was trained the way GameNGen trained against drift: its remembered frames were sprinkled with wrong pixels, and it still had to predict the clean next frame.
            </p>
            {note && <p className="lf-note">{note}</p>}
          </section>
        </aside>
      </main>
    </div>
  )
}
