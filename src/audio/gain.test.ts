import { describe, expect, it } from 'vitest'
import { dbToGain, gainToDb, VOLUME_FLOOR_DB, volumeToDb, volumeToGain } from './gain'

describe('dB ↔ 이득', () => {
  it('-18dBFS ≈ 0.126, -6dB ≈ 0.5', () => {
    expect(dbToGain(-18)).toBeCloseTo(0.1259, 4)
    expect(dbToGain(-6)).toBeCloseTo(0.501, 3)
    expect(gainToDb(1)).toBe(0)
    expect(gainToDb(dbToGain(-23.5))).toBeCloseTo(-23.5, 9)
  })
})

describe('볼륨 슬라이더 곡선', () => {
  it('0은 무음, 1은 0dB', () => {
    expect(volumeToGain(0)).toBe(0)
    expect(volumeToGain(1)).toBeCloseTo(1, 12)
  })

  it('음소거면 0', () => {
    expect(volumeToGain(0.8, true)).toBe(0)
  })

  it('dB에 선형: 절반 위치는 바닥값의 절반 dB', () => {
    expect(volumeToDb(0.5)).toBeCloseTo(VOLUME_FLOOR_DB / 2, 9)
    expect(gainToDb(volumeToGain(0.5))).toBeCloseTo(VOLUME_FLOOR_DB / 2, 9)
  })

  it('1을 넘는 값은 0dB로 제한 (리미터 앞에서 증폭하지 않음)', () => {
    expect(volumeToGain(1.5)).toBeCloseTo(1, 12)
  })
})
