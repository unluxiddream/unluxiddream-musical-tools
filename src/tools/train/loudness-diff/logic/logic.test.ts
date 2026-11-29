import { describe, expect, it } from 'vitest'
import { dbToGain } from '../../../../audio/gain'
import { seededRng } from '../../../../lib/random'
import { isBetter } from '../../../../quiz/records'
import { summarize } from '../../../../quiz/summary'
import { DIFFICULTIES, type Difficulty } from '../../../../quiz/types'
import { choiceLabel, formatDb, formatSwitches } from './format'
import {
  GAP_DB,
  makeQuestion,
  ORIGIN_JITTER_DB,
  RANGE_DB,
  regularPairs,
  samePair,
  sideLevelDb,
  TRAP_LEVELS,
  TRAP_RATE,
  type LoudnessQuestion,
} from './questions'
import { gradeLoudness, isPassed, PASS_MARK } from './scoring'

const N = 2000

function generate(d: Difficulty, seed: number): LoudnessQuestion[] {
  const rng = seededRng(seed)
  const out: LoudnessQuestion[] = []
  let prev: LoudnessQuestion | undefined
  for (let i = 0; i < N; i++) {
    prev = makeQuestion(d, rng, prev)
    out.push(prev)
  }
  return out
}

describe('dB ↔ 선형 게인', () => {
  it('+6.02 dB ≈ 2배, −6.02 dB ≈ 0.5배, 0 dB = 1', () => {
    expect(dbToGain(6.02)).toBeCloseTo(2, 3)
    expect(dbToGain(-6.02)).toBeCloseTo(0.5, 3)
    expect(dbToGain(0)).toBe(1)
  })
})

describe.each(DIFFICULTIES)('문제 생성, 난이도 %i', (d) => {
  const qs = generate(d, 1000 + d)

  it('두 선택지 간격이 난이도별 값과 정확히 같다', () => {
    for (const q of qs) expect(Math.abs(q.choices[0] - q.choices[1])).toBe(GAP_DB[d])
  })

  it('모든 값이 −9 ~ +9 범위, 0.5 dB 단위', () => {
    for (const q of qs)
      for (const v of q.choices) {
        expect(Math.abs(v)).toBeLessThanOrEqual(RANGE_DB)
        expect(Number.isInteger(v * 2)).toBe(true)
      }
  })

  it('두 선택지가 모두 절댓값 1 dB 미만인 경우가 없다', () => {
    for (const q of qs) expect(q.choices.some((v) => Math.abs(v) >= 1)).toBe(true)
  })

  it('정답은 항상 두 선택지 중 하나이고, 왼쪽 비율은 45~55%', () => {
    let left = 0
    for (const q of qs) {
      expect(q.choices).toContain(q.answer)
      if (q.answer === q.choices[0]) left++
    }
    expect(left / N).toBeGreaterThan(0.45)
    expect(left / N).toBeLessThan(0.55)
  })

  it('연속한 두 문제의 선택지 쌍이 같지 않다', () => {
    for (let i = 1; i < qs.length; i++) expect(samePair(qs[i].choices, qs[i - 1].choices)).toBe(false)
  })

  it('원본 음량 무작위 값이 항상 ±3 dB 안', () => {
    for (const q of qs) expect(Math.abs(q.originDb)).toBeLessThanOrEqual(ORIGIN_JITTER_DB)
  })

  if (TRAP_LEVELS.includes(d)) {
    it('0 dB 함정 비율이 20% ± 3%이고, 함정이 아닌 문제에는 0이 없다 (추가)', () => {
      const traps = qs.filter((q) => q.choices.includes(0))
      expect(traps.length / N).toBeGreaterThan(TRAP_RATE - 0.03)
      expect(traps.length / N).toBeLessThan(TRAP_RATE + 0.03)
      for (const q of qs) expect(q.trap).toBe(q.choices.includes(0))
    })
  } else {
    it('0 dB 함정이 나오지 않는다', () => {
      for (const q of qs) expect(q.choices).not.toContain(0)
    })
  }
})

describe('문제 생성 세부 (추가)', () => {
  it('같은 시드면 같은 문제', () => {
    const strip = (q: LoudnessQuestion) => ({ ...q, id: 0 })
    expect(generate(3, 7).slice(0, 50).map(strip)).toEqual(generate(3, 7).slice(0, 50).map(strip))
  })

  it('최상에서 (−0.5, +0.5) 쌍은 후보에 없다', () => {
    expect(regularPairs(1).some(([a, b]) => a === -0.5 && b === 0.5)).toBe(false)
  })

  it('A는 원본 음량, D는 원본 음량 + 게인', () => {
    expect(sideLevelDb(2, 7, 'A')).toBe(2)
    expect(sideLevelDb(2, 7, 'D')).toBe(9)
    expect(sideLevelDb(-3, -9, 'D')).toBe(-12)
  })
})

describe('채점', () => {
  const q: LoudnessQuestion = { id: 1, choices: [3, 7], answer: 3, originDb: 0, trap: false }

  it('고른 값이 정답이면 맞음, 전환 횟수를 error 자리에 넣는다', () => {
    expect(gradeLoudness(q, { pick: 3, switches: 4 })).toEqual({ correct: true, error: 4 })
    expect(gradeLoudness(q, { pick: 7, switches: 1 })).toEqual({ correct: false, error: 1 })
  })

  it('8/10 이상 통과, 7/10 이하 미통과', () => {
    expect(PASS_MARK).toBe(8)
    expect(isPassed(8)).toBe(true)
    expect(isPassed(10)).toBe(true)
    expect(isPassed(7)).toBe(false)
    expect(isPassed(0)).toBe(false)
  })

  it('세트 평균 전환 횟수, 맞힌 개수가 같으면 전환이 적은 기록이 최고 기록 (추가)', () => {
    const s = summarize([
      { correct: true, error: 2 },
      { correct: false, error: 5 },
      { correct: true, error: 2 },
    ])
    expect(s.meanError).toBeCloseTo(3)
    const rec = (correct: number, meanError: number) => ({ correct, total: 10, meanError, date: 0 })
    expect(isBetter(rec(8, 2), rec(8, 3))).toBe(true)
    expect(isBetter(rec(8, 3), rec(8, 2))).toBe(false)
    expect(isBetter(rec(9, 9), rec(8, 1))).toBe(true)
  })
})

describe('표시 형식 (추가)', () => {
  it('dB 표시', () => {
    expect(formatDb(3)).toBe('+3 dB')
    expect(formatDb(-2.5)).toBe('−2.5 dB')
    expect(formatDb(0)).toBe('0 dB')
    expect(choiceLabel(0, '0 dB (차이 없음)')).toBe('0 dB (차이 없음)')
    expect(choiceLabel(-9, 'x')).toBe('−9 dB')
  })

  it('평균 전환 횟수', () => {
    expect(formatSwitches(3)).toBe('3.0')
    expect(formatSwitches(2.35)).toBe('2.4')
  })
})
