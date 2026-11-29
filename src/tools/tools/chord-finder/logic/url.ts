import { LETTERS, midiOf, type Letter, type PitchName, type SpelledPitch } from '../../../../music/pitch'
import type { InputNote } from './detect'

/**
 * 다른 툴에서 코드 판별기를 열 때 쓰는 주소 파라미터.
 * ?notes=C4.E4.Gs4  (s = ♯, b = ♭, ss/bb = 겹임시표, 옥타브는 가온 도 = C4 기준)
 * 음만 받는다. Key는 넘기지 않는다.
 */
export const NOTES_PARAM = 'notes'
const MAX_NOTES = 12

function accText(acc: number): string {
  return acc > 0 ? 's'.repeat(acc) : 'b'.repeat(-acc)
}

export function encodeNotes(notes: readonly SpelledPitch[]): string {
  return notes.map((p) => `${p.letter}${accText(p.acc)}${p.octave}`).join('.')
}

/** 잘못된 값이 하나라도 있으면 전체를 무시한다 */
export function parseNotesParam(raw: string | null): InputNote[] | null {
  if (!raw) return null
  const parts = raw.split('.')
  if (parts.length === 0 || parts.length > MAX_NOTES) return null
  const out: InputNote[] = []
  const seen = new Set<number>()
  for (const part of parts) {
    const m = /^([A-G])(s{1,2}|b{1,2})?(-?\d)$/.exec(part)
    if (!m) return null
    const letter = m[1] as Letter
    if (!LETTERS.includes(letter)) return null
    const acc = m[2] ? (m[2][0] === 's' ? m[2].length : -m[2].length) : 0
    const name: PitchName = { letter, acc }
    const midi = midiOf({ ...name, octave: Number(m[3]) })
    if (midi < 21 || midi > 108) return null
    if (seen.has(midi)) continue
    seen.add(midi)
    out.push({ midi, name })
  }
  return out.sort((a, b) => a.midi - b.midi)
}
