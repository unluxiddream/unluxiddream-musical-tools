import type { OctaveNaming } from '../../../../music/pitch'
import { MODES, type Mode } from './keys'
import { DEFAULT_STYLE, STYLE_OPTIONS, type NameStyle } from './naming'
import type { Notation } from './rank'

export interface ChordSettings {
  tonicPc: number | null
  mode: Mode
  notation: Notation
  style: NameStyle
  naming: OctaveNaming
  german: boolean
  movable: boolean
  keySound: boolean
  sustain: boolean
  midiDevice: string
}

export const DEFAULT_CHORD_SETTINGS: ChordSettings = {
  tonicPc: null,
  mode: 'major',
  notation: 'classical',
  style: DEFAULT_STYLE,
  naming: 'scientific',
  german: false,
  movable: false,
  keySound: true,
  sustain: false,
  midiDevice: 'all',
}

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)

export function sanitizeChordSettings(raw: unknown): ChordSettings {
  const d = DEFAULT_CHORD_SETTINGS
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<Record<keyof ChordSettings, unknown>>
  const st = (r.style ?? {}) as Partial<Record<keyof NameStyle, unknown>>
  const pick = <K extends keyof typeof STYLE_OPTIONS>(k: K): NameStyle[K] =>
    (STYLE_OPTIONS[k] as readonly unknown[]).includes(st[k]) ? (st[k] as NameStyle[K]) : DEFAULT_STYLE[k]
  return {
    tonicPc: Number.isInteger(r.tonicPc) && (r.tonicPc as number) >= 0 && (r.tonicPc as number) < 12 ? (r.tonicPc as number) : null,
    mode: MODES.includes(r.mode as Mode) ? (r.mode as Mode) : d.mode,
    notation: r.notation === 'jazz' ? 'jazz' : 'classical',
    style: { maj7: pick('maj7'), minor: pick('minor'), halfDim: pick('halfDim'), dim: pick('dim'), aug: pick('aug') },
    naming: r.naming === 'yamaha' ? 'yamaha' : 'scientific',
    german: bool(r.german, d.german),
    movable: bool(r.movable, d.movable),
    keySound: bool(r.keySound, d.keySound),
    sustain: bool(r.sustain, d.sustain),
    midiDevice: typeof r.midiDevice === 'string' && r.midiDevice.length < 200 ? r.midiDevice : d.midiDevice,
  }
}
