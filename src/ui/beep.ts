let ctx: AudioContext | undefined

/** iOS only lets audio start from a user gesture, so call this from the Done tap. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch { /* no audio available: the flash still works */ }
}

/** Three short beeps. */
export function beep() {
  if (!ctx) return
  const t0 = ctx.currentTime
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, t0 + i * 0.25)
    gain.gain.exponentialRampToValueAtTime(0.4, t0 + i * 0.25 + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.25 + 0.15)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t0 + i * 0.25)
    osc.stop(t0 + i * 0.25 + 0.2)
  }
}

/** Quick rising two-note chime for a personal record. Silent if audio was never unlocked. */
export function chime() {
  if (!ctx) return
  const t0 = ctx.currentTime
  ;[660, 990].forEach((f, i) => {
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.frequency.value = f
    gain.gain.setValueAtTime(0.0001, t0 + i * 0.14)
    gain.gain.exponentialRampToValueAtTime(0.3, t0 + i * 0.14 + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.14 + 0.3)
    osc.connect(gain).connect(ctx!.destination)
    osc.start(t0 + i * 0.14)
    osc.stop(t0 + i * 0.14 + 0.35)
  })
}
