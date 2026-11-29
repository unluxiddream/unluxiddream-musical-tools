import type { Letter, SpelledPitch } from '../../../../music/pitch'
import { signatureFifths, type Key } from './keys'

const SHARP_ORDER: readonly Letter[] = ['F', 'C', 'G', 'D', 'A', 'E', 'B']
const FLAT_ORDER: readonly Letter[] = ['B', 'E', 'A', 'D', 'G', 'C', 'F']

export function signatureAccidentals(key: Key | null): Record<Letter, number> {
  const out: Record<Letter, number> = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 }
  if (!key) return out
  const f = signatureFifths(key)
  if (f > 0) SHARP_ORDER.slice(0, f).forEach((l) => (out[l] = 1))
  if (f < 0) FLAT_ORDER.slice(0, -f).forEach((l) => (out[l] = -1))
  return out
}

export function displayedAccidental(p: SpelledPitch, sig: Record<Letter, number>): string | null {
  if (p.acc === sig[p.letter]) return null
  return { [-2]: 'bb', [-1]: 'b', 0: 'n', 1: '#', 2: '##' }[p.acc] ?? null
}

