import { describe, expect, it } from 'vitest'
import { seededRng } from '../../../lib/random'
import {
  F_MAX,
  F_MIN,
  LEVELS,
  QUESTION_RANGE,
  formatHz,
  freqToRatio,
  gradeFrequency,
  octaveError,
  randomLogFrequency,
  ratioToFreq,
  signed,
  toleranceCents,
  toleranceBand,
} from './logic'

describe('로그 좌표 ↔ 주파수', () => {
  it('양 끝은 20Hz와 20kHz', () => {
    expect(freqToRatio(F_MIN)).toBe(0)
    expect(freqToRatio(F_MAX)).toBeCloseTo(1, 12)
    expect(ratioToFreq(0)).toBeCloseTo(20, 9)
    expect(ratioToFreq(1)).toBeCloseTo(20000, 6)
  })

  it('가운데는 기하평균(√(20·20000) ≈ 632Hz)', () => {
    expect(ratioToFreq(0.5)).toBeCloseTo(Math.sqrt(20 * 20000), 6)
  })

  it('왕복 변환이 일치한다', () => {
    for (const f of [20, 31.5, 100, 440, 1000, 4321, 16000, 20000]) {
      expect(ratioToFreq(freqToRatio(f))).toBeCloseTo(f, 6)
    }
  })

  it('한 옥타브는 축 위에서 항상 같은 거리', () => {
    const d1 = freqToRatio(200) - freqToRatio(100)
    const d2 = freqToRatio(8000) - freqToRatio(4000)
    expect(d1).toBeCloseTo(d2, 12)
    expect(d1).toBeCloseTo(Math.log(2) / Math.log(1000), 12)
  })

  it('범위 밖 값은 양 끝으로 자른다', () => {
    expect(freqToRatio(5)).toBe(0)
    expect(freqToRatio(0)).toBe(0)
    expect(freqToRatio(-10)).toBe(0)
    expect(freqToRatio(40000)).toBe(1)
    expect(ratioToFreq(-1)).toBeCloseTo(20, 9)
    expect(ratioToFreq(2)).toBeCloseTo(20000, 6)
  })
})

describe('출제 주파수', () => {
  it('모든 난이도의 출제 범위는 20Hz~20kHz', () => {
    expect(QUESTION_RANGE).toEqual({ lo: 20, hi: 20000 })
    const rng = seededRng(1)
    for (let i = 0; i < 2000; i++) {
      const f = randomLogFrequency(QUESTION_RANGE.lo, QUESTION_RANGE.hi, rng)
      expect(f).toBeGreaterThanOrEqual(20)
      expect(f).toBeLessThanOrEqual(20000)
    }
  })

  it('20Hz~20kHz 로그 균등: 같은 옥타브 폭의 구간은 비슷한 빈도', () => {
    const rng = seededRng(9)
    const n = 50000
    let low = 0 // 20~200Hz
    let high = 0 // 2k~20kHz
    for (let i = 0; i < n; i++) {
      const f = randomLogFrequency(20, 20000, rng)
      if (f < 200) low++
      else if (f >= 2000) high++
    }
    expect(low / n).toBeCloseTo(1 / 3, 1)
    expect(high / n).toBeCloseTo(1 / 3, 1)
  })

  it('로그 기준 균등: 100~8000Hz에서 기하평균보다 낮은 쪽이 약 절반', () => {
    const rng = seededRng(42)
    const mid = Math.sqrt(100 * 8000)
    let below = 0
    const n = 20000
    for (let i = 0; i < n; i++) if (randomLogFrequency(100, 8000, rng) < mid) below++
    expect(below / n).toBeGreaterThan(0.48)
    expect(below / n).toBeLessThan(0.52)
  })

  it('rng 양 끝값에서 lo / hi', () => {
    expect(randomLogFrequency(100, 8000, () => 0)).toBeCloseTo(100, 9)
    expect(randomLogFrequency(100, 8000, () => 1)).toBeCloseTo(8000, 6)
  })
})

describe('옥타브 오차와 채점', () => {
  it('한 옥타브 위는 +1, 아래는 -1, 1200센트', () => {
    expect(octaveError(880, 440)).toBeCloseTo(1, 12)
    expect(octaveError(220, 440)).toBeCloseTo(-1, 12)
    const g = gradeFrequency(440, 880, 1)
    expect(g.cents).toBeCloseTo(1200, 9)
    expect(g.hz).toBeCloseTo(440, 9)
  })

  it('인정 범위 경계는 정답으로 처리', () => {
    const target = 1000
    for (const lvl of Object.values(LEVELS)) {
      expect(gradeFrequency(target, target * 2 ** lvl.tol, lvl.tol).correct).toBe(true)
      expect(gradeFrequency(target, target * 2 ** -lvl.tol, lvl.tol).correct).toBe(true)
      expect(gradeFrequency(target, target * 2 ** (lvl.tol + 0.01), lvl.tol).correct).toBe(false)
    }
  })

  it('최상(±1/6 oct)은 반음 두 개 = 200센트까지 정답', () => {
    const tol = LEVELS[5].tol
    expect(gradeFrequency(1000, 1000 * 2 ** (199 / 1200), tol).correct).toBe(true)
    expect(gradeFrequency(1000, 1000 * 2 ** (201 / 1200), tol).correct).toBe(false)
  })

  it('error는 절댓값, octaves는 부호 유지', () => {
    const g = gradeFrequency(1000, 500, 1)
    expect(g.octaves).toBeCloseTo(-1, 12)
    expect(g.error).toBeCloseTo(1, 12)
  })
})

describe('인정 범위 띠', () => {
  it('±1 oct', () => {
    const [lo, hi] = toleranceBand(1000, 1)
    expect(lo).toBeCloseTo(500, 9)
    expect(hi).toBeCloseTo(2000, 9)
  })

  it('20Hz~20kHz 밖으로 넘치지 않는다', () => {
    expect(toleranceBand(30, 1)[0]).toBe(20)
    expect(toleranceBand(16000, 1)[1]).toBe(20000)
  })
})

describe('표기', () => {
  it('Hz 단위', () => {
    expect(formatHz(99.6)).toBe('100 Hz')
    expect(formatHz(1234)).toBe('1.23 kHz')
    expect(formatHz(12345)).toBe('12.3 kHz')
    expect(formatHz(20000)).toBe('20 kHz')
  })

  it('부호', () => {
    expect(signed(0.4234, 2)).toBe('+0.42')
    expect(signed(-0.4234, 2)).toBe('−0.42')
    expect(signed(-0.001, 2)).toBe('0.00')
  })

  it('난이도별 인정 범위 센트 표기', () => {
    expect(Object.values(LEVELS).map((l) => toleranceCents(l.tol))).toEqual([1200, 800, 600, 400, 200])
  })
})
