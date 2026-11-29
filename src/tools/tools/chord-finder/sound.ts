import { createPiano } from '../../../audio/piano'

const piano = createPiano('chord-finder')

export function playNotes(midis: number[], duration = 2): void {
  piano.play(midis, duration)
}

export function warmPiano(midis: number[]): void {
  piano.warm(midis)
}
