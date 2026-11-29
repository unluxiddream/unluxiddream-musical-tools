import type { BarInfo, Click, ClickLevel } from '../../../../audio/scheduler/types'
import type { SoundId } from '../../../../audio/sounds'
import { beatQuarters, beatsPerBar, effectiveUnit, isCompound, type AccentLevel, type ClickUnit, type Meter } from './meter'

export type Subdivision = 1 | 2 | 3 | 4 | 6

export const SWING_MIN = 50
export const SWING_MAX = 75

export const MIN_CLICK_GAP_SEC = 0.06

export function subdivisionOptions(m: Meter, unit: ClickUnit): readonly Subdivision[] {
  if (!isCompound(m)) return [1, 2, 3, 4]
  return effectiveUnit(m, unit) === 'big' ? [1, 3, 6] : [1, 2]
}

export function beatSeconds(quarterBpm: number, m: Meter, unit: ClickUnit): number {
  return (60 / quarterBpm) * beatQuarters(m, unit)
}

export function subdivisionAllowed(sub: Subdivision, beatSec: number): boolean {
  return sub === 1 || beatSec / sub >= MIN_CLICK_GAP_SEC - 1e-9
}

export function swingActive(sub: Subdivision): boolean {
  return sub === 2
}

export function clampSwing(v: number): number {
  if (!Number.isFinite(v)) return SWING_MIN
  return Math.min(SWING_MAX, Math.max(SWING_MIN, Math.round(v)))
}

export function subdivisionOffsets(sub: Subdivision, swing = SWING_MIN): number[] {
  if (sub === 2) return [0, clampSwing(swing) / 100]
  return Array.from({ length: sub }, (_, i) => i / sub)
}

export interface BasicBarInput {
  quarterBpm: number
  meter: Meter
  unit: ClickUnit
  accents: readonly AccentLevel[]
  sub: Subdivision
  swing: number
  sound: SoundId
}

const LEVEL: Record<Exclude<AccentLevel, 'mute'>, ClickLevel> = { strong: 'strong', medium: 'medium', weak: 'weak' }

export function buildBasicBar(input: BasicBarInput): BarInfo {
  const { meter, unit, sound } = input
  const beats = beatsPerBar(meter, unit)
  const beatSec = beatSeconds(input.quarterBpm, meter, unit)
  const sub = subdivisionOptions(meter, unit).includes(input.sub) && subdivisionAllowed(input.sub, beatSec) ? input.sub : 1
  const offsets = subdivisionOffsets(sub, swingActive(sub) ? input.swing : SWING_MIN)

  const clicks: Click[] = []
  const cuts: number[] = []
  for (let b = 0; b < beats; b++) {
    const start = b * beatSec
    cuts.push(start)
    const level = input.accents[b] ?? 'weak'
    if (level === 'mute') continue
    offsets.forEach((o, i) => {
      clicks.push({
        at: start + o * beatSec,
        level: i === 0 ? LEVEL[level] : 'sub',
        layer: 0,
        sound,
        pan: 0,
        beat: b,
      })
    })
  }
  return { duration: beats * beatSec, clicks, cuts, beats }
}
