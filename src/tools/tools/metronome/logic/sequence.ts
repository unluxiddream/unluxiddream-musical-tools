/**
 * 변박 시퀀스 (순수 함수, 테스트 대상)
 *
 * 블록 = 박자 + 마디 수 + 강세 그룹 (+ 선택 사항: 블록 템포). 블록을 차례로 이어 재생한다.
 * - 템포 규칙: 기본은 음표 길이 유지 (4분음표 = 120이면 7/8의 8분음표는 그 절반 길이).
 *   블록에 템포를 지정한 경우에만 그 블록에서 템포가 바뀐다.
 * - 소리, 세분, 스윙, 복합박자 클릭 단위는 시퀀스 전체 설정 하나를 쓴다.
 *   블록의 박자, 템포에서 쓸 수 없는 세분은 그 블록에서만 빠진다.
 */
import type { BarInfo } from '../../../../audio/scheduler/types'
import { DEFAULT_SOUND, isSoundId, type SoundId } from '../../../../audio/sounds'
import { beatSeconds, buildBasicBar, clampSwing, subdivisionAllowed, subdivisionOptions, SWING_MIN, type Subdivision } from './bar'
import {
  acceptsGroups,
  accentsFromGroups,
  defaultAccents,
  isDenominator,
  isValidMeter,
  parseGroups,
  type AccentLevel,
  type ClickUnit,
  type Meter,
} from './meter'
import { DEFAULT_VOLUME, LEVEL_DB_MAX, LEVEL_DB_MIN, type FlashMode, type LevelVolumes } from './settings'
import {
  changeReference,
  displayTempo,
  formatTempo,
  isNoteValue,
  parseTempoInput,
  setDisplayTempo,
  TEMPO_MAX,
  TEMPO_MIN,
  type NoteValue,
} from './tempo'

export const BLOCK_MAX = 64
export const BARS_MIN = 1
export const BARS_MAX = 99

export interface Block {
  /** 화면용 식별자 (드래그, 선택) */
  id: string
  meter: Meter
  bars: number
  /** 강세 그룹 (분모 음표 단위, 합 = 분자). null이면 박자별 기본 강세 */
  groups: number[] | null
  /** 블록 템포 (4분음표 기준 BPM). null이면 전체 템포 */
  quarterBpm: number | null
}

export interface SequenceSettings {
  /** 4분음표 기준 BPM. 일반, 폴리리듬 모드와 공유 */
  quarterBpm: number
  /** 템포 기준 음표. 공유 */
  ref: NoteValue
  blocks: Block[]
  repeat: boolean
  /** 복합박자 블록의 클릭 단위 */
  unit: ClickUnit
  sub: Subdivision
  swing: number
  sound: SoundId
  volume: LevelVolumes
  flash: FlashMode
  countIn: boolean
}

let seq = 0
/** 블록 식별자 (화면에서만 쓰고, 저장된 값은 불러올 때 새로 붙인다) */
export function newBlockId(): string {
  seq += 1
  return `b${Date.now().toString(36)}${seq.toString(36)}`
}

export function makeBlock(meter: Meter, bars = 1, groups: number[] | null = null, quarterBpm: number | null = null): Block {
  return { id: newBlockId(), meter, bars, groups, quarterBpm }
}

export const SEQUENCE_SUBS: readonly Subdivision[] = [1, 2, 3, 4]

export function defaultSequence(): SequenceSettings {
  return {
    quarterBpm: 120,
    ref: 'quarter',
    blocks: [makeBlock({ num: 4, den: 4 }, 2), makeBlock({ num: 7, den: 8 }, 1, [2, 2, 3]), makeBlock({ num: 5, den: 4 }, 1, [3, 2])],
    repeat: true,
    unit: 'unit',
    sub: 1,
    swing: SWING_MIN,
    sound: DEFAULT_SOUND,
    volume: DEFAULT_VOLUME,
    flash: 'off',
    countIn: false,
  }
}

// ── 블록 → 마디 ──────────────────────────────────

/** 블록의 실제 템포 (4분음표 BPM) */
export function blockTempo(s: Pick<SequenceSettings, 'quarterBpm'>, b: Block): number {
  return b.quarterBpm ?? s.quarterBpm
}

/** 블록의 강세: 그룹이 있고 그룹을 받는 클릭 단위면 그룹대로, 아니면 박자별 기본 강세 */
export function blockAccents(b: Block, unit: ClickUnit): AccentLevel[] {
  if (b.groups && acceptsGroups(b.meter, unit)) return accentsFromGroups(b.groups)
  return defaultAccents(b.meter, unit)
}

/** 이 블록에서 전체 세분 설정이 빠지는지 (박자에 없는 세분이거나 60ms 조건) */
export function subSkipped(s: SequenceSettings, b: Block): boolean {
  if (s.sub === 1) return false
  if (!subdivisionOptions(b.meter, s.unit).includes(s.sub)) return true
  return !subdivisionAllowed(s.sub, beatSeconds(blockTempo(s, b), b.meter, s.unit))
}

export function totalBars(blocks: readonly Block[]): number {
  return blocks.reduce((a, b) => a + b.bars, 0)
}

/**
 * 시퀀스의 index번째 마디(0부터)가 어느 블록의 몇 번째 마디인지.
 * 반복이 꺼져 있으면 끝 뒤는 null, 켜져 있으면 처음으로 돌아간다.
 */
export function locate(blocks: readonly Block[], index: number, repeat: boolean): { block: number; bar: number } | null {
  const total = totalBars(blocks)
  if (total === 0 || index < 0) return null
  if (index >= total && !repeat) return null
  let i = index % total
  for (let k = 0; k < blocks.length; k++) {
    if (i < blocks[k].bars) return { block: k, bar: i }
    i -= blocks[k].bars
  }
  return null
}

function blockBar(s: SequenceSettings, b: Block): BarInfo {
  return buildBasicBar({
    quarterBpm: blockTempo(s, b),
    meter: b.meter,
    unit: s.unit,
    accents: blockAccents(b, s.unit),
    sub: s.sub,
    swing: s.swing,
    sound: s.sound,
  })
}

/**
 * 공급자용: index번째 마디. countInOn이면 0번이 예비박(첫 블록의 박자로 1마디)이고 그 뒤로 한 칸씩 밀린다.
 * meta: countIn, block(블록 번호), bar(블록 안 마디 번호), bars(블록 마디 수)
 */
export function sequenceBarAt(s: SequenceSettings, index: number, countInOn: boolean): BarInfo | null {
  if (countInOn && index === 0) {
    const first = s.blocks[0]
    if (!first) return null
    return { ...blockBar(s, first), meta: { countIn: true, block: 0, bar: 0, bars: first.bars } }
  }
  const loc = locate(s.blocks, countInOn ? index - 1 : index, s.repeat)
  if (!loc) return null
  const b = s.blocks[loc.block]
  return { ...blockBar(s, b), meta: { countIn: false, block: loc.block, bar: loc.bar, bars: b.bars } }
}

// ── 텍스트 빠른 입력 ─────────────────────────────

export type ParseError =
  | { kind: 'empty' }
  | { kind: 'tooMany'; max: number }
  | { kind: 'format'; item: number; text: string }
  | { kind: 'meter'; item: number; text: string }
  | { kind: 'groups'; item: number; text: string; sum: number; beats: number }
  | { kind: 'bars'; item: number; text: string }
  | { kind: 'tempo'; item: number; text: string }

export type ParseResult = { ok: true; blocks: Block[] } | { ok: false; error: ParseError }

/** 괄호 안의 쉼표는 나누지 않는다: "7/8(2,2,3), 4/4" → ["7/8(2,2,3)", "4/4"] */
function splitItems(text: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of text) {
    if (ch === '(') depth++
    if (ch === ')') depth = Math.max(0, depth - 1)
    if ((ch === ',' || ch === '，' || ch === '、') && depth === 0) {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out.map((x) => x.trim()).filter((x) => x.length > 0)
}

const ITEM = /^(\d+)\s*\/\s*(\d+)\s*(?:\(([^)]*)\))?\s*(?:[*xX×]\s*(\d+))?\s*(?:@\s*([\d.,]+))?$/

/**
 * "4/4*2, 7/8(2+2+3), 5/4(3+2)@90" → 블록 목록.
 * 형식: 박자[(강세 그룹)][*마디 수][@템포]. 템포는 화면 기준 음표(ref) 단위.
 */
export function parseSequence(text: string, ref: NoteValue): ParseResult {
  const items = splitItems(text)
  if (items.length === 0) return { ok: false, error: { kind: 'empty' } }
  if (items.length > BLOCK_MAX) return { ok: false, error: { kind: 'tooMany', max: BLOCK_MAX } }
  const blocks: Block[] = []
  for (let i = 0; i < items.length; i++) {
    const raw = items[i]
    const item = i + 1
    const m = ITEM.exec(raw)
    if (!m) return { ok: false, error: { kind: 'format', item, text: raw } }
    const meter = { num: Number(m[1]), den: Number(m[2]) as Meter['den'] }
    if (!isDenominator(meter.den) || !isValidMeter(meter)) return { ok: false, error: { kind: 'meter', item, text: raw } }
    let groups: number[] | null = null
    if (m[3] !== undefined) {
      const g = parseGroups(m[3], meter.num)
      if (!g.ok) {
        const sum = g.error === 'sum' ? (g.sum ?? 0) : 0
        return { ok: false, error: { kind: 'groups', item, text: raw, sum, beats: meter.num } }
      }
      groups = g.groups
    }
    const bars = m[4] !== undefined ? Number(m[4]) : 1
    if (!Number.isInteger(bars) || bars < BARS_MIN || bars > BARS_MAX) return { ok: false, error: { kind: 'bars', item, text: raw } }
    let quarterBpm: number | null = null
    if (m[5] !== undefined) {
      const v = parseTempoInput(m[5])
      if (v === null || v < TEMPO_MIN || v > TEMPO_MAX) return { ok: false, error: { kind: 'tempo', item, text: raw } }
      quarterBpm = setDisplayTempo(v, ref).quarterBpm
    }
    blocks.push(makeBlock(meter, bars, groups, quarterBpm))
  }
  return { ok: true, blocks }
}

/** 블록 하나 → "7/8(2+2+3)*2@90" */
export function serializeBlock(b: Block, ref: NoteValue): string {
  let out = `${b.meter.num}/${b.meter.den}`
  if (b.groups) out += `(${b.groups.join('+')})`
  if (b.bars > 1) out += `*${b.bars}`
  if (b.quarterBpm !== null) out += `@${formatTempo(displayTempo(b.quarterBpm, ref))}`
  return out
}

export function serializeSequence(blocks: readonly Block[], ref: NoteValue): string {
  return blocks.map((b) => serializeBlock(b, ref)).join(', ')
}

// ── 편집 ─────────────────────────────────────────

export function addBlock(blocks: readonly Block[], block: Block = makeBlock({ num: 4, den: 4 })): Block[] {
  return blocks.length >= BLOCK_MAX ? [...blocks] : [...blocks, block]
}

/** 바로 뒤에 복제 */
export function duplicateBlock(blocks: readonly Block[], id: string): Block[] {
  const i = blocks.findIndex((b) => b.id === id)
  if (i < 0 || blocks.length >= BLOCK_MAX) return [...blocks]
  const copy: Block = { ...blocks[i], id: newBlockId(), groups: blocks[i].groups ? [...blocks[i].groups!] : null }
  return [...blocks.slice(0, i + 1), copy, ...blocks.slice(i + 1)]
}

/** 삭제. 블록은 최소 1개 남긴다 */
export function removeBlock(blocks: readonly Block[], id: string): Block[] {
  if (blocks.length <= 1) return [...blocks]
  return blocks.filter((b) => b.id !== id)
}

/** from 위치의 블록을 to 위치로 */
export function moveBlock(blocks: readonly Block[], from: number, to: number): Block[] {
  const out = [...blocks]
  if (from < 0 || from >= out.length) return out
  const t = Math.max(0, Math.min(out.length - 1, to))
  const [b] = out.splice(from, 1)
  out.splice(t, 0, b)
  return out
}

export function updateBlock(blocks: readonly Block[], id: string, patch: Partial<Omit<Block, 'id'>>): Block[] {
  return blocks.map((b) => {
    if (b.id !== id) return b
    const next = { ...b, ...patch }
    // 박자가 바뀌어 그룹 합이 맞지 않으면 그룹을 지운다
    if (next.groups && next.groups.reduce((x, y) => x + y, 0) !== next.meter.num) next.groups = null
    next.bars = Math.max(BARS_MIN, Math.min(BARS_MAX, Math.round(next.bars)))
    return next
  })
}

/** 기준 음표 변경 (공유 템포와 함께, 실제 속도 유지) */
export function setSequenceReference(s: SequenceSettings, ref: NoteValue): { settings: SequenceSettings; clamped: number | null } {
  const r = changeReference(s.quarterBpm, ref)
  return { settings: { ...s, ref, quarterBpm: r.quarterBpm }, clamped: r.clamped ? r.display : null }
}

// ── 저장값 검증 ──────────────────────────────────

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fallback

function sanitizeBlock(raw: unknown): Block | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<Record<keyof Block, unknown>>
  const m = r.meter as Partial<Meter> | undefined
  if (!m || typeof m.num !== 'number' || !isDenominator(m.den) || !isValidMeter({ num: m.num, den: m.den })) return null
  const meter: Meter = { num: m.num, den: m.den }
  const bars = Number.isInteger(r.bars) ? num(r.bars, BARS_MIN, BARS_MAX, 1) : 1
  let groups: number[] | null = null
  if (Array.isArray(r.groups) && r.groups.every((g) => Number.isInteger(g) && g >= 1)) {
    const g = r.groups as number[]
    if (g.reduce((a, b) => a + b, 0) === meter.num) groups = [...g]
  }
  const q = r.quarterBpm
  const quarterBpm = typeof q === 'number' && Number.isFinite(q) && q >= TEMPO_MIN / 3 && q <= TEMPO_MAX * 3 ? q : null
  return { id: newBlockId(), meter, bars, groups, quarterBpm }
}

export function sanitizeSequence(raw: unknown): SequenceSettings {
  const d = defaultSequence()
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<Record<keyof SequenceSettings, unknown>>
  const ref = isNoteValue(r.ref) ? r.ref : d.ref
  const q = typeof r.quarterBpm === 'number' && Number.isFinite(r.quarterBpm) ? r.quarterBpm : d.quarterBpm
  const quarterBpm = setDisplayTempo(displayTempo(q, ref), ref).quarterBpm
  const blocks = (Array.isArray(r.blocks) ? r.blocks : [])
    .map(sanitizeBlock)
    .filter((b): b is Block => b !== null)
    .slice(0, BLOCK_MAX)
  const v = (r.volume ?? {}) as Partial<Record<keyof LevelVolumes, unknown>>
  return {
    quarterBpm,
    ref,
    blocks: blocks.length ? blocks : d.blocks,
    repeat: typeof r.repeat === 'boolean' ? r.repeat : d.repeat,
    unit: r.unit === 'big' || r.unit === 'unit' ? r.unit : d.unit,
    sub: SEQUENCE_SUBS.includes(r.sub as Subdivision) ? (r.sub as Subdivision) : 1,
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
}

/** 저장, 비교용: 화면 식별자(id)를 뺀 값 */
export function stripIds(s: SequenceSettings): Omit<SequenceSettings, 'blocks'> & { blocks: Omit<Block, 'id'>[] } {
  return { ...s, blocks: s.blocks.map((b) => ({ meter: b.meter, bars: b.bars, groups: b.groups, quarterBpm: b.quarterBpm })) }
}
