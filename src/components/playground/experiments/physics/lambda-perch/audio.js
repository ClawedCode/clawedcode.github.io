// Small Web Audio voice for the perch: thuds, snaps, a hook click and a settling chord.
export function createPerchAudio () {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  const ctx = new AC()
  const master = ctx.createGain()
  master.gain.value = 0.55
  master.connect(ctx.destination)
  const len = Math.floor(ctx.sampleRate * 0.6)
  const noise = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  let muted = false
  let lastThud = 0
  const live = () => !muted && ctx.state === 'running'

  const burst = (freq, q, gain, decay, type = 'lowpass') => {
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    src.connect(f).connect(g).connect(master)
    src.start(t)
    src.stop(t + decay + 0.05)
  }
  const tone = (freq, gain, decay, delay = 0, type = 'sine') => {
    const t = ctx.currentTime + delay
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + decay + 0.05)
  }

  return {
    resume () {
      if (ctx.state === 'suspended') ctx.resume()
    },
    setMuted (m) {
      muted = m
      master.gain.value = m ? 0 : 0.55
    },
    thud (load, mass) {
      if (!live()) return
      const now = ctx.currentTime
      if (now - lastThud < 0.045) return
      lastThud = now
      const level = Math.min(0.5, 0.04 + Math.log10(1 + load) * 0.08)
      const heavy = mass > 100
      burst(heavy ? 140 : 520 + Math.random() * 200, heavy ? 2 : 4, level, heavy ? 0.5 : 0.12)
      if (heavy) tone(48, level * 0.9, 0.7)
    },
    snap (load) {
      if (!live()) return
      burst(3200, 1.2, 0.5, 0.09, 'highpass')
      burst(900, 6, 0.3, 0.25, 'bandpass')
      tone(110 + Math.min(400, Math.log10(1 + load) * 60), 0.12, 0.3, 0, 'triangle')
    },
    hook () {
      if (!live()) return
      tone(660, 0.12, 0.25)
      tone(990, 0.08, 0.35, 0.05)
    },
    win () {
      if (!live()) return
      ;[293.66, 369.99, 440, 587.33].forEach((f, i) => tone(f, 0.11, 1.6, i * 0.09, 'triangle'))
    },
    fail () {
      if (!live()) return
      tone(196, 0.12, 0.6, 0, 'triangle')
      tone(185, 0.1, 0.8, 0.12, 'triangle')
    },
    destroy () {
      ctx.close()
    }
  }
}
