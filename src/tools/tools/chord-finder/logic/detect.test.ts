import { describe, expect, it } from 'vitest'
import { parseNotes } from '../../../../music/notation/parse'
import { midiOf, nameText, pitchText } from '../../../../music/pitch'
import { analyze, spellNotes, type Analysis, type Candidate, type InputNote } from './detect'
import { tonicSpelling, type Key, type Mode } from './keys'
import { chordName, DEFAULT_STYLE, intervalInfo } from './naming'
import type { Notation } from './rank'
import { romanNumeral } from './roman'

function input(text: string): InputNote[] {
  const r = parseNotes(text, { naming: 'scientific', german: false, movableDo: null })
  if (r.errors.length) throw new Error(JSON.stringify(r.errors))
  return r.notes.map((n) => ({ midi: midiOf(n), name: { letter: n.letter, acc: n.acc } }))
}

function keys(text: string): InputNote[] {
  return input(text).map((n) => ({ midi: n.midi }))
}

function key(tonic: string, mode: Mode): Key {
  const n = input(tonic)[0]
  return { tonic: n.name ?? tonicSpelling(n.midi, mode), mode }
}

function run(notes: InputNote[], k: Key | null = null, notation: Notation = 'classical') {
  const a = analyze(notes, { key: k, notation })
  const cs: Candidate[] = a.kind === 'chord' || a.kind === 'interval' ? a.candidates : []
  const label = (c: Candidate) => {
    const name = chordName(c, DEFAULT_STYLE)
    return k ? `${name} ${romanNumeral(c, k, notation, DEFAULT_STYLE)}` : name
  }
  return { a, cs, labels: cs.map(label), first: cs[0] ? label(cs[0]) : '' }
}

const C = key('C', 'major')
const Am = key('A', 'minor')

describe('조 지정 없음', () => {
  it('C E G → C, E G C → C/E', () => {
    expect(run(input('C E G')).first).toBe('C')
    expect(run(input('E G C')).first).toBe('C/E')
  })
  it('C E A → 클래식 1순위 Am/C, 재즈 1순위 C6', () => {
    expect(run(input('C E A'), null, 'classical').first).toBe('Am/C')
    expect(run(input('C E A'), null, 'jazz').first).toBe('C6')
    expect(run(input('C E A'), null, 'classical').labels).toContain('C6')
    expect(run(input('C E A'), null, 'jazz').labels).toContain('Am/C')
  })
  it('C E G# → Caug (베이스 기준 1순위)', () => {
    expect(run(input('C E G#')).first).toBe('Caug')
  })
  it('C E♭ G♭ A → Cdim7', () => {
    expect(run(input('C Eb Gb A')).first).toBe('Cdim7')
  })
  it('생략음 해석: C E B♭ → C7(no5)', () => {
    expect(run(input('C E Bb')).first).toBe('C7(no5)')
  })
})

describe('C Major', () => {
  it('G B D F → G7, V7', () => {
    expect(run(input('G B D F'), C).first).toBe('G7 V7')
  })
  it('B D F G (베이스 B) → V6/5', () => {
    expect(run(input('B D F G'), C).first).toBe('G7/B V6/5')
  })
  it('B D F A → viiø7', () => {
    expect(run(input('B D F A'), C).first).toBe('Bm7(♭5) viiø7')
  })
  it('D F# A C → V7/V', () => {
    expect(run(input('D F# A C'), C).first).toBe('D7 V7/V')
  })
  it('F# A C E♭ → vii°7/V', () => {
    expect(run(input('F# A C Eb'), C).first).toBe('F#dim7 vii°7/V')
  })
  it('A♭ C E♭ F# → Ger+6과 A♭7이 모두 후보, Ger+6이 위. 철자는 Ger+6이면 F#, A♭7이면 G♭', () => {
    const r = run(input('Ab C Eb F#'), C)
    const ger = r.cs.findIndex((c) => c.func.kind === 'aug6' && c.func.which === 'Ger')
    const ab7 = r.cs.findIndex((c) => c.type?.id === '7' && nameText(c.root) === 'A♭')
    expect(ger).toBe(0)
    expect(ab7).toBeGreaterThan(ger)
    const notes = input('Ab C Eb F#')
    expect(spellNotes(notes, r.cs[ger], C).map((p) => nameText(p))).toEqual(['A♭', 'C', 'E♭', 'F#'])
    expect(spellNotes(notes, r.cs[ab7], C).map((p) => nameText(p))).toEqual(['A♭', 'C', 'E♭', 'G♭'])
  })
  it('철자 없는 입력(건반)에서도 Ger+6, A♭7 철자가 해석을 따른다', () => {
    const notes = keys('Ab C Eb F#')
    const r = run(notes, C)
    expect(r.first).toBe('Ger+6 Ger+6')
    const ab7 = r.cs.find((c) => c.type?.id === '7')!
    expect(chordName(ab7, DEFAULT_STYLE)).toBe('A♭7')
    expect(spellNotes(notes, ab7, C).map((p) => nameText(p))).toEqual(['A♭', 'C', 'E♭', 'G♭'])
  })
  it('A♭ C D F# → Fr+6 (같은 소리의 7(♭5)도 후보)', () => {
    const r = run(input('Ab C D F#'), C)
    expect(r.first).toBe('Fr+6 Fr+6')
    expect(r.cs.some((c) => c.type?.id === '7b5')).toBe(true)
  })
  it('A♭ C F# → It+6 (같은 소리의 A♭7(no5)도 후보)', () => {
    const r = run(input('Ab C F#'), C)
    expect(r.first).toBe('It+6 It+6')
    expect(r.labels.some((l) => l.startsWith('A♭7(no5)'))).toBe(true)
  })
  it('F A♭ D♭ (베이스 F) → N6 (♭II6)', () => {
    const r = run(input('F Ab Db'), C)
    expect(r.cs[0].func.kind).toBe('neapolitan')
    expect(r.first).toBe('D♭/F ♭II6')
  })
  it('G C E (베이스 G) → I6/4가 위, 종지 6/4는 낮은 순위로 후보에 포함', () => {
    const r = run(input('G C E'), C)
    expect(r.first).toBe('C/G I6/4')
    const cad = r.cs.findIndex((c) => c.func.kind === 'cad64')
    expect(cad).toBeGreaterThan(0)
    expect(r.labels[cad]).toBe('C/G V6/4')
  })
  it('F A♭ C → iv (에올리안 차용)', () => {
    const r = run(input('F Ab C'), C)
    expect(r.first).toBe('Fm iv')
    expect(r.cs[0].func).toMatchObject({ kind: 'borrowed', mode: 'aeolian' })
  })
  it('B♭ D F → ♭VII 차용, A♭ C E♭ → ♭VI 차용', () => {
    const a = run(input('Bb D F'), C)
    expect(a.first).toBe('B♭ ♭VII')
    expect(a.cs[0].func.kind).toBe('borrowed')
    const b = run(input('Ab C Eb'), C)
    expect(b.first).toBe('A♭ ♭VI')
    expect(b.cs[0].func.kind).toBe('borrowed')
  })
})

describe('A minor', () => {
  it('E G# B D → V7', () => {
    expect(run(input('E G# B D'), Am).first).toBe('E7 V7')
  })
  it('C E G → III', () => {
    const r = run(input('C E G'), Am)
    expect(r.first).toBe('C III')
    expect(r.cs[0].func.kind).toBe('diatonic')
  })
  it('G B D → 에올리안 차용', () => {
    const r = run(input('G B D'), Am)
    expect(r.cs[0].func).toMatchObject({ kind: 'borrowed', mode: 'aeolian' })
  })
})

describe('D 도리안', () => {
  const Dd = key('D', 'dorian')
  it('D F A C → i7, G B D → IV', () => {
    expect(run(input('D F A C'), Dd).first).toBe('Dm7 i7')
    expect(run(input('G B D'), Dd).first).toBe('G IV')
  })
})

describe('로마숫자 예시 (클래식 / 재즈)', () => {
  const both = (text: string, k: Key) => [run(input(text), k, 'classical').first, run(input(text), k, 'jazz').first]
  it('C Major', () => {
    expect(both('C E G', C)).toEqual(['C I', 'C I'])
    expect(both('A C E', C)).toEqual(['Am vi', 'Am VIm'])
    expect(both('G B D F', C)).toEqual(['G7 V7', 'G7 V7'])
    expect(both('B D F A', C)).toEqual(['Bm7(♭5) viiø7', 'Bm7(♭5) VIIm7(♭5)'])
    expect(both('E G C', C)).toEqual(['C/E I6', 'C/E I/3'])
  })
  it('A minor', () => {
    expect(both('C E G', Am)).toEqual(['C III', 'C ♭III'])
    expect(both('A C E', Am)).toEqual(['Am i', 'Am Im'])
    expect(both('E G# B D', Am)).toEqual(['E7 V7', 'E7 V7'])
    expect(both('B D F A', Am)).toEqual(['Bm7(♭5) iiø7', 'Bm7(♭5) IIm7(♭5)'])
  })
})

describe('2음, 1음', () => {
  it('C G → 완전5도 + C5', () => {
    const r = run(input('C G'))
    expect(r.a.kind).toBe('interval')
    if (r.a.kind !== 'interval') return
    expect(intervalInfo(r.a.low, r.a.high)).toEqual({ quality: 'P', number: 5 })
    expect(r.first).toBe('C5')
  })
  it('파워코드가 아닌 2음은 음정만', () => {
    const r = run(input('C E'))
    expect(r.a.kind).toBe('interval')
    expect(r.cs).toEqual([])
  })
  it('1음 → 음 이름만', () => {
    const a: Analysis = analyze(input('F#3'), { key: null, notation: 'classical' })
    expect(a.kind).toBe('single')
    if (a.kind === 'single') expect(pitchText(a.note, 'scientific')).toBe('F#3')
  })
})
