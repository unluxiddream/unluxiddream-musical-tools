/**
 * 일반 메트로놈 설정과 상태 전환 (순수 함수, 테스트 대상)
 *
 * 화면은 이 함수들로만 설정을 바꾼다. 각 함수는 새 설정과, 사용자에게 알릴 안내(있다면)를 돌려준다.
 */
import { DEFAULT_SOUND, isSoundId, type SoundId } from '../../../../audio/sounds'
import {
  beatSeconds,
  clampSwing,
  subdivisionAllowed,
  subdivisionOptions,
  SWING_MIN,
  type Subdivision,
} from './bar'
import {
  accentsFromGroups,
  beatsPerBar,
  defaultAccents,
  defaultReference,
  firstOnly,
  isAccentLevel,
  isDenominator,
  isValidMeter,
  nextLevel,
  type AccentLevel,
  type ClickUnit,
  type Meter,
} from './meter'
import { changeReference, displayTempo, isNoteValue, setDisplayTempo, TEMPO_MAX, TEMPO_MIN, type NoteValue } from './tempo'

export type FlashMode = 'off' | 'first' | 'all'

export interface LevelVolumes {
  /** 메트로놈 전체 볼륨 0~1 (슬라이더 위치, dB 곡선으로 변환) */
  master: number
  /** 레벨별 볼륨(dB) */
  strong: number
  medium: number
  weak: number
  sub: number
}

export const LEVEL_DB_MIN = -30
export const LEVEL_DB_MAX = 0

export interface MetronomeSettings {
  /** 4분음표 기준 BPM (실제 속도). 화면 숫자는 ref에 맞게 환산 */
  quarterBpm: number
  meter: Meter
  /** 복합박자 클릭 단위 (단순박자에서는 무시) */
  unit: ClickUnit
  /** 템포 기준 음표 */
  ref: NoteValue
  accents: AccentLevel[]
  /** 고른 강세 그룹 프리셋 id 또는 직접 입력한 그룹 문자열. 손으로 고치면 null */
  groups: string | null
  sub: Subdivision
  /** 스윙 % (50~75, 2분할에서만) */
  swing: number
  sound: SoundId
  volume: LevelVolumes
  flash: FlashMode
  countIn: boolean
}

export const DEFAULT_VOLUME: LevelVolumes = { master: 0.8, strong: 0, medium: -4, weak: -8, sub: -14 }

const DEFAULT_METER: Meter = { num: 4, den: 4 }

export const DEFAULT_METRONOME: MetronomeSettings = {
  quarterBpm: 120,
  meter: DEFAULT_METER,
  unit: 'big',
  ref: 'quarter',
  accents: defaultAccents(DEFAULT_METER, 'big'),
  groups: null,
  sub: 1,
  swing: SWING_MIN,
  sound: DEFAULT_SOUND,
  volume: DEFAULT_VOLUME,
  flash: 'off',
  countIn: false,
}

/** 사용자에게 알릴 안내 */
export type Notice =
  | { kind: 'clamped'; value: number }
  | { kind: 'subOff' }

export interface Change {
  settings: MetronomeSettings
  notices: Notice[]
}

const SUBS: readonly Subdivision[] = [1, 2, 3, 4, 6]

export function beatSec(s: MetronomeSettings): number {
  return beatSeconds(s.quarterBpm, s.meter, s.unit)
}

/** 화면 템포 숫자 */
export function shownTempo(s: MetronomeSettings): number {
  return displayTempo(s.quarterBpm, s.ref)
}

/** 세분이 지금 박자, 템포에서 쓸 수 없으면 없음으로 */
function fixSub(s: MetronomeSettings, notices: Notice[]): MetronomeSettings {
  if (s.sub === 1) return s
  if (!subdivisionOptions(s.meter, s.unit).includes(s.sub)) return { ...s, sub: 1 }
  if (!subdivisionAllowed(s.sub, beatSec(s))) {
    notices.push({ kind: 'subOff' })
    return { ...s, sub: 1 }
  }
  return s
}

/** 화면 숫자로 템포를 정한다 (범위 밖은 경계값 + 안내) */
export function setTempo(s: MetronomeSettings, display: number): Change {
  const notices: Notice[] = []
  const r = setDisplayTempo(display, s.ref)
  if (r.clamped) notices.push({ kind: 'clamped', value: r.display })
  return { settings: fixSub({ ...s, quarterBpm: r.quarterBpm }, notices), notices }
}

/** 기준 음표 변경: 실제 속도 유지, 숫자만 환산 (범위 밖이면 경계값 + 안내) */
export function setReference(s: MetronomeSettings, ref: NoteValue): Change {
  const notices: Notice[] = []
  const r = changeReference(s.quarterBpm, ref)
  if (r.clamped) notices.push({ kind: 'clamped', value: r.display })
  return { settings: fixSub({ ...s, ref, quarterBpm: r.quarterBpm }, notices), notices }
}

/** 박자 또는 클릭 단위 변경: 기준 음표, 강세를 기본값으로. 실제 속도(4분음표 길이)는 유지 */
function changeMeterOrUnit(s: MetronomeSettings, meter: Meter, unit: ClickUnit): Change {
  const next: MetronomeSettings = { ...s, meter, unit, accents: defaultAccents(meter, unit), groups: null }
  const r = setReference(next, defaultReference(meter, unit))
  return { settings: fixSub(r.settings, r.notices), notices: r.notices }
}

export function setMeter(s: MetronomeSettings, meter: Meter): Change {
  if (!isValidMeter(meter)) return { settings: s, notices: [] }
  return changeMeterOrUnit(s, meter, s.unit)
}

export function setUnit(s: MetronomeSettings, unit: ClickUnit): Change {
  return changeMeterOrUnit(s, s.meter, unit)
}

/** 강세 그룹 적용 (null = 첫 박만). id는 프리셋 id 또는 입력 문자열 */
export function applyGroups(s: MetronomeSettings, groups: readonly number[] | null, id: string): MetronomeSettings {
  const beats = beatsPerBar(s.meter, s.unit)
  return { ...s, accents: groups ? accentsFromGroups(groups) : firstOnly(beats), groups: id }
}

/** 박 하나의 강세를 순환 (손으로 고치면 프리셋 선택 표시는 지운다) */
export function cycleAccent(s: MetronomeSettings, beat: number): MetronomeSettings {
  if (beat < 0 || beat >= s.accents.length) return s
  const accents = s.accents.map((l, i) => (i === beat ? nextLevel(l) : l))
  return { ...s, accents, groups: null }
}

export function setSub(s: MetronomeSettings, sub: Subdivision): MetronomeSettings {
  if (!subdivisionOptions(s.meter, s.unit).includes(sub) || !subdivisionAllowed(sub, beatSec(s))) return s
  return { ...s, sub }
}

// ── 저장값 검증 ───────────────────────────────────

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fallback

/** 저장된 값을 검증해서 설정으로. 깨진 값은 기본값으로 바꾼다 */
export function sanitizeSettings(raw: unknown): MetronomeSettings {
  const d = DEFAULT_METRONOME
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<Record<keyof MetronomeSettings, unknown>>

  const m = r.meter as Partial<Meter> | undefined
  const meter: Meter =
    m && typeof m.num === 'number' && isDenominator(m.den) && isValidMeter({ num: m.num, den: m.den })
      ? { num: m.num, den: m.den }
      : d.meter
  const unit: ClickUnit = r.unit === 'unit' || r.unit === 'big' ? r.unit : d.unit
  const ref = isNoteValue(r.ref) ? r.ref : defaultReference(meter, unit)
  // 화면 숫자가 범위 안에 들어오는 4분음표 BPM만 받는다
  const q = typeof r.quarterBpm === 'number' && Number.isFinite(r.quarterBpm) ? r.quarterBpm : d.quarterBpm
  const quarterBpm = setDisplayTempo(Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, displayTempo(q, ref))), ref).quarterBpm

  const beats = beatsPerBar(meter, unit)
  const acc = Array.isArray(r.accents) && r.accents.length === beats && r.accents.every(isAccentLevel) ? r.accents : null
  const v = (r.volume ?? {}) as Partial<Record<keyof LevelVolumes, unknown>>

  const s: MetronomeSettings = {
    quarterBpm,
    meter,
    unit,
    ref,
    accents: acc ? [...acc] : defaultAccents(meter, unit),
    groups: acc && typeof r.groups === 'string' && r.groups.length <= 40 ? r.groups : null,
    sub: SUBS.includes(r.sub as Subdivision) ? (r.sub as Subdivision) : 1,
    swing: clampSwing(num(r.swing, 0, 100, SWING_MIN)),
    sound: isSoundId(r.sound) ? r.sound : d.sound,
    volume: {
      master: num(v.master, 0, 1, DEFAULT_VOLUME.master),
      strong: num(v.strong, LEVEL_DB_MIN, LEVEL_DB_MAX, DEFAULT_VOLUME.strong),
      medium: num(v.medium, LEVEL_DB_MIN, LEVEL_DB_MAX, DEFAULT_VOLUME.medium),
      weak: num(v.weak, LEVEL_DB_MIN, LEVEL_DB_MAX, DEFAULT_VOLUME.weak),
      sub: num(v.sub, LEVEL_DB_MIN, LEVEL_DB_MAX, DEFAULT_VOLUME.sub),
    },
    flash: r.flash === 'first' || r.flash === 'all' ? r.flash : 'off',
    countIn: typeof r.countIn === 'boolean' ? r.countIn : false,
  }
  return fixSub(s, [])
}

// ── 내 프리셋 ─────────────────────────────────────

export const PRESET_MAX = 20
export const PRESET_NAME_MAX = 30

/** 내 프리셋. 모드마다 설정 모양이 달라 T로 받는다 (목록도 모드별로 따로 저장) */
export interface UserPreset<T = MetronomeSettings> {
  name: string
  settings: T
}

export function sanitizePresets<T>(raw: unknown, sanitize: (v: unknown) => T): UserPreset<T>[] {
  if (!Array.isArray(raw)) return []
  const out: UserPreset<T>[] = []
  for (const p of raw) {
    if (!p || typeof p !== 'object') continue
    const { name, settings } = p as { name?: unknown; settings?: unknown }
    if (typeof name !== 'string') continue
    const n = cleanPresetName(name)
    if (!n || out.some((x) => x.name === n)) continue
    out.push({ name: n, settings: sanitize(settings) })
    if (out.length >= PRESET_MAX) break
  }
  return out
}

export function cleanPresetName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, PRESET_NAME_MAX)
}

export type SavePresetResult<T> =
  | { ok: true; presets: UserPreset<T>[] }
  | { ok: false; reason: 'empty' | 'full' | 'exists' }

/** 저장. 같은 이름이 있으면 overwrite가 true일 때만 덮어쓴다 */
export function savePreset<T>(
  presets: readonly UserPreset<T>[],
  name: string,
  settings: T,
  overwrite = false,
): SavePresetResult<T> {
  const n = cleanPresetName(name)
  if (!n) return { ok: false, reason: 'empty' }
  const i = presets.findIndex((p) => p.name === n)
  if (i >= 0) {
    if (!overwrite) return { ok: false, reason: 'exists' }
    return { ok: true, presets: presets.map((p, k) => (k === i ? { name: n, settings } : p)) }
  }
  if (presets.length >= PRESET_MAX) return { ok: false, reason: 'full' }
  return { ok: true, presets: [...presets, { name: n, settings }] }
}
