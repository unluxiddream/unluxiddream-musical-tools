import { describe, expect, it } from 'vitest'
import {
  beatSeconds,
  buildBasicBar,
  subdivisionAllowed,
  subdivisionOffsets,
  subdivisionOptions,
  type BasicBarInput,
} from './bar'
import { defaultAccents } from './meter'

const base: BasicBarInput = {
  quarterBpm: 120,
  meter: { num: 4, den: 4 },
  unit: 'unit',
  accents: defaultAccents({ num: 4, den: 4 }, 'unit'),
  sub: 1,
  swing: 50,
  sound: 'woodblock',
}
const times = (input: BasicBarInput) => buildBasicBar(input).clicks.map((c) => +c.at.toFixed(6))

describe('세분 선택지', () => {
  it('클릭 단위에 맞게', () => {
    expect(subdivisionOptions({ num: 4, den: 4 }, 'unit')).toEqual([1, 2, 3, 4])
    expect(subdivisionOptions({ num: 7, den: 8 }, 'big')).toEqual([1, 2, 3, 4])
    expect(subdivisionOptions({ num: 6, den: 8 }, 'big')).toEqual([1, 3, 6])
    expect(subdivisionOptions({ num: 6, den: 8 }, 'unit')).toEqual([1, 2])
  })

  it('클릭 간격이 60ms보다 짧아지면 쓸 수 없다', () => {
    // 4분음표 250 → 박 240ms. 4분할 60ms(가능), 6분할 40ms(불가)
    const b = beatSeconds(250, { num: 4, den: 4 }, 'unit')
    expect(subdivisionAllowed(4, b)).toBe(true)
    expect(subdivisionAllowed(1, 0.01)).toBe(true)
    expect(subdivisionAllowed(4, beatSeconds(251, { num: 4, den: 4 }, 'unit'))).toBe(false)
    // 6/8 큰 박, 점4분음표 = 200 → 박 300ms, 6분할 50ms(불가), 3분할 100ms(가능)
    const big = beatSeconds(300, { num: 6, den: 8 }, 'big')
    expect(big).toBeCloseTo(0.3)
    expect(subdivisionAllowed(6, big)).toBe(false)
    expect(subdivisionAllowed(3, big)).toBe(true)
  })
})

describe('박 안 클릭 위치', () => {
  it('세분', () => {
    expect(subdivisionOffsets(1)).toEqual([0])
    expect(subdivisionOffsets(3)).toEqual([0, 1 / 3, 2 / 3])
    expect(subdivisionOffsets(4)).toEqual([0, 0.25, 0.5, 0.75])
  })
  it('스윙은 두 번째 클릭의 위치', () => {
    expect(subdivisionOffsets(2, 50)).toEqual([0, 0.5])
    expect(subdivisionOffsets(2, 66)).toEqual([0, 0.66])
    expect(subdivisionOffsets(2, 90)).toEqual([0, 0.75])
    expect(subdivisionOffsets(2, 10)).toEqual([0, 0.5])
  })
})

describe('일반 메트로놈 마디', () => {
  it('4/4, 4분음표 120: 0.5초 간격, 마디 2초, 변경 지점은 박마다', () => {
    const bar = buildBasicBar(base)
    expect(bar.duration).toBe(2)
    expect(times(base)).toEqual([0, 0.5, 1, 1.5])
    expect(bar.cuts).toEqual([0, 0.5, 1, 1.5])
    expect(bar.clicks.map((c) => c.level)).toEqual(['strong', 'weak', 'weak', 'weak'])
  })

  it('2분할 + 스윙 60%', () => {
    const t = times({ ...base, sub: 2, swing: 60 })
    expect(t).toEqual([0, 0.3, 0.5, 0.8, 1, 1.3, 1.5, 1.8])
    expect(buildBasicBar({ ...base, sub: 2 }).clicks.map((c) => c.level).slice(0, 2)).toEqual(['strong', 'sub'])
  })

  it('스윙은 2분할에서만 적용된다', () => {
    expect(times({ ...base, sub: 4, swing: 70 }).slice(0, 4)).toEqual([0, 0.125, 0.25, 0.375])
  })

  it('6/8 큰 박: 2번 클릭, 점4분음표 길이', () => {
    // 4분음표 60 = 점4분음표 40 → 큰 박 1.5초
    const bar = buildBasicBar({ ...base, quarterBpm: 60, meter: { num: 6, den: 8 }, unit: 'big', accents: ['strong', 'medium'] })
    expect(bar.duration).toBe(3)
    expect(bar.clicks.map((c) => c.at)).toEqual([0, 1.5])
  })

  it('6/8 큰 박 3분할 = 모든 8분음표 위치', () => {
    const t = times({ ...base, meter: { num: 6, den: 8 }, unit: 'big', accents: ['strong', 'medium'], sub: 3 })
    expect(t).toEqual([0, 0.25, 0.5, 0.75, 1, 1.25])
  })

  it('무음 박은 세분 클릭도 내지 않는다', () => {
    const bar = buildBasicBar({ ...base, accents: ['strong', 'mute', 'weak', 'weak'], sub: 2 })
    expect(bar.clicks.map((c) => +c.at.toFixed(3))).toEqual([0, 0.25, 1, 1.25, 1.5, 1.75])
    // 무음이어도 박 표시 지점은 남는다
    expect(bar.cuts.length).toBe(4)
  })

  it('쓸 수 없는 세분은 없음으로 처리한다', () => {
    const bar = buildBasicBar({ ...base, quarterBpm: 300, sub: 4 })
    expect(bar.clicks.length).toBe(4)
  })

  it('선택지에 없는 세분은 없음으로 처리한다', () => {
    const bar = buildBasicBar({ ...base, meter: { num: 6, den: 8 }, unit: 'big', accents: ['strong', 'medium'], sub: 2 })
    expect(bar.clicks.length).toBe(2)
  })
})
