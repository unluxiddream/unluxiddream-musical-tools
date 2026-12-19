import { describe, expect, it } from 'vitest'
import { addRecord, isBetter, RECENT_LIMIT, type SetRecord, type ToolRecords } from './records'
import { currentStreak, formatScore, summarize } from './summary'
import { isPartial } from './types'

const g = (correct: boolean, error = 0) => ({ correct, error })

describe('세트 요약', () => {
  it('정답률, 평균 오차, 최장 연속 정답', () => {
    const s = summarize([g(true, 0.1), g(true, 0.2), g(false, 1.2), g(true, 0.1), g(true, 0), g(true, 0.4)])
    expect(s.correct).toBe(5)
    expect(s.total).toBe(6)
    expect(s.accuracy).toBeCloseTo(5 / 6)
    expect(s.meanError).toBeCloseTo(2 / 6)
    expect(s.bestStreak).toBe(3)
  })

  it('빈 세트', () => {
    expect(summarize([])).toEqual({ correct: 0, score: 0, total: 0, accuracy: 0, meanError: 0, bestStreak: 0 })
  })

  it('부분 점수: 점수는 합계, 정답률은 점수 기준, 부분 점수는 연속을 끊는다', () => {
    const p = (credit: number) => ({ correct: credit === 1, error: 0, credit })
    const s = summarize([p(1), p(1), p(2 / 3), p(1), p(0)])
    expect(s.correct).toBe(3)
    expect(s.score).toBeCloseTo(3 + 2 / 3)
    expect(s.accuracy).toBeCloseTo((3 + 2 / 3) / 5)
    expect(s.bestStreak).toBe(2)
    expect(currentStreak([p(1), p(0.5)])).toBe(0)
    expect(isPartial(p(0.5))).toBe(true)
    expect(isPartial(p(0))).toBe(false)
    expect(isPartial(p(1))).toBe(false)
  })

  it('점수 표시: 부분 점수 툴은 소수 한 자리', () => {
    expect(formatScore(3 + 2 / 3, true)).toBe('3.7')
    expect(formatScore(7, true)).toBe('7.0')
    expect(formatScore(7, false)).toBe('7')
  })

  it('현재 연속 정답', () => {
    expect(currentStreak([g(true), g(false), g(true), g(true)])).toBe(2)
    expect(currentStreak([g(true), g(false)])).toBe(0)
  })
})

describe('기록', () => {
  const rec = (correct: number, meanError: number, date = 0): SetRecord => ({ correct, total: 10, meanError, date })

  it('정답 수 우선, 같으면 평균 오차가 작은 쪽', () => {
    expect(isBetter(rec(8, 0.5), rec(7, 0.1))).toBe(true)
    expect(isBetter(rec(8, 0.3), rec(8, 0.4))).toBe(true)
    expect(isBetter(rec(8, 0.4), rec(8, 0.4))).toBe(false)
    expect(isBetter(rec(1, 9), null)).toBe(true)
  })

  it('부분 점수 기록은 점수로 비교한다', () => {
    expect(isBetter({ ...rec(5, 2), score: 7.3 }, { ...rec(6, 1), score: 7.1 })).toBe(true)
    expect(isBetter({ ...rec(5, 1), score: 7.3 }, { ...rec(5, 2), score: 7.3 })).toBe(true)
  })

  it('최고 기록 갱신과 최근 기록 누적', () => {
    let r: ToolRecords = {}
    let out = addRecord(r, 3, rec(6, 0.5, 1))
    expect(out.isNewBest).toBe(true)
    r = out.records
    out = addRecord(r, 3, rec(5, 0.2, 2))
    expect(out.isNewBest).toBe(false)
    expect(out.records[3]?.best?.date).toBe(1)
    expect(out.records[3]?.recent.map((x) => x.date)).toEqual([2, 1])
    expect(out.records[1]).toBeUndefined()
  })

  it('최근 기록은 최대 개수만 남긴다', () => {
    let r: ToolRecords = {}
    for (let i = 0; i < RECENT_LIMIT + 5; i++) r = addRecord(r, 1, rec(5, 0.5, i)).records
    expect(r[1]?.recent).toHaveLength(RECENT_LIMIT)
    expect(r[1]?.recent[0].date).toBe(RECENT_LIMIT + 4)
  })
})
