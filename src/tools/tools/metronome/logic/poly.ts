/**
 * 폴리리듬 (순수 함수, 테스트 대상)
 *
 * 구간(1박 또는 1마디) 길이 T 안에 레이어 A는 N번, 레이어 B는 M번 균등하게 클릭한다.
 * - 두 레이어가 만나는 첫 박(구간 시작)은 강, 비율이 서로소가 아니어서 중간에 다시 만나는 박은 중, 나머지는 약
 * - 재생 중 변경 지점은 레이어 A의 각 박 시작
 * - 볼륨, 솔로, 뮤트는 마디에 넣지 않고 소리를 예약하는 순간에 정한다 (layerGain)
 */
import type { BarInfo, Click, ClickLevel } from '../../../../audio/scheduler/types'
import { DEFAULT_SOUND, isSoundId, type SoundId } from '../../../../audio/sounds'
import { MIN_CLICK_GAP_SEC } from './bar'
import { defaultReference, isDenominator, isValidMeter, type Meter } from './meter'
import {
  DEFAULT_VOLUME,
  LEVEL_DB_MAX,
  LEVEL_DB_MIN,
  type FlashMode,
  type LevelVolumes,
} from './settings'
import {
  changeReference,
  displayTempo,
  isNoteValue,
  NOTE_VALUES,
  setDisplayTempo,
  TEMPO_MAX,
  TEMPO_MIN,
  type NoteValue,
} from './tempo'

export const POLY_MIN = 2
export const POLY_MAX = 9

export type PolySpan = 'beat' | 'bar'

export interface PolyLayer {
  /** 구간 안 클릭 수 (2~9) */
  count: number
  sound: SoundId
  /** 레이어 볼륨(dB) */
  volumeDb: number
  /** 팬 -100(L100) ~ 100(R100) */
  pan: number
  solo: boolean
  mute: boolean
}

export interface PolySettings {
  /** 4분음표 기준 BPM. 일반 모드와 공유 */
  quarterBpm: number
  /** 템포 기준 음표. 일반 모드와 공유 */
  ref: NoteValue
  span: PolySpan
  /** 구간이 1마디일 때의 박자 */
  meter: Meter
  layers: [PolyLayer, PolyLayer]
  /** 전체, 강, 약만 화면에서 조절한다. 중(중간에 다시 만나는 박)은 강과 약의 가운데 */
  volume: LevelVolumes
  flash: FlashMode
  countIn: boolean
}

/** 자주 쓰는 비율 (A:B) */
export const QUICK_RATIOS: readonly [number, number][] = [
  [3, 2],
  [4, 3],
  [5, 4],
  [5, 3],
  [7, 4],
]

const DEFAULT_POLY_METER: Meter = { num: 4, den: 4 }

export const DEFAULT_POLY: PolySettings = {
  quarterBpm: 120,
  ref: 'quarter',
  span: 'beat',
  meter: DEFAULT_POLY_METER,
  layers: [
    { count: 3, sound: DEFAULT_SOUND, volumeDb: 0, pan: -30, solo: false, mute: false },
    { count: 2, sound: 'rimshot', volumeDb: 0, pan: 30, solo: false, mute: false },
  ],
  volume: DEFAULT_VOLUME,
  flash: 'off',
  countIn: false,
}

/** 폴리리듬 재생 위치 (화면 표시용) */
export interface PolyPosition {
  /** 레이어 A, B의 지금 박 (정지 중이면 null) */
  beats: [number | null, number | null]
  /** 재생 시작부터 몇 번째 구간 (1부터, 예비박 제외). 정지 중이면 0 */
  cycle: number
  /** 예비박 중이면 남은 박 수 */
  countLeft: number | null
}

export const POLY_IDLE: PolyPosition = { beats: [null, null], cycle: 0, countLeft: null }

// ── 구간과 60ms 조건 ─────────────────────────────

/** 마디 길이 (4분음표 몇 개). 4/4 = 4, 6/8 = 3, 7/8 = 3.5 */
export function barQuarters(m: Meter): number {
  return m.num * (4 / m.den)
}

/** 구간 길이(초). 1박 = 기준 음표 하나의 길이, 1마디 = 박자의 마디 길이 */
export function spanSeconds(s: Pick<PolySettings, 'quarterBpm' | 'ref' | 'span' | 'meter'>): number {
  const quarterSec = 60 / s.quarterBpm
  return s.span === 'beat' ? quarterSec * NOTE_VALUES[s.ref] : quarterSec * barQuarters(s.meter)
}

/** 레이어 안 클릭 간격이 60ms 이상인지 */
export function countsAllowed(spanSec: number, a: number, b: number): boolean {
  return spanSec / Math.max(a, b) >= MIN_CLICK_GAP_SEC - 1e-9
}

/** 비율로 고를 수 있는 수인지: 2~9, 다른 레이어와 같지 않음, 60ms 조건 */
export function countOptionAllowed(s: PolySettings, layer: 0 | 1, n: number): boolean {
  const other = s.layers[layer === 0 ? 1 : 0].count
  return n >= POLY_MIN && n <= POLY_MAX && n !== other && countsAllowed(spanSeconds(s), n, other)
}

/** 비율 (a, b)를 고를 수 있는지 */
export function ratioAllowed(s: PolySettings, a: number, b: number): boolean {
  return a !== b && a >= POLY_MIN && a <= POLY_MAX && b >= POLY_MIN && b <= POLY_MAX && countsAllowed(spanSeconds(s), a, b)
}

/** 60ms 조건을 지키는 화면 템포 최댓값 (소수 첫째 자리 내림, 20~300 안) */
export function maxPolyTempo(s: PolySettings): number {
  const maxN = Math.max(s.layers[0].count, s.layers[1].count)
  // 화면 템포 d일 때 구간 길이: 1박 = 60/d, 1마디 = 60 × 마디 4분음표 수 / (d × 기준 음표 값)
  const factor = s.span === 'beat' ? 60 : (60 * barQuarters(s.meter)) / NOTE_VALUES[s.ref]
  const max = factor / (MIN_CLICK_GAP_SEC * maxN)
  return Math.max(TEMPO_MIN, Math.min(TEMPO_MAX, Math.floor(max * 10 + 1e-6) / 10))
}

// ── 마디 ─────────────────────────────────────────

/** 레이어 A의 k번째, 레이어 B의 j번째가 같은 시각인지: k/N = j/M */
function levelAt(k: number, n: number, other: number): ClickLevel {
  if (k === 0) return 'strong'
  return (k * other) % n === 0 ? 'medium' : 'weak'
}

/**
 * 폴리리듬 한 구간.
 * countIn이면 예비박: 레이어 A만 울린다.
 */
export function buildPolyBar(s: PolySettings, countIn = false): BarInfo {
  const T = spanSeconds(s)
  const [a, b] = s.layers
  const clicks: Click[] = []
  const layers = countIn ? [a] : [a, b]
  layers.forEach((layer, i) => {
    const n = layer.count
    const other = s.layers[i === 0 ? 1 : 0].count
    for (let k = 0; k < n; k++) {
      clicks.push({
        at: (k * T) / n,
        level: countIn ? (k === 0 ? 'strong' : 'weak') : levelAt(k, n, other),
        layer: i,
        sound: layer.sound,
        pan: layer.pan / 100,
        beat: k,
      })
    }
  })
  clicks.sort((x, y) => x.at - y.at || x.layer - y.layer)
  return {
    duration: T,
    clicks,
    cuts: Array.from({ length: a.count }, (_, k) => (k * T) / a.count),
    beats: a.count,
    meta: { countIn },
  }
}

/** 화면 표시용: 레이어의 k번째 박 강세 */
export function polyLevel(s: PolySettings, layer: 0 | 1, k: number): ClickLevel {
  return levelAt(k, s.layers[layer].count, s.layers[layer === 0 ? 1 : 0].count)
}

// ── 볼륨, 솔로, 뮤트 ─────────────────────────────

/** 레이어가 들리는지: 뮤트가 아니고, 솔로가 하나라도 켜져 있으면 솔로인 레이어만 */
export function layerAudible(layers: readonly PolyLayer[], i: number): boolean {
  const l = layers[i]
  if (!l || l.mute) return false
  return layers.some((x) => x.solo) ? l.solo : true
}

/** 클릭 이득(dB)과 들리는지. 중은 강과 약의 가운데 */
export function polyClickDb(v: LevelVolumes, level: ClickLevel, layer: PolyLayer): number {
  const lv = level === 'strong' ? v.strong : level === 'medium' ? (v.strong + v.weak) / 2 : v.weak
  return lv + layer.volumeDb
}

// ── 상태 전환 ────────────────────────────────────

export type PolyNotice = { kind: 'clamped'; value: number } | { kind: 'polyMax'; value: number }

export interface PolyChange {
  settings: PolySettings
  notices: PolyNotice[]
}

/** 60ms 조건에 맞게 템포를 낮춘다 */
function fitTempo(s: PolySettings, notices: PolyNotice[]): PolySettings {
  const max = maxPolyTempo(s)
  const shown = displayTempo(s.quarterBpm, s.ref)
  if (shown <= max + 1e-9) return s
  notices.push({ kind: 'polyMax', value: max })
  return { ...s, quarterBpm: setDisplayTempo(max, s.ref).quarterBpm }
}

export function setPolyTempo(s: PolySettings, display: number): PolyChange {
  const notices: PolyNotice[] = []
  const r = setDisplayTempo(display, s.ref)
  if (r.clamped) notices.push({ kind: 'clamped', value: r.display })
  return { settings: fitTempo({ ...s, quarterBpm: r.quarterBpm }, notices), notices }
}

export function setPolyReference(s: PolySettings, ref: NoteValue): PolyChange {
  const notices: PolyNotice[] = []
  const r = changeReference(s.quarterBpm, ref)
  if (r.clamped) notices.push({ kind: 'clamped', value: r.display })
  return { settings: fitTempo({ ...s, ref, quarterBpm: r.quarterBpm }, notices), notices }
}

/** 박자 변경 (구간 1마디): 일반 모드처럼 기준 음표를 박자에 맞추고 실제 속도는 유지 */
export function setPolyMeter(s: PolySettings, meter: Meter): PolyChange {
  if (!isValidMeter(meter)) return { settings: s, notices: [] }
  return setPolyReference({ ...s, meter }, defaultReference(meter, 'big'))
}

export function setPolySpan(s: PolySettings, span: PolySpan): PolyChange {
  const notices: PolyNotice[] = []
  return { settings: fitTempo({ ...s, span }, notices), notices }
}

/** 비율 변경. 고를 수 없는 비율이면 그대로 */
export function setRatio(s: PolySettings, a: number, b: number): PolySettings {
  if (!ratioAllowed(s, a, b)) return s
  return { ...s, layers: [{ ...s.layers[0], count: a }, { ...s.layers[1], count: b }] }
}

/** A와 B의 수를 맞바꾼다 (소리, 팬 등 레이어 설정은 그대로) */
export function swapRatio(s: PolySettings): PolySettings {
  return setRatio(s, s.layers[1].count, s.layers[0].count)
}

export function updateLayer(s: PolySettings, i: 0 | 1, patch: Partial<PolyLayer>): PolySettings {
  const layers: [PolyLayer, PolyLayer] = [s.layers[0], s.layers[1]]
  layers[i] = { ...layers[i], ...patch, count: layers[i].count }
  return { ...s, layers }
}

// ── 저장값 검증 ──────────────────────────────────

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fallback

function sanitizeLayer(raw: unknown, d: PolyLayer): PolyLayer {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof PolyLayer, unknown>>
  return {
    count: Number.isInteger(r.count) ? num(r.count, POLY_MIN, POLY_MAX, d.count) : d.count,
    sound: isSoundId(r.sound) ? r.sound : d.sound,
    volumeDb: num(r.volumeDb, LEVEL_DB_MIN, LEVEL_DB_MAX, d.volumeDb),
    pan: Math.round(num(r.pan, -100, 100, d.pan)),
    solo: typeof r.solo === 'boolean' ? r.solo : false,
    mute: typeof r.mute === 'boolean' ? r.mute : false,
  }
}

export function sanitizePoly(raw: unknown): PolySettings {
  const d = DEFAULT_POLY
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<Record<keyof PolySettings, unknown>>
  const m = r.meter as Partial<Meter> | undefined
  const meter: Meter =
    m && typeof m.num === 'number' && isDenominator(m.den) && isValidMeter({ num: m.num, den: m.den })
      ? { num: m.num, den: m.den }
      : d.meter
  const ref = isNoteValue(r.ref) ? r.ref : d.ref
  const q = typeof r.quarterBpm === 'number' && Number.isFinite(r.quarterBpm) ? r.quarterBpm : d.quarterBpm
  const quarterBpm = setDisplayTempo(displayTempo(q, ref), ref).quarterBpm
  const rl = Array.isArray(r.layers) ? r.layers : []
  let layers: [PolyLayer, PolyLayer] = [sanitizeLayer(rl[0], d.layers[0]), sanitizeLayer(rl[1], d.layers[1])]
  if (layers[0].count === layers[1].count) {
    layers = [
      { ...layers[0], count: d.layers[0].count },
      { ...layers[1], count: d.layers[1].count },
    ]
  }
  const v = (r.volume ?? {}) as Partial<Record<keyof LevelVolumes, unknown>>
  const s: PolySettings = {
    quarterBpm,
    ref,
    span: r.span === 'bar' ? 'bar' : 'beat',
    meter,
    layers,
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
  return fitTempo(s, [])
}
