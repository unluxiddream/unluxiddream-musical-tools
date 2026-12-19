import { describe, expect, it } from 'vitest'
import { seededRng } from '../../../../lib/random'
import { mod12 } from '../../../../music/pitch'
import { DIFFICULTIES, type Difficulty } from '../../../../quiz/types'
import { isBlack } from '../../absolute-pitch/logic/names'
import { pcDistance } from '../../absolute-pitch/logic/questions'
import { gradePoly, hasMinor2, isVoicingOk, LEVELS, LOW_GAP, LOW_LIMIT, makeQuestion, MAX_SPAN, type PolyQuestion } from './questions'

const N = 3000

function generate(d: Difficulty, seed: number): PolyQuestion[] {
  const rng = seededRng(seed)
  const out: PolyQuestion[] = []
  let prev: PolyQuestion | undefined
  for (let i = 0; i < N; i++) {
    prev = makeQuestion(d, rng, prev)
    out.push(prev)
  }
  return out
}

const key = (q: PolyQuestion) => q.pcs.join(',')

describe.each(DIFFICULTIES)('출제, 난이도 %i', (d) => {
  const qs = generate(d, 900 + d)
  const level = LEVELS[d]

  it('범위 안, 음이름이 MIDI와 맞고, 같은 음이름이 겹치지 않는다 (옥타브 더블링 없음)', () => {
    for (const q of qs) {
      for (const m of q.midis) {
        expect(m).toBeGreaterThanOrEqual(level.lo)
        expect(m).toBeLessThanOrEqual(level.hi)
      }
      expect([...q.midis.map(mod12)].sort((a, b) => a - b)).toEqual(q.pcs)
      expect(new Set(q.pcs).size).toBe(q.pcs.length)
    }
  })

  it('음 개수가 범위 안에서 고르게 나온다 (각 ± 4%)', () => {
    const kinds = level.maxNotes - level.minNotes + 1
    for (let n = level.minNotes; n <= level.maxNotes; n++) {
      const ratio = qs.filter((q) => q.pcs.length === n).length / N
      expect(Math.abs(ratio - 1 / kinds)).toBeLessThan(0.04)
    }
  })

  it('최대 간격 두 옥타브, C3 아래는 위 음과 완전5도 이상', () => {
    for (const q of qs) {
      expect(q.midis[q.midis.length - 1] - q.midis[0]).toBeLessThanOrEqual(MAX_SPAN)
      for (let i = 0; i + 1 < q.midis.length; i++) {
        if (q.midis[i] < LOW_LIMIT) expect(q.midis[i + 1] - q.midis[i]).toBeGreaterThanOrEqual(LOW_GAP)
      }
    }
  })

  it('바로 앞 문제와 같은 음이름 묶음이 나오지 않는다', () => {
    for (let i = 1; i < qs.length; i++) expect(key(qs[i])).not.toBe(key(qs[i - 1]))
  })

  it('단2도 제한: 최하·하에서는 반음 붙은 음이름 쌍이 없다', () => {
    const any = qs.some((q) => hasMinor2(q.pcs))
    expect(any).toBe(!level.noMinor2)
  })
})

describe('난이도별 출제 방식', () => {
  it('최하: 흰건반만, 2음은 3·4·5·6도(증4도 제외), 3음은 다장조 3화음', () => {
    const triads = new Set(['0,4,7', '2,5,9', '4,7,11', '0,5,9', '2,7,11', '0,4,9', '2,5,11'])
    for (const q of generate(1, 11)) {
      expect(q.pcs.some(isBlack)).toBe(false)
      if (q.pcs.length === 2) expect([3, 4, 5]).toContain(pcDistance(q.pcs[0], q.pcs[1]))
      else expect(triads.has(key(q))).toBe(true)
    }
  })

  it('하: 3음은 장·단3화음', () => {
    const shapes = ['0,4,7', '0,3,7']
    for (const q of generate(2, 12).filter((x) => x.pcs.length === 3)) {
      const ok = Array.from({ length: 12 }, (_, r) => r).some((r) =>
        shapes.includes(
          q.pcs
            .map((pc) => mod12(pc - r))
            .sort((a, b) => a - b)
            .join(','),
        ),
      )
      expect(ok).toBe(true)
    }
  })

  it('최상: 화음 모양에 묶이지 않는다 (3~5음 묶음 1507가지 중 대부분이 나온다)', () => {
    const qs = generate(5, 15)
    expect(new Set(qs.map(key)).size).toBeGreaterThan(1000)
  })

  it('넓은 음역도 고르게 쓴다: 최상에서 가장 낮은 음이 C3 아래인 문제와 C5 위인 문제가 모두 나온다', () => {
    const qs = generate(5, 16)
    expect(qs.some((q) => q.midis[0] < 48)).toBe(true)
    expect(qs.some((q) => q.midis[0] > 72)).toBe(true)
  })
})

describe('배치 검사', () => {
  it('두 옥타브 넘으면 안 된다', () => {
    expect(isVoicingOk([60, 84])).toBe(true)
    expect(isVoicingOk([60, 85])).toBe(false)
  })
  it('C3 아래 음은 위 음과 완전5도 이상', () => {
    expect(isVoicingOk([40, 47])).toBe(true)
    expect(isVoicingOk([40, 44])).toBe(false)
    expect(isVoicingOk([50, 52])).toBe(true)
  })
})

describe('채점', () => {
  const q: PolyQuestion = { id: 1, midis: [60, 64, 67], pcs: [0, 4, 7], difficulty: 3 }
  const g = (pcs: number[]) => gradePoly(q, { pcs, time: 1000 })

  it('모두 맞히면 정답, 1점', () => {
    expect(g([0, 4, 7])).toMatchObject({ correct: true, error: 0, credit: 1, missed: 0, extra: 0, time: 1000 })
  })
  it('하나 빠뜨리면 2/3점, 오차 1', () => {
    expect(g([0, 4])).toMatchObject({ correct: false, error: 1, missed: 1, extra: 0 })
    expect(g([0, 4]).credit).toBeCloseTo(2 / 3)
  })
  it('하나 틀리게 고르면 (2−1)/3점, 오차 2', () => {
    expect(g([0, 4, 9])).toMatchObject({ correct: false, error: 2, missed: 1, extra: 1 })
    expect(g([0, 4, 9]).credit).toBeCloseTo(1 / 3)
  })
  it('다 맞혔어도 더 고르면 감점, 정답 아님', () => {
    expect(g([0, 4, 7, 9]).correct).toBe(false)
    expect(g([0, 4, 7, 9]).credit).toBeCloseTo(2 / 3)
  })
  it('건반을 전부 누르면 0점 (0 아래로 내려가지 않는다)', () => {
    expect(g(Array.from({ length: 12 }, (_, i) => i)).credit).toBe(0)
    expect(g([1, 2, 3]).credit).toBe(0)
  })
})
