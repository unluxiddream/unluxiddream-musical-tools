import { describe, expect, it } from 'vitest'
import {
  accentsFromGroups,
  beatQuarters,
  beatsPerBar,
  defaultAccents,
  defaultReference,
  groupPresets,
  isCompound,
  nextLevel,
  parseGroups,
} from './meter'

const m = (num: number, den: 2 | 4 | 8 | 16) => ({ num, den })

describe('복합박자 판정', () => {
  it('분모 8, 16이고 분자가 6, 9, 12, 15', () => {
    for (const x of [m(6, 8), m(9, 8), m(12, 8), m(15, 8), m(6, 16), m(12, 16)]) expect(isCompound(x)).toBe(true)
  })
  it('그 외는 단순박자로 본다', () => {
    for (const x of [m(3, 8), m(6, 4), m(7, 8), m(5, 8), m(4, 4), m(12, 4), m(8, 8)]) expect(isCompound(x)).toBe(false)
  })
})

describe('클릭 단위', () => {
  it('6/8 큰 박 2번, 분모 음표마다 6번', () => {
    expect(beatsPerBar(m(6, 8), 'big')).toBe(2)
    expect(beatsPerBar(m(6, 8), 'unit')).toBe(6)
    expect(beatsPerBar(m(12, 8), 'big')).toBe(4)
    expect(beatsPerBar(m(12, 8), 'unit')).toBe(12)
  })
  it('단순박자에서는 큰 박을 골라도 분모 음표마다', () => {
    expect(beatsPerBar(m(7, 8), 'big')).toBe(7)
    expect(beatQuarters(m(7, 8), 'big')).toBe(0.5)
  })
  it('박 길이 (4분음표 단위)', () => {
    expect(beatQuarters(m(4, 4), 'unit')).toBe(1)
    expect(beatQuarters(m(6, 8), 'big')).toBe(1.5)
    expect(beatQuarters(m(6, 16), 'big')).toBe(0.75)
    expect(beatQuarters(m(2, 2), 'unit')).toBe(2)
  })
  it('기본 기준 음표', () => {
    expect(defaultReference(m(4, 4), 'big')).toBe('quarter')
    expect(defaultReference(m(6, 8), 'big')).toBe('quarter.')
    expect(defaultReference(m(6, 8), 'unit')).toBe('eighth')
    expect(defaultReference(m(9, 16), 'big')).toBe('eighth.')
    expect(defaultReference(m(7, 8), 'big')).toBe('eighth')
    expect(defaultReference(m(2, 2), 'unit')).toBe('half')
    expect(defaultReference(m(3, 16), 'unit')).toBe('sixteenth')
  })
})

describe('강세', () => {
  it('순환: 강 → 중 → 약 → 무음 → 강', () => {
    expect(nextLevel('strong')).toBe('medium')
    expect(nextLevel('medium')).toBe('weak')
    expect(nextLevel('weak')).toBe('mute')
    expect(nextLevel('mute')).toBe('strong')
  })

  it('그룹: 첫 박 강, 그룹 시작 중, 나머지 약', () => {
    expect(accentsFromGroups([3, 2])).toEqual(['strong', 'weak', 'weak', 'medium', 'weak'])
  })

  it('박자별 기본 강세', () => {
    expect(defaultAccents(m(4, 4), 'unit')).toEqual(['strong', 'weak', 'weak', 'weak'])
    expect(defaultAccents(m(5, 4), 'unit')).toEqual(['strong', 'weak', 'weak', 'medium', 'weak'])
    expect(defaultAccents(m(7, 8), 'unit')).toEqual(['strong', 'weak', 'medium', 'weak', 'medium', 'weak', 'weak'])
    // 6/8 분모 음표마다: 1, 4번째
    expect(defaultAccents(m(6, 8), 'unit')).toEqual(['strong', 'weak', 'weak', 'medium', 'weak', 'weak'])
    // 12/8: 1, 4, 7, 10번째
    const a = defaultAccents(m(12, 8), 'unit')
    expect(a.map((l, i) => (l !== 'weak' ? i + 1 : 0)).filter(Boolean)).toEqual([1, 4, 7, 10])
    // 큰 박: 첫 박 강, 나머지 큰 박 중
    expect(defaultAccents(m(6, 8), 'big')).toEqual(['strong', 'medium'])
    expect(defaultAccents(m(9, 8), 'unit')).toEqual(accentsFromGroups([3, 3, 3]))
    expect(defaultAccents(m(1, 4), 'unit')).toEqual(['strong'])
  })

  it('프리셋 목록', () => {
    expect(groupPresets(m(7, 8), 'unit').map((p) => p.id)).toEqual(['2+2+3', '3+2+2', '2+3+2', 'first'])
    expect(groupPresets(m(8, 8), 'unit').map((p) => p.id)).toEqual(['3+3+2', '3+2+3', '2+3+3', 'first'])
    expect(groupPresets(m(9, 8), 'unit').map((p) => p.id)).toEqual(['3+3+3', '2+2+2+3', 'first'])
    expect(groupPresets(m(9, 8), 'big')).toEqual([])
    expect(groupPresets(m(4, 4), 'unit')).toEqual([])
  })
})

describe('강세 그룹 문자열', () => {
  it('해석', () => {
    expect(parseGroups('3+3+2', 8)).toEqual({ ok: true, groups: [3, 3, 2] })
    expect(parseGroups(' 2 + 2 + 3 ', 7)).toEqual({ ok: true, groups: [2, 2, 3] })
    expect(parseGroups('2,3', 5)).toEqual({ ok: true, groups: [2, 3] })
    expect(parseGroups('4', 4)).toEqual({ ok: true, groups: [4] })
  })
  it('합이 박 수와 다르면 오류', () => {
    expect(parseGroups('3+3', 8)).toEqual({ ok: false, error: 'sum', sum: 6 })
  })
  it('형식 오류', () => {
    expect(parseGroups('', 4)).toEqual({ ok: false, error: 'empty' })
    expect(parseGroups('3+', 3)).toEqual({ ok: false, error: 'format' })
    expect(parseGroups('3+a', 4)).toEqual({ ok: false, error: 'format' })
    expect(parseGroups('0+4', 4)).toEqual({ ok: false, error: 'format' })
    expect(parseGroups('1.5+2.5', 4)).toEqual({ ok: false, error: 'format' })
  })
})
