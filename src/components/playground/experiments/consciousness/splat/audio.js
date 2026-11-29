// A soft drone whose filter opens as the memory sharpens, a glassy tick for
// every growth of splats, a breath of noise when splats are forgotten, and a
// small chord when a keepsake holds.
export function createRecallAudio () {
  let ctx = null
  let master = null
  let filter = null
  let drone = []
  let muted = false

  const ensure = () => {
    if (ctx) return ctx
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.5
    master.connect(ctx.destination)
    filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 260
    filter.Q.value = 4
    const dg = ctx.createGain()
    dg.gain.value = 0.07
    filter.connect(dg).connect(master)
    drone = [55, 82.4, 110.2].map((f, i) => {
      const o = ctx.createOscillator()
      o.type = i === 1 ? 'triangle' : 'sawtooth'
      o.frequency.value = f
      o.detune.value = (i - 1) * 6
      o.connect(filter)
      o.start()
      return o
    })
    return ctx
  }

  const blip = (freq, dur = 0.5, gain = 0.12, type = 'sine') => {
    if (!ctx || muted) return
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  return {
    wake () {
      const c = ensure()
      if (c && c.state === 'suspended') c.resume()
    },
    setMuted (m) {
      muted = m
      if (master) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.05)
    },
    /** fidelity 0..1 opens the drone */
    fidelity (f) {
      if (!ctx) return
      filter.frequency.setTargetAtTime(220 + 2400 * Math.max(0, Math.min(1, f)) ** 2, ctx.currentTime, 0.25)
    },
    grow (count) {
      const scale = [0, 3, 5, 7, 10, 12, 15]
      blip(440 * 2 ** (scale[count % scale.length] / 12), 0.35, 0.07, 'triangle')
    },
    forget () {
      if (!ctx || muted) return
      const t = ctx.currentTime
      const len = Math.floor(ctx.sampleRate * 0.25)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
      const src = ctx.createBufferSource()
      src.buffer = buf
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1800
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.08, t)
      src.connect(bp).connect(g).connect(master)
      src.start(t)
    },
    keep () {
      [523.3, 659.3, 784].forEach((f, i) => setTimeout(() => blip(f, 1.2, 0.07), i * 90))
    },
    destroy () {
      drone.forEach(o => { try { o.stop() } catch { /* already stopped */ } })
      ctx?.close()
      ctx = null
    }
  }
}
