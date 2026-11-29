import { describe, expect, it } from 'vitest'
import {
  barMs,
  clampBpm,
  formatBpm,
  formatValue,
  msToBpmForNote,
  noteLabel,
  noteMs,
  parseNumber,
  preDelayMs,
  reverbRows,
  tap,
} from './calc'
import { DEFAULT_BPM_MS_SETTINGS, sanitizeBpmMsSettings } from './settings'

describe('음표 길이', () => {
  it('120 BPM 기준 값', () => {
    expect(noteMs(120, 4, 'straight')).toBe(500)
    expect(noteMs(120, 8, 'dotted')).toBe(375)
    expect(noteMs(120, 8, 'triplet')).toBeCloseTo(166.667, 3)
    expect(noteMs(120, 1, 'straight')).toBe(2000)
    expect(noteMs(120, 32, 'straight')).toBe(62.5)
  })
  it('마디 길이는 박자를 따른다 (BPM은 4분음표 기준)', () => {
    expect(barMs(120, { num: 4, den: 4 })).toBe(2000)
    expect(barMs(120, { num: 6, den: 8 })).toBe(1500)
    expect(barMs(120, { num: 7, den: 8 })).toBe(1750)
    expect(barMs(60, { num: 3, den: 2 })).toBe(6000)
  })
  it('플러그인 표기', () => {
    expect(noteLabel(4, 'straight')).toBe('1/4')
    expect(noteLabel(8, 'dotted')).toBe('1/8D')
    expect(noteLabel(16, 'triplet')).toBe('1/16T')
  })
})

describe('역산', () => {
  it('ms에서 BPM', () => {
    expect(msToBpmForNote(500, 4, 'straight')).toBe(120)
    expect(msToBpmForNote(375, 8, 'dotted')).toBe(120)
    expect(msToBpmForNote(250, 4, 'straight')).toBe(240)
  })
  it('왕복하면 같은 값', () => {
    const ms = noteMs(97.43, 16, 'triplet')
    expect(msToBpmForNote(ms, 16, 'triplet')).toBeCloseTo(97.43, 9)
  })
})

describe('리버브', () => {
  it('디케이 = 전체 - 프리딜레이', () => {
    expect(preDelayMs(120, 64)).toBe(31.25)
    const rows = reverbRows(120, { num: 4, den: 4 }, 64)
    expect(rows.map((r) => r.key)).toEqual(['bars2', 'bar', 'half', 'quarter'])
    expect(rows[1]).toEqual({ key: 'bar', total: 2000, decay: 1968.75 })
    expect(rows[3]).toEqual({ key: 'quarter', total: 500, decay: 468.75 })
  })
})

describe('단위 표기', () => {
  it('ms, 초, Hz, 샘플', () => {
    expect(formatValue(375, 'ms', 48000)).toBe('375.00')
    expect(formatValue(375, 's', 48000)).toBe('0.3750')
    expect(formatValue(500, 'hz', 48000)).toBe('2.000')
    expect(formatValue(500, 'samples', 44100)).toBe('22050')
    expect(formatValue(166.6667, 'samples', 48000)).toBe('8000')
  })
})

describe('템포 입력', () => {
  it('소수 둘째 자리까지, 범위 밖은 맞춘다', () => {
    expect(clampBpm(97.434)).toEqual({ value: 97.43, clamped: false })
    expect(clampBpm(5)).toEqual({ value: 20, clamped: true })
    expect(clampBpm(1200)).toEqual({ value: 999, clamped: true })
  })
  it('숫자 파싱', () => {
    expect(parseNumber('128')).toBe(128)
    expect(parseNumber(' 97.43 ')).toBe(97.43)
    expect(parseNumber('97,5')).toBe(97.5)
    expect(parseNumber('.5')).toBe(0.5)
    expect(parseNumber('12a')).toBeNull()
    expect(parseNumber('-3')).toBeNull()
    expect(parseNumber('')).toBeNull()
  })
  it('표시는 불필요한 0 없이', () => {
    expect(formatBpm(120)).toBe('120')
    expect(formatBpm(128.5)).toBe('128.5')
    expect(formatBpm(97.434)).toBe('97.43')
  })
})

describe('탭 템포', () => {
  it('평균 간격으로 정수 BPM', () => {
    let st = tap([], 0).state
    let r = tap(st, 500)
    expect(r.bpm).toEqual({ value: 120, clamped: false })
    st = r.state
    r = tap(st, 1010)
    expect(r.bpm?.value).toBe(119)
  })
  it('2초 넘게 쉬면 처음부터', () => {
    const st = tap(tap([], 0).state, 500).state
    expect(tap(st, 3000).bpm).toBeNull()
  })
})

describe('설정 복원', () => {
  it('잘못된 값은 기본값으로', () => {
    expect(sanitizeBpmMsSettings(null)).toEqual(DEFAULT_BPM_MS_SETTINGS)
    const s = sanitizeBpmMsSettings({ bpm: 5000, meter: { num: 7, den: 3 }, unit: 'x', sampleRate: 96000, preDelay: 128 })
    expect(s.bpm).toBe(120)
    expect(s.meter).toEqual({ num: 7, den: 4 })
    expect(s.unit).toBe('ms')
    expect(s.sampleRate).toBe(96000)
    expect(s.preDelay).toBe(128)
  })
})
