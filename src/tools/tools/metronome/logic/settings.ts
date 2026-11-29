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
  master: number
  strong: number
  medium: number
  weak: number
  sub: number
}

export const LEVEL_DB_MIN = -30
export const LEVEL_DB_MAX = 0

export interface MetronomeSettings {
  quarterBpm: number
  meter: Meter
  unit: ClickUnit
  ref: NoteValue
  accents: AccentLevel[]
  groups: string | null
  sub: Subdivision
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

export function shownTempo(s: MetronomeSettings): number {
  return displayTempo(s.quarterBpm, s.ref)
}

function fixSub(s: MetronomeSettings, notices: Notice[]): MetronomeSettings {
  if (s.sub === 1) return s
  if (!subdivisionOptions(s.meter, s.unit).includes(s.sub)) return { ...s, sub: 1 }
  if (!subdivisionAllowed(s.sub, beatSec(s))) {
    notices.push({ kind: 'subOff' })
    return { ...s, sub: 1 }
  }
  return s
}

export function setTempo(s: MetronomeSettings, display: number): Change {
  const notices: Notice[] = []
  const r = setDisplayTempo(display, s.ref)
  if (r.clamped) notices.push({ kind: 'clamped', value: r.display })
  return { settings: fixSub({ ...s, quarterBpm: r.quarterBpm }, notices), notices }
}

export function setReference(s: MetronomeSettings, ref: NoteValue): Change {
  const notices: Notice[] = []
  const r = changeReference(s.quarterBpm, ref)
  if (r.clamped) notices.push({ kind: 'clamped', value: r.display })
  return { settings: fixSub({ ...s, ref, quarterBpm: r.quarterBpm }, notices), notices }
}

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

export function applyGroups(s: MetronomeSettings, groups: readonly number[] | null, id: string): MetronomeSettings {
  const beats = beatsPerBar(s.meter, s.unit)
  return { ...s, accents: groups ? accentsFromGroups(groups) : firstOnly(beats), groups: id }
}

export function cycleAccent(s: MetronomeSettings, beat: number): MetronomeSettings {
  if (beat < 0 || beat >= s.accents.length) return s
  const accents = s.accents.map((l, i) => (i === beat ? nextLevel(l) : l))
  return { ...s, accents, groups: null }
}

export function setSub(s: MetronomeSettings, sub: Subdivision): MetronomeSettings {
  if (!subdivisionOptions(s.meter, s.unit).includes(sub) || !subdivisionAllowed(sub, beatSec(s))) return s
  return { ...s, sub }
}

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fallback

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

export const PRESET_MAX = 20
export const PRESET_NAME_MAX = 30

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
