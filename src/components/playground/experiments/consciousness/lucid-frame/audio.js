// Sound for the dream room: soft cues for steps, bumps, fish and kicks, and
// a drone that sours as the dream rots. Built only after a visitor gesture.

export function createDreamAudio () {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  const ctx = new AC()
  const master = ctx.createGain()
  master.gain.value = 0.5
  master.connect(ctx.destination)

  // the room tone: two sines a fifth apart; rot detunes the upper one
  const droneGain = ctx.createGain()
  droneGain.gain.value = 0
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 700
  droneGain.connect(lp).connect(master)
  const lo = ctx.createOscillator()
  const hi = ctx.createOscillator()
  lo.frequency.value = 110
  hi.frequency.value = 165
  lo.connect(droneGain)
  hi.connect(droneGain)
  lo.start()
  hi.start()

  const blip = (freq, dur, type = 'sine', gain = 0.12, glide = 0) => {
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * glide), t + dur)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  return {
    resume: () => ctx.state === 'suspended' && ctx.resume(),
    setMuted: m => master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.05),
    setRot: (rot, unsure) => {
      const t = ctx.currentTime
      droneGain.gain.setTargetAtTime(0.025 + Math.min(0.05, unsure * 0.6), t, 0.3)
      hi.frequency.setTargetAtTime(165 * (1 + Math.min(0.09, rot * 0.9)), t, 0.4)
      lp.frequency.setTargetAtTime(500 + Math.min(2500, rot * 16000), t, 0.4)
    },
    step: () => blip(520 + Math.random() * 40, 0.05, 'triangle', 0.025),
    bump: () => blip(90, 0.18, 'sine', 0.2, 0.6),
    eat: () => {
      blip(660, 0.16, 'triangle', 0.1)
      setTimeout(() => blip(990, 0.22, 'triangle', 0.08), 90)
    },
    kick: () => blip(330, 0.09, 'square', 0.04, 1.6),
    wake: () => blip(220, 0.7, 'sawtooth', 0.05, 4),
    chime: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.5, 'sine', 0.07), i * 110)),
    close: () => {
      lo.stop()
      hi.stop()
      ctx.close()
    }
  }
}
