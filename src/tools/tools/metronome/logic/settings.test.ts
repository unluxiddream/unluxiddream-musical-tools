import { describe, expect, it } from 'vitest'
import {
  applyGroups,
  cycleAccent,
  DEFAULT_METRONOME,
  PRESET_MAX,
  sanitizePresets,
  sanitizeSettings,
  savePreset,
  setMeter,
  setReference,
  setSub,
  setTempo,
  setUnit,
  shownTempo,
  type MetronomeSettings,
} from './settings'

const d = DEFAULT_METRONOME
const at = (quarterBpm: number, patch: Partial<MetronomeSettings> = {}): MetronomeSettings => ({ ...d, quarterBpm, ...patch })

describe('박자 변경', () => {
  it('4/4 4분음표 60 → 6/8: 점4분음표 40으로 표기 (실제 속도 유지)', () => {
    const r = setMeter(at(60), { num: 6, den: 8 })
    expect(r.settings.ref).toBe('quarter.')
    expect(shownTempo(r.settings)).toBe(40)
    expect(r.settings.quarterBpm).toBe(60)
    expect(r.settings.accents).toEqual(['strong', 'medium'])
  })

  it('4/4 → 7/8: 8분음표 240', () => {
    const r = setMeter(at(120), { num: 7, den: 8 })
    expect(r.settings.ref).toBe('eighth')
    expect(shownTempo(r.settings)).toBe(240)
    expect(r.notices).toEqual([])
  })

  it('환산 결과가 범위를 벗어나면 경계값과 안내', () => {
    const r = setMeter(at(200), { num: 7, den: 8 })
    expect(shownTempo(r.settings)).toBe(300)
    expect(r.notices).toEqual([{ kind: 'clamped', value: 300 }])
  })

  it('클릭 단위 변경도 실제 속도 유지', () => {
    const big = setMeter(at(60), { num: 6, den: 8 }).settings
    const all = setUnit(big, 'unit').settings
    expect(all.ref).toBe('eighth')
    expect(shownTempo(all)).toBe(120)
    expect(all.accents).toEqual(['strong', 'weak', 'weak', 'medium', 'weak', 'weak'])
  })

  it('잘못된 박자는 무시', () => {
    expect(setMeter(d, { num: 17, den: 4 }).settings).toBe(d)
  })
})

describe('기준 음표 직접 변경', () => {
  it('사용자가 바꿀 수 있고 실제 속도 유지', () => {
    const r = setReference(at(120), 'eighth')
    expect(shownTempo(r.settings)).toBe(240)
    expect(r.settings.quarterBpm).toBe(120)
  })
})

describe('세분 자동 해제', () => {
  it('템포를 올려서 세분 간격이 60ms보다 짧아지면 해제하고 안내', () => {
    const s = setSub(at(120), 4)
    expect(s.sub).toBe(4)
    const r = setTempo(s, 260)
    expect(r.settings.sub).toBe(1)
    expect(r.notices).toEqual([{ kind: 'subOff' }])
  })

  it('쓸 수 없는 세분은 고를 수 없다', () => {
    expect(setSub(at(280), 4).sub).toBe(1)
    expect(setSub(at(120), 6).sub).toBe(1) // 단순박자에 6분할 없음
  })

  it('박자를 바꿔서 선택지에 없는 세분이 되면 없음으로 (안내 없음)', () => {
    const s = setSub(at(120), 4)
    const r = setMeter(s, { num: 6, den: 8 })
    expect(r.settings.sub).toBe(1)
    expect(r.notices).toEqual([])
  })
})

describe('강세 편집', () => {
  it('프리셋 적용 후 손으로 고치면 프리셋 표시를 지운다', () => {
    const s7 = setMeter(d, { num: 7, den: 8 }).settings
    const p = applyGroups(s7, [3, 2, 2], '3+2+2')
    expect(p.accents).toEqual(['strong', 'weak', 'weak', 'medium', 'weak', 'medium', 'weak'])
    expect(p.groups).toBe('3+2+2')
    const c = cycleAccent(p, 1)
    expect(c.accents[1]).toBe('mute')
    expect(c.groups).toBeNull()
  })
})

describe('저장값 검증', () => {
  it('깨진 값은 기본값으로', () => {
    expect(sanitizeSettings(null)).toEqual(d)
    expect(sanitizeSettings('x')).toEqual(d)
    const s = sanitizeSettings({ quarterBpm: 'fast', meter: { num: 40, den: 3 }, sound: 'nope', volume: { strong: 99 } })
    expect(s.quarterBpm).toBe(120)
    expect(s.meter).toEqual({ num: 4, den: 4 })
    expect(s.sound).toBe('woodblock')
    expect(s.volume.strong).toBe(0)
  })

  it('박 수와 맞지 않는 강세는 기본 강세로', () => {
    const s = sanitizeSettings({ ...d, meter: { num: 3, den: 4 }, accents: ['strong', 'weak'] })
    expect(s.accents).toEqual(['strong', 'weak', 'weak'])
  })

  it('범위 밖 템포는 경계값으로', () => {
    expect(shownTempo(sanitizeSettings({ ...d, quarterBpm: 999 }))).toBe(300)
  })

  it('정상 값은 그대로', () => {
    const s: MetronomeSettings = { ...setMeter(d, { num: 7, den: 8 }).settings, sound: 'clave', flash: 'all', countIn: true }
    expect(sanitizeSettings(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
})

describe('내 프리셋', () => {
  it('저장, 같은 이름은 확인 후 덮어쓰기', () => {
    const a = savePreset([], '  연습  곡 ', d)
    expect(a).toEqual({ ok: true, presets: [{ name: '연습 곡', settings: d }] })
    if (!a.ok) return
    expect(savePreset(a.presets, '연습 곡', d)).toEqual({ ok: false, reason: 'exists' })
    const b = savePreset(a.presets, '연습 곡', at(90), true)
    expect(b.ok && b.presets[0].settings.quarterBpm).toBe(90)
  })

  it('이름 없음, 개수 제한', () => {
    expect(savePreset([], '   ', d)).toEqual({ ok: false, reason: 'empty' })
    const full = Array.from({ length: PRESET_MAX }, (_, i) => ({ name: `p${i}`, settings: d }))
    expect(savePreset(full, 'new', d)).toEqual({ ok: false, reason: 'full' })
  })

  it('저장값 검증', () => {
    expect(sanitizePresets('x', sanitizeSettings)).toEqual([])
    expect(sanitizePresets([{ name: 'a', settings: {} }, { name: 'a' }, { bad: 1 }], sanitizeSettings).length).toBe(1)
  })
})
