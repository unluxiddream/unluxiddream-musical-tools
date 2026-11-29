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
  id: string
  meter: Meter
  bars: number
  groups: number[] | null
  quarterBpm: number | null
}

export interface SequenceSettings {
  quarterBpm: number
  ref: NoteValue
  blocks: Block[]
  repeat: boolean
  unit: ClickUnit
  sub: Subdivision
  swing: number
  sound: SoundId
  volume: LevelVolumes
  flash: FlashMode
  countIn: boolean
}

let seq = 0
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

export function blockTempo(s: Pick<SequenceSettings, 'quarterBpm'>, b: Block): number {
  return b.quarterBpm ?? s.quarterBpm
}

export function blockAccents(b: Block, unit: ClickUnit): AccentLevel[] {
  if (b.groups && acceptsGroups(b.meter, unit)) return accentsFromGroups(b.groups)
  return defaultAccents(b.meter, unit)
}

export function subSkipped(s: SequenceSettings, b: Block): boolean {
  if (s.sub === 1) return false
  if (!subdivisionOptions(b.meter, s.unit).includes(s.sub)) return true
  return !subdivisionAllowed(s.sub, beatSeconds(blockTempo(s, b), b.meter, s.unit))
}

export function totalBars(blocks: readonly Block[]): number {
  return blocks.reduce((a, b) => a + b.bars, 0)
}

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

export type ParseError =
  | { kind: 'empty' }
  | { kind: 'tooMany'; max: number }
  | { kind: 'format'; item: number; text: string }
  | { kind: 'meter'; item: number; text: string }
  | { kind: 'groups'; item: number; text: string; sum: number; beats: number }
  | { kind: 'bars'; item: number; text: string }
  | { kind: 'tempo'; item: number; text: string }

export type ParseResult = { ok: true; blocks: Block[] } | { ok: false; error: ParseError }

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

export function addBlock(blocks: readonly Block[], block: Block = makeBlock({ num: 4, den: 4 })): Block[] {
  return blocks.length >= BLOCK_MAX ? [...blocks] : [...blocks, block]
}

export function duplicateBlock(blocks: readonly Block[], id: string): Block[] {
  const i = blocks.findIndex((b) => b.id === id)
  if (i < 0 || blocks.length >= BLOCK_MAX) return [...blocks]
  const copy: Block = { ...blocks[i], id: newBlockId(), groups: blocks[i].groups ? [...blocks[i].groups!] : null }
  return [...blocks.slice(0, i + 1), copy, ...blocks.slice(i + 1)]
}

export function removeBlock(blocks: readonly Block[], id: string): Block[] {
  if (blocks.length <= 1) return [...blocks]
  return blocks.filter((b) => b.id !== id)
}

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
    if (next.groups && next.groups.reduce((x, y) => x + y, 0) !== next.meter.num) next.groups = null
    next.bars = Math.max(BARS_MIN, Math.min(BARS_MAX, Math.round(next.bars)))
    return next
  })
}

export function setSequenceReference(s: SequenceSettings, ref: NoteValue): { settings: SequenceSettings; clamped: number | null } {
  const r = changeReference(s.quarterBpm, ref)
  return { settings: { ...s, ref, quarterBpm: r.quarterBpm }, clamped: r.clamped ? r.display : null }
}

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

export function stripIds(s: SequenceSettings): Omit<SequenceSettings, 'blocks'> & { blocks: Omit<Block, 'id'>[] } {
  return { ...s, blocks: s.blocks.map((b) => ({ meter: b.meter, bars: b.bars, groups: b.groups, quarterBpm: b.quarterBpm })) }
}
