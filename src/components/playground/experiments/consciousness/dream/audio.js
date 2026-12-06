// A quiet drone that opens as the one-step dream gets truer, a breath of
// filtered noise for the noise-to-dream sweep, and a small chord on keeping.
export function createDreamAudio () {
  let ctx = null
  let master = null
  let filter = null
  let muted = false
  const voices = []

  const start = () => {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume()
      return
    }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.5
    master.connect(ctx.destination)
    filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 220
    filter.Q.value = 4
    filter.connect(master)
    const drone = ctx.createGain()
    drone.gain.value = 0.05
    drone.connect(filter)
    ;[55, 82.5, 110.4].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = i === 1 ? 'triangle' : 'sawtooth'
      o.frequency.value = f
      o.detune.value = (i - 1) * 7
      o.connect(drone)
      o.start()
      voices.push(o)
    })
  }

  const noiseBuffer = () => {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    return b
  }

  return {
    start,
    setMuted (m) {
      muted = m
      if (master) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.05)
    },
    /** fidelity 0..1 opens the drone filter */
    setFidelity (f) {
      if (!ctx || !filter) return
      filter.frequency.setTargetAtTime(160 + 1400 * f * f, ctx.currentTime, 0.4)
    },
    breath (seconds = 2.4) {
      if (!ctx || muted) return
      const src = ctx.createBufferSource()
      src.buffer = noiseBuffer()
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.Q.value = 6
      const g = ctx.createGain()
      const t = ctx.currentTime
      bp.frequency.setValueAtTime(2600, t)
      bp.frequency.exponentialRampToValueAtTime(320, t + seconds)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.16, t + seconds * 0.3)
      g.gain.linearRampToValueAtTime(0, t + seconds)
      src.connect(bp).connect(g).connect(master)
      src.start(t)
      src.stop(t + seconds + 0.05)
    },
    tick (pitch = 1) {
      if (!ctx || muted) return
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const t = ctx.currentTime
      o.type = 'sine'
      o.frequency.setValueAtTime(880 * pitch, t)
      o.frequency.exponentialRampToValueAtTime(440 * pitch, t + 0.12)
      g.gain.setValueAtTime(0.08, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
      o.connect(g).connect(master)
      o.start(t)
      o.stop(t + 0.2)
    },
    keep () {
      if (!ctx || muted) return
      const t = ctx.currentTime
      ;[293.66, 369.99, 440, 587.33].forEach((f, i) => {
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.type = 'triangle'
        o.frequency.value = f
        g.gain.setValueAtTime(0, t + i * 0.09)
        g.gain.linearRampToValueAtTime(0.07, t + i * 0.09 + 0.04)
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 2.2)
        o.connect(g).connect(master)
        o.start(t + i * 0.09)
        o.stop(t + i * 0.09 + 2.3)
      })
    },
    destroy () {
      voices.forEach(v => { try { v.stop() } catch { /* already stopped */ } })
      ctx?.close()
      ctx = null
    }
  }
}
