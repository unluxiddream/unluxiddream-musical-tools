import type { SpelledPitch } from '../../../../music/pitch'

/**
 * 임시표: 조표 없이 모두 임시표로. 같은 마디에서 앞에 임시표가 붙은 글자가 다시 제자리음으로 나오면 제자리표.
 */
export function accidentals(notes: readonly SpelledPitch[]): (string | null)[] {
  const seen = new Map<string, number>()
  return notes.map((p) => {
    const k = `${p.letter}${p.octave}`
    const prev = seen.get(k)
    seen.set(k, p.acc)
    if (p.acc === 0) return prev !== undefined && prev !== 0 ? 'n' : null
    if (prev === p.acc) return null
    return p.acc > 0 ? '#'.repeat(p.acc) : 'b'.repeat(-p.acc)
  })
}
