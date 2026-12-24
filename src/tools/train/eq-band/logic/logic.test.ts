import { describe, expect, it } from 'vitest'
import { seededRng } from '../../../../lib/random'
import { DIFFICULTIES } from '../../../../quiz/types'
import { bellDb, compensationGain } from './eq'
import { F_HI, F_LO, freqToX, gradeEq, LEVELS, makeQuestion, toleranceCents, xToFreq, type EqQuestion } from './questions'

const SR = 48000

describe('난이도', () => {
  it('최하~중은 부스트만, 상·최상은 부스트/컷', () => {
    expect(DIFFICULTIES.map((d) => LEVELS[d].cuts)).toEqual([false, false, false, true, true])
  })

  it('인정 범위는 사인파 주파수 찾기와 같다', () => {
    expect(DIFFICULTIES.map((d) => toleranceCents(LEVELS[d].tol))).toEqual([1200, 800, 600, 400, 200])
  })

  it('컷은 부스트보다 Q가 넓다', () => {
    for (const d of [4, 5] as const) expect(LEVELS[d].cutQ).toBeLessThan(LEVELS[d].q)
  })
})

describe('문제 만들기', () => {
  it('범위, 게인, 부스트/컷, Q', () => {
    const rng = seededRng(5)
    for (const d of DIFFICULTIES) {
      const lv = LEVELS[d]
      let cuts = 0
      const N = 2000
      for (let i = 0; i < N; i++) {
        const q = makeQuestion(d, rng)
        expect(q.freq).toBeGreaterThanOrEqual(F_LO)
        expect(q.freq).toBeLessThanOrEqual(F_HI)
        const size = Math.abs(q.gainDb)
        expect(Number.isInteger(size)).toBe(true)
        expect(size).toBeGreaterThanOrEqual(lv.gainMin)
        expect(size).toBeLessThanOrEqual(lv.gainMax)
        expect(q.q).toBe(q.gainDb > 0 ? lv.q : lv.cutQ)
        if (q.gainDb < 0) cuts++
      }
      if (lv.cuts) expect(Math.abs(cuts / N - 0.5)).toBeLessThan(0.05)
      else expect(cuts).toBe(0)
    }
  })

  it('주파수는 로그 축에서 고르게', () => {
    const rng = seededRng(9)
    const bins = new Array(10).fill(0)
    const N = 20000
    for (let i = 0; i < N; i++) bins[Math.min(9, Math.floor(freqToX(makeQuestion(1, rng).freq) * 10))]++
    for (const n of bins) expect(Math.abs(n / N - 0.1)).toBeLessThan(0.01)
  })

  it('그래프 좌표 변환', () => {
    expect(xToFreq(0)).toBeCloseTo(100)
    expect(xToFreq(1)).toBeCloseTo(10000)
    expect(xToFreq(0.5)).toBeCloseTo(1000)
    expect(freqToX(1000)).toBeCloseTo(0.5)
  })
})

describe('채점', () => {
  const q = (d: 1 | 2 | 3 | 4 | 5, gainDb: number): EqQuestion => ({ id: 1, freq: 1000, gainDb, q: 1, difficulty: d })
  const at = (oct: number, boost = true) => ({ freq: 1000 * 2 ** oct, boost, time: 1000 })

  it('인정 범위 안은 1점, 2배까지 줄어들고, 그 밖은 0점', () => {
    expect(gradeEq(q(1, 12), at(1))).toMatchObject({ correct: true, credit: 1 })
    expect(gradeEq(q(1, 12), at(-1.5)).credit).toBeCloseTo(0.5)
    expect(gradeEq(q(1, 12), at(1.5)).correct).toBe(false)
    expect(gradeEq(q(1, 12), at(2)).credit).toBe(0)
    expect(gradeEq(q(5, 8), at(1 / 6)).correct).toBe(true)
    expect(gradeEq(q(5, 8), at(0.25)).credit).toBeCloseTo(0.5)
  })

  it('부스트/컷을 틀리면 주파수가 맞아도 0점', () => {
    const g = gradeEq(q(4, -9), at(0, true))
    expect(g).toMatchObject({ correct: false, credit: 0, signOk: false })
    expect(gradeEq(q(4, -9), at(0, false))).toMatchObject({ correct: true, credit: 1, signOk: true })
  })

  it('오차는 옥타브 (부호 있는 값도 남긴다)', () => {
    const g = gradeEq(q(3, 9), at(-0.25))
    expect(g.error).toBeCloseTo(0.25)
    expect(g.octaves).toBeCloseTo(-0.25)
    expect(g.time).toBe(1000)
  })
})

describe('EQ 계산', () => {
  it('중심 주파수에서 게인만큼, 멀리서는 0 dB', () => {
    const bell = { freq: 1000, gainDb: 9, q: 2 }
    expect(bellDb(1000, bell, SR)).toBeCloseTo(9, 1)
    expect(bellDb(30, bell, SR)).toBeCloseTo(0, 1)
    expect(bellDb(1000, { ...bell, gainDb: -12 }, SR)).toBeCloseTo(-12, 1)
  })

  it('음량 보정: 부스트는 줄이고, 컷은 키운다', () => {
    expect(compensationGain({ freq: 1000, gainDb: 12, q: 1 }, SR)).toBeLessThan(1)
    expect(compensationGain({ freq: 1000, gainDb: -12, q: 1 }, SR)).toBeGreaterThan(1)
    expect(compensationGain({ freq: 1000, gainDb: 0, q: 1 }, SR)).toBeCloseTo(1, 5)
  })
})
