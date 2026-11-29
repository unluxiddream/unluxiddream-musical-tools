import { describe, expect, it } from 'vitest'
import { parseNotes } from '../../../../music/notation/parse'
import { midiOf } from '../../../../music/pitch'
import { analyze, type Candidate, type InputNote } from './detect'
import { signatureFifths, tonicSpelling, type Key } from './keys'
import { chordName, DEFAULT_STYLE, intervalInfo, type NameStyle } from './naming'
import { romanNumeral } from './roman'

function input(text: string, typed = true): InputNote[] {
  const r = parseNotes(text, { naming: 'scientific', german: false, movableDo: null })
  return r.notes.map((n) => (typed ? { midi: midiOf(n), name: { letter: n.letter, acc: n.acc } } : { midi: midiOf(n) }))
}
const C: Key = { tonic: { letter: 'C', acc: 0 }, mode: 'major' }
function first(text: string, k: Key | null = null, style: NameStyle = DEFAULT_STYLE) {
  const a = analyze(input(text), { key: k, notation: 'classical' })
  const c = (a.kind === 'chord' || a.kind === 'interval' ? a.candidates[0] : undefined) as Candidate
  return k ? `${chordName(c, style)} ${romanNumeral(c, k, 'classical', style)}` : chordName(c, style)
}

describe('추가: 텐션, 7화음 종류 (조 지정 없음)', () => {
  it.each([
    ['C E G Bb D', 'C9'],
    ['C E G D', 'Cadd9'],
    ['C Eb G D', 'Cmadd9'],
    ['C E G A D', 'C6/9'],
    ['C Eb G B', 'CmM7'],
    ['C E Gb Bb', 'C7(♭5)'],
    ['C E Bb Db', 'C7(♭9)'],
    ['C E Bb D#', 'C7(#9)'],
    ['C E Bb Db F#', 'C7(♭9,#11)'],
    ['A C# E G Bb Eb F', 'A7(♭9,#11,♭13)'],
    ['C E Bb Db D# F# Ab', 'C7(♭9,#9,#11,♭13)'],
    ['C E G Bb D F#', 'C9(#11)'],
    ['C E Bb Db A', 'C13(♭9)'],
    ['C E G Bb D F# A', 'C13(#11)'],
    ['C E Bb D Ab', 'C9(♭13)'],
    ['E G# B D F F#', 'E7(♭9,9)'],
    ['C E G Bb D D#', 'C7(9,#9)'],
    ['C E G# Bb', 'Caug7'],
    ['C E G# B', 'CaugM7'],
    ['C F G Bb', 'C7sus4'],
    ['C D G', 'Csus2'],
    ['C F G', 'Csus4'],
    ['C E B D', 'CM9'],
    ['C Eb Bb D', 'Cm9'],
    ['C E Bb D A', 'C13'],
  ])('%s → %s', (text, name) => {
    expect(first(text)).toBe(name)
  })
})

describe('추가: 판단이 갈리는 사례 (모드별 1순위)', () => {
  const top = (text: string, notation: 'classical' | 'jazz') => {
    const a = analyze(input(text), { key: null, notation })
    return a.kind === 'chord' ? chordName(a.candidates[0], DEFAULT_STYLE) : ''
  }
  it('C B♭ D F: 클래식은 B♭add9/C (슬래시 코드), 재즈는 C11', () => {
    expect(top('C Bb D F', 'classical')).toBe('B♭add9/C')
    expect(top('C Bb D F', 'jazz')).toBe('C11')
  })
  it('C E G A: 클래식은 Am7/C, 재즈는 C6', () => {
    expect(top('C E G A', 'classical')).toBe('Am7/C')
    expect(top('C E G A', 'jazz')).toBe('C6')
  })
})

describe('추가: C Major의 세컨더리, 차용', () => {
  it.each([
    ['E G# B', 'E V/vi'],
    ['C E G Bb', 'C7 V7/IV'],
    ['A C# E G', 'A7 V7/ii'],
    ['C# E G Bb', 'C#dim7 vii°7/ii'],
    ['D F Ab C', 'Dm7(♭5) iiø7'],
    ['Eb G Bb', 'E♭ ♭III'],
    ['D F A', 'Dm ii'],
  ])('%s → %s', (text, label) => {
    expect(first(text, C)).toBe(label)
  })
})

describe('추가: 으뜸음 철자와 조표', () => {
  it('임시표가 적은 쪽, 같으면 샤프 쪽', () => {
    expect(tonicSpelling(1, 'major')).toEqual({ letter: 'D', acc: -1 })
    expect(tonicSpelling(1, 'minor')).toEqual({ letter: 'C', acc: 1 })
    expect(tonicSpelling(6, 'major')).toEqual({ letter: 'F', acc: 1 })
    expect(tonicSpelling(10, 'major')).toEqual({ letter: 'B', acc: -1 })
    expect(tonicSpelling(8, 'minor')).toEqual({ letter: 'G', acc: 1 })
  })
  it('선법은 원래 장조의 조표', () => {
    expect(signatureFifths({ tonic: { letter: 'D', acc: 0 }, mode: 'dorian' })).toBe(0)
    expect(signatureFifths({ tonic: { letter: 'E', acc: 0 }, mode: 'phrygian' })).toBe(0)
    expect(signatureFifths({ tonic: { letter: 'A', acc: 0 }, mode: 'minor' })).toBe(0)
    expect(signatureFifths({ tonic: { letter: 'G', acc: 0 }, mode: 'mixolydian' })).toBe(0)
  })
})

describe('추가: 음정 이름', () => {
  const iv = (text: string, typed = true) => {
    const a = analyze(input(text, typed), { key: null, notation: 'classical' })
    if (a.kind !== 'interval') throw new Error(a.kind)
    return intervalInfo(a.low, a.high)
  }
  it('복음정은 그대로: C4 G5 = 완전12도', () => {
    expect(iv('C4 G5')).toEqual({ quality: 'P', number: 12 })
  })
  it('철자 없는 입력은 흔한 철자: C와 G#/A♭ = 단6도, C와 D#/E♭ = 단3도', () => {
    expect(iv('C G#', false)).toEqual({ quality: 'm', number: 6 })
    expect(iv('C D#', false)).toEqual({ quality: 'm', number: 3 })
  })
  it('철자를 입력하면 그대로: C G# = 증5도, C Gb = 감5도, F B = 증4도', () => {
    expect(iv('C G#')).toEqual({ quality: 'A', number: 5 })
    expect(iv('C Gb')).toEqual({ quality: 'd', number: 5 })
    expect(iv('F B')).toEqual({ quality: 'A', number: 4 })
  })
})

describe('추가: 표기 스타일', () => {
  const style = (patch: Partial<NameStyle>): NameStyle => ({ ...DEFAULT_STYLE, ...patch })
  it.each([
    ['C E G B', { maj7: 'maj7' }, 'Cmaj7'],
    ['C E G B', { maj7: '△7' }, 'C△7'],
    ['C E B D', { maj7: '△7' }, 'C△9'],
    ['C Eb G', { minor: '-' }, 'C-'],
    ['C Eb G Bb', { minor: 'mi' }, 'Cmi7'],
    ['C Eb Gb Bb', { halfDim: 'ø' }, 'Cø'],
    ['C Eb Gb', { dim: '°' }, 'C°'],
    ['C Eb Gb A', { dim: '°' }, 'C°7'],
    ['C E G#', { aug: '+' }, 'C+'],
  ] as const)('%s, %o → %s', (text, patch, name) => {
    expect(first(text, null, style(patch as Partial<NameStyle>))).toBe(name)
  })
})

describe('추가: 오선보 임시표', () => {
  it('조표에 있는 임시표는 생략, 다른 음에만 (제자리표 포함)', async () => {
    const { displayedAccidental, signatureAccidentals } = await import('./staff')
    const D: Key = { tonic: { letter: 'D', acc: 0 }, mode: 'major' }
    const sig = signatureAccidentals(D)
    expect(displayedAccidental({ letter: 'F', acc: 1, octave: 4 }, sig)).toBeNull()
    expect(displayedAccidental({ letter: 'F', acc: 0, octave: 4 }, sig)).toBe('n')
    expect(displayedAccidental({ letter: 'G', acc: 1, octave: 4 }, sig)).toBe('#')
    expect(displayedAccidental({ letter: 'B', acc: -1, octave: 4 }, signatureAccidentals(null))).toBe('b')
    expect(Object.values(signatureAccidentals({ tonic: { letter: 'D', acc: 0 }, mode: 'dorian' })).every((v) => v === 0)).toBe(true)
  })
})

describe('추가: 설정 저장값 검증', () => {
  it('깨진 값은 기본값으로, 정상 값은 그대로', async () => {
    const { DEFAULT_CHORD_SETTINGS, sanitizeChordSettings } = await import('./settings')
    expect(sanitizeChordSettings('x')).toEqual(DEFAULT_CHORD_SETTINGS)
    const s = sanitizeChordSettings({ tonicPc: 15, mode: 'nope', style: { maj7: 'X', minor: '-' } })
    expect(s.tonicPc).toBeNull()
    expect(s.mode).toBe('major')
    expect(s.style.maj7).toBe('M7')
    expect(s.style.minor).toBe('-')
    const ok = { ...DEFAULT_CHORD_SETTINGS, tonicPc: 9, mode: 'dorian', notation: 'jazz', naming: 'yamaha', german: true, midiDevice: 'abc' }
    expect(sanitizeChordSettings(JSON.parse(JSON.stringify(ok)))).toEqual(ok)
  })
})

describe('추가: 판별할 수 없는 음 조합', () => {
  it('맞는 코드가 없으면 후보가 비어 있다 (화면은 "판별할 수 없음" 안내)', () => {
    const a = analyze(input('C Db D Eb'), { key: null, notation: 'classical' })
    expect(a.kind).toBe('chord')
    expect(a.kind === 'chord' && a.candidates.length).toBe(0)
  })
})

describe('추가: 블루스식 ♭10, 입력 철자 우선', () => {
  const top = (text: string, typed = true) => {
    const a = analyze(input(text, typed), { key: null, notation: 'jazz' })
    return a.kind === 'chord' && a.candidates[0] ? chordName(a.candidates[0], DEFAULT_STYLE) : 'none'
  }
  it('G B D B♭ → G(♭10), G B D F B♭ → G7(♭10)', () => {
    expect(top('G B D Bb')).toBe('G(♭10)')
    expect(top('G B D F Bb')).toBe('G7(♭10)')
  })
  it('철자 없는 입력(건반)에서도 ♭10이 먼저', () => {
    expect(top('G B D Bb', false)).toBe('G(♭10)')
    expect(top('G B D F Bb', false)).toBe('G7(♭10)')
  })
  it('A#으로 입력하면 철자에 맞는 7(#9)가 먼저', () => {
    expect(top('G B D F A#')).toBe('G7(#9)')
  })
})

describe('추가: 클래식 표기의 하프 디미니시', () => {
  it('클래식에서는 설정과 관계없이 ø7, 재즈는 설정대로', () => {
    const a = analyze(input('C Eb Gb Bb'), { key: null, notation: 'classical' })
    const c = a.kind === 'chord' ? a.candidates[0] : null
    expect(c && chordName(c, { ...DEFAULT_STYLE, classical: true })).toBe('Cø7')
    expect(c && chordName(c, DEFAULT_STYLE)).toBe('Cm7(♭5)')
    expect(c && chordName(c, { ...DEFAULT_STYLE, halfDim: 'ø' })).toBe('Cø')
  })
})
