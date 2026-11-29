import { midiOf, mod12, type PitchName, type SpelledPitch } from '../../../../music/pitch'
import { analyze, type Candidate } from '../../chord-finder/logic/detect'
import { chordName, type NameStyle } from '../../chord-finder/logic/naming'
import type { Notation } from '../../chord-finder/logic/rank'
import { degreeRoman, plainNumeral } from '../../chord-finder/logic/roman'
import { placeScale } from './spell'

export interface DiatonicChord {
  degree: number
  /** 쌓은 음 (낮은 음부터) */
  notes: SpelledPitch[]
  /** 코드 이름. 3도씩 쌓아 일반 코드가 안 되면 코드 판별기 1순위 해석을 괄호로 */
  name: string
  roman: string
  /** 그 도수를 근음으로 하는 기본형 코드로 읽혔는지 */
  regular: boolean
}

/**
 * 7음 음계의 각 음 위에 3도씩 쌓은 화음. 화성 분석은 코드 판별기 엔진(analyze)을 그대로 쓴다.
 * 7음이 아니면 빈 배열.
 */
export function diatonicChords(names: readonly PitchName[], size: 3 | 4, notation: Notation, style: NameStyle): DiatonicChord[] {
  if (names.length !== 7) return []
  const placed = placeScale(names).slice(0, 7)
  const at = (k: number): SpelledPitch => {
    const p = placed[k % 7]
    return { ...p, octave: p.octave + Math.floor(k / 7) }
  }
  return placed.map((root, degree) => {
    const notes = Array.from({ length: size }, (_, i) => at(degree + 2 * i))
    const analysis = analyze(
      notes.map((p) => ({ midi: midiOf(p), name: { letter: p.letter, acc: p.acc } })),
      { key: null, notation },
    )
    const list: Candidate[] = analysis.kind === 'chord' ? analysis.candidates : []
    const rootPc = mod12(midiOf(root))
    const pick = list.find((c) => c.rootPc === rootPc && c.bass.pc === rootPc && c.omitted.length === 0 && c.omittedSilent === 0)
    if (pick) {
      return { degree, notes, name: chordName(pick, style), roman: degreeRoman(pick, degree, names[0], notation, style), regular: true }
    }
    const top = list[0]
    return { degree, notes, name: top ? `(${chordName(top, style)})` : '(?)', roman: `(${plainNumeral(degree)})`, regular: false }
  })
}
