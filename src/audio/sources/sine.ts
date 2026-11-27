export function sineSource(frequency: number) {
  return (ctx: AudioContext): OscillatorNode => {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = frequency
    return osc
  }
}
