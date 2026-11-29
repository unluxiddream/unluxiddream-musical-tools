import { describe, expect, it } from 'vitest'
import { parseNotes } from '../../../../music/notation/parse'
import { midiOf, nameText, type PitchName } from '../../../../music/pitch'
import { DEFAULT_STYLE } from '../../chord-finder/logic/naming'
import { SCALE_BY_ID, SCALES } from '../data/scales'
import { diatonicChords } from './chords'
import { findScales, groupMatches, summarize, type InputEvent, type Match } from './find'
import { degreesOf, maskOf, parseDegree, semisOf, stepsOf } from './formula'
import { inputReducer } from './input'
import { parentOf, relatedScales } from './relations'
import { autoTonic, placeScale, spellScale } from './spell'
import { parseDictionaryParams } from './url'
import { sanitizeScaleSettings, DEFAULT_SCALE_SETTINGS } from './settings'

const N = (s: string): PitchName => {
  const acc = s.slice(1)
  return { letter: s[0] as PitchName['letter'], acc: acc === '#' ? 1 : acc === 'b' ? -1 : acc === 'bb' ? -2 : acc === '##' ? 2 : 0 }
}
const sc = (id: string) => SCALE_BY_ID.get(id)!
const spell = (id: string, tonic: string) => spellScale(sc(id), N(tonic)).map(nameText).join(' ')
const PC: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 }
const events = (s: string): InputEvent[] => s.split(' ').map((n) => ({ midi: 60 + PC[n] }))
const has = (list: readonly Match[], id: string, tonicPc: number) => list.some((m) => m.scale.id === id && m.tonicPc === tonicPc)

describe('데이터 검증', () => {
  it('모든 음정 공식이 유효하다 (1로 시작, 올바른 도수, 중복 음 없음, 오름차순)', () => {
    for (const s of SCALES) {
      expect(s.formula[0], s.id).toBe('1')
      for (const t of s.formula) expect(parseDegree(t), `${s.id} ${t}`).not.toBeNull()
      const semis = semisOf(s)
      expect(new Set(semis).size, s.id).toBe(semis.length)
      for (let i = 1; i < semis.length; i++) expect(semis[i] > semis[i - 1], `${s.id} 오름차순`).toBe(true)
    }
  })
  it('id가 겹치지 않고 이름이 비어 있지 않다', () => {
    expect(new Set(SCALES.map((s) => s.id)).size).toBe(SCALES.length)
    for (const s of SCALES) {
      expect(s.name.ko.trim(), s.id).not.toBe('')
      expect(s.name.en.trim(), s.id).not.toBe('')
    }
  })
  it('modeOf가 가리키는 스케일의 해당 선법과 음 구성이 실제로 같다', () => {
    for (const s of SCALES) {
      if (!s.modeOf) continue
      const parent = sc(s.modeOf.id)
      expect(parent, s.id).toBeDefined()
      const p = semisOf(parent)
      const start = p[s.modeOf.degree - 1]
      const rotated = p.map((v) => (v - start + 12) % 12).sort((a, b) => a - b)
      expect(rotated, s.id).toEqual(semisOf(s))
    }
  })
  it('같은 음 구성끼리 연결된다', () => {
    const link = (a: string, at: string, b: string) => relatedScales(sc(a), N(at)).find((r) => r.scale.id === b)
    expect(link('major-pentatonic', 'C', 'yonanuki-major')?.sameFormula).toBe(true)
    expect(link('minor-pentatonic', 'A', 'minyo')?.sameFormula).toBe(true)
    expect(link('pyeongjo', 'G', 'ritsu')?.sameFormula).toBe(true)
    expect(link('gyemyeonjo', 'A', 'minor-pentatonic')?.sameFormula).toBe(true)
    // 선법 관계: A 단 펜타토닉 ↔ C 장 펜타토닉
    const r = link('minor-pentatonic', 'A', 'major-pentatonic')!
    expect(r.sameFormula).toBe(false)
    expect(nameText(r.tonic)).toBe('C')
    // 히라조시와 미야코부시는 같은 음 구성
    expect(link('hirajoshi', 'A', 'miyako-bushi')).toBeDefined()
  })
})

describe('찾기 (으뜸음 지정 없음)', () => {
  const input = summarize(events('C D E G A'))
  const r = findScales(input, null)
  it('C 장조, A 단 펜타토닉, C 장 펜타토닉이 결과에 있다', () => {
    expect(has(r.exact, 'major', 0)).toBe(true)
    expect(has(r.exact, 'minor-pentatonic', 9)).toBe(true)
    expect(has(r.exact, 'major-pentatonic', 0)).toBe(true)
  })
  it('C 장조, D 도리안, A 에올리안 등이 한 묶음', () => {
    const groups = groupMatches(r.exact, input)
    const g = groups.find((x) => x.items.some((m) => m.scale.id === 'major' && m.tonicPc === 0))!
    expect(has(g.items, 'dorian', 2)).toBe(true)
    expect(has(g.items, 'natural-minor', 9)).toBe(true)
    expect(has(g.items, 'locrian', 11)).toBe(true)
    // 묶음 안에서는 처음 입력한 음(C)이 으뜸음인 것이 위
    expect(g.items[0].tonicPc).toBe(0)
  })
  it('첫 묶음은 더 넣을 음이 없는 펜타토닉 묶음이고 C 장 펜타토닉이 맨 위', () => {
    const g = groupMatches(r.exact, input)[0]
    expect(g.missing).toBe(0)
    expect(g.items[0].scale.id).toBe('major-pentatonic')
    expect(g.items[0].tonicPc).toBe(0)
  })
  it('가장 많이 나온 음이 으뜸음인 스케일이 묶음 맨 위', () => {
    const inp = summarize(events('C D E G A A A'))
    const g = groupMatches(findScales(inp, null).exact, inp)[0]
    expect(g.items[0].scale.id).toBe('minor-pentatonic')
    expect(g.items[0].tonicPc).toBe(9)
  })
})

describe('찾기 (으뜸음 지정)', () => {
  it('으뜸음 A: C D E G A → 1순위 A 단 펜타토닉', () => {
    const r = findScales(summarize(events('C D E G A')), 9)
    expect(r.exact[0].scale.id).toBe('minor-pentatonic')
    expect(r.exact.every((m) => m.tonicPc === 9)).toBe(true)
  })
  it('으뜸음 C: C D♭ E G B♭ → 반-온 디미니시드와 프리지안 도미넌트', () => {
    const r = findScales(summarize(events('C Db E G Bb')), 0)
    expect(has(r.exact, 'diminished-half-whole', 0)).toBe(true)
    expect(has(r.exact, 'phrygian-dominant', 0)).toBe(true)
  })
  it('반음계는 찾기 결과에 나오지 않는다', () => {
    for (const inp of ['C', 'C C# D D# E F F# G G# A A# B', 'C E G']) {
      const s = summarize(events(inp))
      const r = findScales(s, null)
      expect([...r.exact, ...r.near].some((m) => m.scale.id === 'chromatic')).toBe(false)
    }
  })
  it('1음 다른 후보: 으뜸음 C, C D E F G A B C#', () => {
    const r = findScales(summarize(events('C D E F G A B C#')), 0)
    expect(r.exact.some((m) => m.size === 7)).toBe(false)
    const major = r.near.find((m) => m.scale.id === 'major')!
    expect(major).toBeDefined()
    expect(major.outside).toEqual([1])
  })
  it('1음 다른 후보에 정확히 맞는 스케일은 들어가지 않는다', () => {
    const r = findScales(summarize(events('C D E G A')), 0)
    expect(r.near.some((m) => m.outside.length !== 1)).toBe(false)
    expect(r.near.some((m) => m.scale.id === 'major-pentatonic')).toBe(false)
  })
  it('입력이 같으면 순서도 같다', () => {
    const a = findScales(summarize(events('D F A C')), null).exact.map((m) => `${m.scale.id}${m.tonicPc}`)
    const b = findScales(summarize(events('D F A C')), null).exact.map((m) => `${m.scale.id}${m.tonicPc}`)
    expect(a).toEqual(b)
  })
})

describe('철자', () => {
  it('F# 장조 = F# G# A# B C# D# E#', () => expect(spell('major', 'F#')).toBe('F# G# A# B C# D# E#'))
  it('G♭ 장조에 C♭', () => expect(spell('major', 'Gb')).toBe('G♭ A♭ B♭ C♭ D♭ E♭ F'))
  it('C 얼터드 = C D♭ E♭ F♭ G♭ A♭ B♭', () => expect(spell('altered', 'C')).toBe('C D♭ E♭ F♭ G♭ A♭ B♭'))
  it('7음 음계는 겹임시표를 그대로 둔다 (C 울트라로크리안의 B♭♭)', () => expect(spell('ultralocrian', 'C')).toBe('C D♭ E♭ F♭ G♭ A♭ B♭♭'))
  it('7음이 아니면 겹임시표만 단순하게 (G♭ 블루스: ♭3 B♭♭ → A, ♭5 D♭♭ → C)', () => expect(spell('minor-blues', 'Gb')).toBe('G♭ A C♭ C D♭ F♭'))
  it('C 반-온 디미니시드 = C D♭ D# E F# G A B♭', () => expect(spell('diminished-half-whole', 'C')).toBe('C D♭ D# E F# G A B♭'))
  it('입력한 철자를 우선한다', () => {
    const typed = new Map([[1, N('C#')]])
    expect(spellScale(sc('phrygian-dominant'), N('C'), typed).map(nameText).join(' ')).toBe('C C# E F G A♭ B♭')
  })
  it('으뜸음 철자 자동 선택: 임시표가 적은 쪽', () => {
    expect(nameText(autoTonic(sc('major'), 10))).toBe('B♭')
    expect(nameText(autoTonic(sc('natural-minor'), 1))).toBe('C#')
  })
  it('오선보 배치: 으뜸음부터 옥타브 위 으뜸음까지 올라간다', () => {
    const placed = placeScale(spellScale(sc('major'), N('B')))
    const midis = placed.map(midiOf)
    expect(midis[0]).toBe(59)
    expect(midis[7]).toBe(71)
    for (let i = 1; i < midis.length; i++) expect(midis[i]).toBeGreaterThan(midis[i - 1])
    expect(placeScale(spellScale(sc('major'), N('C')))[0].octave).toBe(4)
  })
})

describe('다이아토닉 코드', () => {
  const chords = (id: string, tonic: string, size: 3 | 4, notation: 'classical' | 'jazz' = 'classical') =>
    diatonicChords(spellScale(sc(id), N(tonic)), size, notation, DEFAULT_STYLE)
  it('C 장조 7화음', () => {
    expect(chords('major', 'C', 4).map((c) => c.name)).toEqual(['CM7', 'Dm7', 'Em7', 'FM7', 'G7', 'Am7', 'Bm7(♭5)'])
  })
  it('A 화성단음계 3화음의 III = Caug (클래식 로마숫자 III+)', () => {
    const c = chords('harmonic-minor', 'A', 3)[2]
    expect(c.name).toBe('Caug')
    expect(c.roman).toBe('III+')
  })
  it('A 화성단음계 7화음의 vii = G#dim7', () => expect(chords('harmonic-minor', 'A', 4)[6].name).toBe('G#dim7'))
  it('C 가락단음계 7화음의 III = E♭augM7', () => expect(chords('melodic-minor', 'C', 4)[2].name).toBe('E♭augM7'))
  it('재즈 로마숫자는 장음계 기준 ♭을 붙인다 (C 자연단음계의 ♭III)', () => {
    expect(chords('natural-minor', 'C', 4, 'jazz')[2].roman).toBe('♭IIIM7')
  })
  it('일반 코드가 안 되는 도수는 코드 판별기 해석을 괄호로', () => {
    const list = chords('hungarian-minor', 'C', 4)
    expect(list.some((c) => !c.regular && c.name.startsWith('('))).toBe(true)
  })
  it('7음 음계가 아니면 빈 목록', () => expect(chords('major-pentatonic', 'C', 3)).toEqual([]))
})

describe('입력', () => {
  it('미디 누적: 차례로 치면 쌓이고, 같은 음도 다시 쌓이며, 리셋하면 비워진다', () => {
    let s = inputReducer([], { type: 'midi', midi: 60 })
    s = inputReducer(s, { type: 'midi', midi: 62 })
    s = inputReducer(s, { type: 'midi', midi: 60 })
    expect(s.map((e) => e.midi)).toEqual([60, 62, 60])
    expect(summarize(s).counts.get(0)).toBe(2)
    expect(inputReducer(s, { type: 'reset' })).toEqual([])
  })
  it('화면 건반은 켜고 끄는 방식', () => {
    let s = inputReducer([], { type: 'toggle', midi: 64 })
    expect(s.length).toBe(1)
    s = inputReducer(s, { type: 'toggle', midi: 64 })
    expect(s.length).toBe(0)
  })
  it('텍스트 해석기 재사용: "도 레 미 솔 라", "ハ ニ ホ ト イ" → C D E G A', () => {
    for (const text of ['도 레 미 솔 라', 'ハ ニ ホ ト イ']) {
      const r = parseNotes(text, { naming: 'scientific', german: false, movableDo: null })
      expect(r.errors).toEqual([])
      const s = summarize(r.notes.map((p) => ({ midi: midiOf(p), name: { letter: p.letter, acc: p.acc } })))
      expect(s.pcs).toEqual([0, 2, 4, 7, 9])
    }
  })
})

describe('추가', () => {
  it('반음 배열 검산', () => {
    expect(semisOf(sc('lydian-dominant'))).toEqual([0, 2, 4, 6, 7, 9, 10])
    expect(semisOf(sc('altered'))).toEqual([0, 1, 3, 4, 6, 8, 10])
    expect(stepsOf(sc('harmonic-minor'))).toEqual([2, 1, 2, 2, 1, 3, 1])
    expect(maskOf(semisOf(sc('whole-tone')))).toBe(maskOf([0, 2, 4, 6, 8, 10]))
    expect(degreesOf(sc('ultralocrian'))[6].acc).toBe(-2)
  })
  it('선법 관계: D 도리안 → C 장조 2번째, E 프리지안 도미넌트 → A 화성단음계 5번째', () => {
    const d = parentOf(sc('dorian'), N('D'))!
    expect([d.scale.id, nameText(d.tonic), d.degree]).toEqual(['major', 'C', 2])
    const e = parentOf(sc('phrygian-dominant'), N('E'))!
    expect([e.scale.id, nameText(e.tonic), e.degree]).toEqual(['harmonic-minor', 'A', 5])
  })
  it('사전 주소: 잘못된 값은 무시', () => {
    expect(parseDictionaryParams(new URLSearchParams('tonic=Fs&scale=dorian'))).toEqual({ tonic: 'Fs', scaleId: 'dorian' })
    expect(parseDictionaryParams(new URLSearchParams('tonic=H&scale=nope'))).toEqual({ tonic: null, scaleId: null })
  })
  it('저장값 검증', () => {
    expect(sanitizeScaleSettings('x')).toEqual(DEFAULT_SCALE_SETTINGS)
    const s = sanitizeScaleSettings({ mode: 'dictionary', findTonic: 13, dictTonic: 'Gb', scaleId: 'nope', chordSize: 4, bpm: 999, repeat: true })
    expect(s).toEqual({ mode: 'dictionary', findTonic: null, dictTonic: 'Gb', scaleId: 'major', chordSize: 4, bpm: 240, repeat: true })
  })
})
