import { describe, expect, it } from 'vitest'
import { seededRng } from '../../../lib/random'
import {
  EDGE_FACTOR,
  PAN_TOLERANCE,
  formatPan,
  formatTolerance,
  gradePan,
  panBand,
  panToAudio,
  panToRatio,
  panTolerance,
  randomLevelJitter,
  randomPan,
  ratioToPan,
  snapPanRatio,
} from './logic'

describe('패닝 채점', () => {
  it('난이도별 기본 인정 범위', () => {
    expect(PAN_TOLERANCE).toEqual({ 1: 30, 2: 20, 3: 12, 4: 6, 5: 3 })
  })

  it('경계값은 정답, 1 넘으면 오답', () => {
    expect(gradePan(0, 12, 3, true).correct).toBe(true)
    expect(gradePan(0, -12, 3, true).correct).toBe(true)
    expect(gradePan(0, 13, 3, true).correct).toBe(false)
  })

  it('오차는 절댓값과 부호 있는 값을 함께 준다', () => {
    const g = gradePan(20, -10, 1, true)
    expect(g.signedError).toBe(-30)
    expect(g.error).toBe(30)
    expect(g.correct).toBe(true)
  })
})

describe('가장자리 보정', () => {
  it('|정답| > 70이면 인정 범위 ×1.25', () => {
    expect(panTolerance(3, 71, true)).toBe(12 * EDGE_FACTOR)
    expect(panTolerance(3, -71, true)).toBe(15)
    expect(panTolerance(5, 100, true)).toBe(3.75)
  })

  it('정확히 70은 보정하지 않는다 (70보다 클 때만)', () => {
    expect(panTolerance(3, 70, true)).toBe(12)
    expect(panTolerance(3, -70, true)).toBe(12)
  })

  it('설정을 끄면 보정하지 않는다', () => {
    expect(panTolerance(3, 90, false)).toBe(12)
  })

  it('보정이 채점에 반영된다', () => {
    // 최상 ±3 → R90은 보정되어 ±3.75: 오차 3은 정답, 4는 오답
    expect(gradePan(90, 94, 5, true).correct).toBe(false)
    expect(gradePan(90, 93, 5, true).correct).toBe(true)
    // 중 ±12 → ±15
    expect(gradePan(-80, -95, 3, true).correct).toBe(true)
    expect(gradePan(-80, -95, 3, false).correct).toBe(false)
  })
})

describe('좌표 변환', () => {
  it('바 위치 ↔ 팬 값', () => {
    expect(ratioToPan(0)).toBe(-100)
    expect(ratioToPan(0.5)).toBe(0)
    expect(ratioToPan(1)).toBe(100)
    expect(ratioToPan(0.75)).toBe(50)
    expect(panToRatio(-100)).toBe(0)
    expect(panToRatio(0)).toBe(0.5)
    expect(panToRatio(100)).toBe(1)
  })

  it('범위 밖은 자른다', () => {
    expect(ratioToPan(-0.2)).toBe(-100)
    expect(ratioToPan(1.3)).toBe(100)
    expect(panToRatio(150)).toBe(1)
  })

  it('왕복 변환이 모든 정수 팬 값에서 일치', () => {
    for (let p = -100; p <= 100; p++) expect(ratioToPan(panToRatio(p))).toBe(p)
  })

  it('스냅은 가장 가까운 정수 칸으로', () => {
    expect(ratioToPan(snapPanRatio(0.5012))).toBe(0)
    expect(ratioToPan(snapPanRatio(0.5026))).toBe(1)
  })

  it('StereoPanner 값', () => {
    expect(panToAudio(-100)).toBe(-1)
    expect(panToAudio(50)).toBe(0.5)
    expect(panToAudio(0)).toBe(0)
  })

  it('인정 범위 띠는 L100~R100 안', () => {
    expect(panBand(95, 12)).toEqual([83, 100])
    expect(panBand(-95, 12)).toEqual([-100, -83])
  })
})

describe('출제', () => {
  it('팬 값은 -100~100 정수이고 양 끝도 나온다', () => {
    const rng = seededRng(7)
    const seen = new Set<number>()
    for (let i = 0; i < 20000; i++) {
      const p = randomPan(rng)
      expect(Number.isInteger(p)).toBe(true)
      expect(p).toBeGreaterThanOrEqual(-100)
      expect(p).toBeLessThanOrEqual(100)
      seen.add(p)
    }
    expect(seen.has(-100)).toBe(true)
    expect(seen.has(100)).toBe(true)
    expect(randomPan(() => 0.999999)).toBe(100)
  })

  it('음량 흔들기는 ±1.5dB 안', () => {
    const rng = seededRng(3)
    for (let i = 0; i < 2000; i++) {
      const d = randomLevelJitter(rng)
      expect(Math.abs(d)).toBeLessThanOrEqual(1.5)
    }
  })
})

describe('표기', () => {
  it('DAW식 L/C/R', () => {
    expect(formatPan(-37)).toBe('L37')
    expect(formatPan(0)).toBe('C')
    expect(formatPan(82)).toBe('R82')
    expect(formatPan(-0.4)).toBe('C')
  })

  it('인정 범위', () => {
    expect(formatTolerance(12)).toBe('12')
    expect(formatTolerance(3.75)).toBe('3.75')
    expect(formatTolerance(37.5)).toBe('37.5')
  })
})
