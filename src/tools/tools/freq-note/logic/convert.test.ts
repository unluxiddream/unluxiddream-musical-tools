import { describe, expect, it } from 'vitest'
import {
  formatCents,
  formatHz,
  formatPeriod,
  formatWavelength,
  hzInRange,
  hzRange,
  hzToNearest,
  midiToHz,
  noteNames,
  parseDecimal,
  parseMidi,
  parseNote,
  pcLabel,
} from './convert'
import { DEFAULT_FREQ_NOTE_SETTINGS, sanitizeFreqNoteSettings } from './settings'

describe('MIDI ↔ Hz', () => {
  it('A4 = 440 기준 값', () => {
    expect(midiToHz(69, 440)).toBe(440)
    expect(formatHz(midiToHz(60, 440))).toBe('261.63')
    expect(formatHz(midiToHz(0, 440))).toBe('8.18')
    expect(formatHz(midiToHz(127, 440))).toBe('12543.85')
  })
  it('기준음을 바꾸면 비례해서 바뀐다', () => {
    expect(midiToHz(69, 442)).toBe(442)
    expect(formatHz(midiToHz(60, 432))).toBe('256.87')
  })
  it('cent 오프셋', () => {
    expect(midiToHz(69, 440, 1200)).toBeCloseTo(880, 9)
    expect(formatHz(midiToHz(69, 440, 15))).toBe('443.83')
  })
  it('가장 가까운 음과 cent 오차', () => {
    const n = hzToNearest(445, 440)
    expect(n.midi).toBe(69)
    expect(formatCents(n.cents)).toBe('+19.6')
    expect(hzToNearest(midiToHz(61, 440, -30), 440)).toEqual({ midi: 61, cents: expect.closeTo(-30, 9) })
  })
  it('범위는 MIDI 0 -50c ~ MIDI 127 +50c', () => {
    const r = hzRange(440)
    expect(r.min).toBeCloseTo(7.94, 2)
    expect(r.max).toBeCloseTo(12911.4, 0)
    expect(hzInRange(8, 440)).toBe(true)
    expect(hzInRange(7, 440)).toBe(false)
    expect(hzInRange(13000, 440)).toBe(false)
  })
})

describe('표기', () => {
  it('cent는 부호와 소수 첫째 자리', () => {
    expect(formatCents(19.64)).toBe('+19.6')
    expect(formatCents(-3)).toBe('-3.0')
    expect(formatCents(0.04)).toBe('0.0')
    expect(formatCents(-0.04)).toBe('0.0')
  })
  it('주기와 파장', () => {
    expect(formatPeriod(440)).toBe('2.273')
    expect(formatWavelength(100)).toEqual({ value: '3.43', unit: 'm' })
    expect(formatWavelength(440)).toEqual({ value: '78.0', unit: 'cm' })
  })
  it('이명동음', () => {
    expect(noteNames(61, 'scientific')).toEqual(['C#4', 'D♭4'])
    expect(noteNames(60, 'scientific')).toEqual(['C4'])
    expect(noteNames(60, 'yamaha')).toEqual(['C3'])
    expect(noteNames(61, 'scientific', { letter: 'D', acc: -1 })).toEqual(['D♭4', 'C#4'])
    expect(noteNames(65, 'scientific', { letter: 'E', acc: 1 })).toEqual(['E#4', 'F4'])
    expect(noteNames(60, 'scientific', { letter: 'B', acc: 1 })).toEqual(['B#3', 'C4'])
    expect(noteNames(0, 'scientific')).toEqual(['C-1'])
  })
  it('표 머리글', () => {
    expect(pcLabel(0)).toBe('C')
    expect(pcLabel(1)).toBe('C#/D♭')
    expect(pcLabel(10)).toBe('A#/B♭')
  })
})

describe('입력 파싱', () => {
  it('음이름', () => {
    expect(parseNote('A4', 'scientific')).toMatchObject({ ok: true, midi: 69 })
    expect(parseNote('C#-1', 'scientific')).toMatchObject({ ok: true, midi: 1 })
    expect(parseNote('G9', 'scientific')).toMatchObject({ ok: true, midi: 127 })
    expect(parseNote('도4', 'scientific')).toMatchObject({ ok: true, midi: 60 })
    expect(parseNote('다4', 'scientific')).toMatchObject({ ok: true, midi: 60 })
    expect(parseNote('ド4', 'scientific')).toMatchObject({ ok: true, midi: 60 })
    expect(parseNote('Db4', 'scientific')).toMatchObject({ ok: true, midi: 61, name: { letter: 'D', acc: -1 } })
    expect(parseNote('C3', 'yamaha')).toMatchObject({ ok: true, midi: 60 })
    expect(parseNote('E', 'scientific')).toMatchObject({ ok: true, midi: 64 })
  })
  it('잘못된 입력', () => {
    expect(parseNote('G#9', 'scientific')).toEqual({ ok: false, reason: 'range' })
    expect(parseNote('C-2', 'scientific')).toEqual({ ok: false, reason: 'range' })
    expect(parseNote('X4', 'scientific')).toEqual({ ok: false, reason: 'unknown' })
    expect(parseNote('C4 E4', 'scientific')).toEqual({ ok: false, reason: 'multiple' })
    expect(parseNote('', 'scientific')).toEqual({ ok: false, reason: 'unknown' })
  })
  it('숫자', () => {
    expect(parseDecimal('440')).toBe(440)
    expect(parseDecimal('261,63')).toBe(261.63)
    expect(parseDecimal('-5')).toBeNull()
    expect(parseDecimal('-5', true)).toBe(-5)
    expect(parseDecimal('+12.5', true)).toBe(12.5)
    expect(parseMidi('127')).toBe(127)
    expect(parseMidi('128')).toBeNull()
    expect(parseMidi('6.5')).toBeNull()
  })
})

describe('설정 복원', () => {
  it('잘못된 값은 기본값으로', () => {
    expect(sanitizeFreqNoteSettings(undefined)).toEqual(DEFAULT_FREQ_NOTE_SETTINGS)
    const s = sanitizeFreqNoteSettings({ a4: 441, naming: 'yamaha', hz: 5, spelling: { letter: 'D', acc: -1 } })
    expect(s).toEqual({ a4: 440, hz: 440, spelling: { letter: 'D', acc: -1 }, anchor: 'note' })
  })
})
