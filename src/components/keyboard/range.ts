import { MIDDLE_C, PIANO_HIGH, PIANO_LOW } from '../../music/pitch'

export const MAX_OCTAVES = 4
export const MIN_WHITE = { mouse: 24, touch: 40 }

const START_MIN = 12
const START_MAX = PIANO_HIGH

export function octavesFor(width: number, touch: boolean): number {
  const min = touch ? MIN_WHITE.touch : MIN_WHITE.mouse
  for (let n = MAX_OCTAVES; n > 1; n--) if (width / (7 * n + 1) >= min) return n
  return 1
}

const toC = (midi: number) => midi - (((midi % 12) + 12) % 12)

export function clampStart(start: number, octaves: number): number {
  const max = Math.max(START_MIN, START_MAX - 12 * octaves)
  return Math.min(max, Math.max(START_MIN, toC(start)))
}

export function initialStart(octaves: number): number {
  return clampStart(MIDDLE_C - 12 * Math.floor((octaves - 1) / 2), octaves)
}

export function recenter(start: number, from: number, to: number): number {
  const center = start + 6 * from
  return clampStart(Math.round((center - 6 * to) / 12) * 12, to)
}

export function endOf(start: number, octaves: number): number {
  return start + 12 * octaves
}

export function playable(midi: number): boolean {
  return midi >= PIANO_LOW && midi <= PIANO_HIGH
}

export function offscreen(notes: Iterable<number>, start: number, octaves: number) {
  const end = endOf(start, octaves)
  const below = [...notes].filter((n) => n < start)
  const above = [...notes].filter((n) => n > end)
  return {
    below: below.length,
    above: above.length,
    toBelow: below.length ? clampStart(Math.max(...below) - 12 * octaves + 12, octaves) : start,
    toAbove: above.length ? clampStart(Math.min(...above), octaves) : start,
  }
}
