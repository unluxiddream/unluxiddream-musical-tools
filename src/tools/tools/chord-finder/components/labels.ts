import type { Strings } from '../../../../i18n'
import { fmt } from '../../../../i18n'
import { nameText, pitchText, type OctaveNaming } from '../../../../music/pitch'
import type { Analysis, Candidate } from '../logic/detect'
import type { Key } from '../logic/keys'
import { chordName, intervalInfo, type NameStyle } from '../logic/naming'
import type { Notation } from '../logic/rank'
import { romanNumeral } from '../logic/roman'

type T = Strings['chordFinder']

export interface LabelCtx {
  t: T
  key: Key | null
  notation: Notation
  style: NameStyle
  naming: OctaveNaming
}

export function romanOf(c: Candidate, ctx: LabelCtx): string | null {
  return ctx.key ? romanNumeral(c, ctx.key, ctx.notation, ctx.style) : null
}

export function funcText(c: Candidate, ctx: LabelCtx): string {
  const f = c.func
  const t = ctx.t.func
  switch (f.kind) {
    case 'diatonic':
      return t.diatonic
    case 'secondary':
      return fmt(f.fn === 'V' ? t.secondaryV : t.secondaryVii, { roman: romanOf(c, ctx) ?? '' })
    case 'borrowed':
      return fmt(t.borrowed, { mode: ctx.t.modeShort[f.mode] })
    case 'neapolitan':
      return t.neapolitan
    case 'aug6':
      return t[f.which]
    case 'cad64':
      return t.cad64
    case 'other':
      return t.other
    default:
      return ''
  }
}

export function nameOf(c: Candidate, ctx: LabelCtx): string {
  return chordName(c, ctx.style)
}

export function intervalText(a: Extract<Analysis, { kind: 'interval' }>, t: T): string {
  const iv = intervalInfo(a.low, a.high)
  return fmt(t.interval.name, { quality: t.interval.quality[iv.quality], number: iv.number })
}

export function headline(a: Analysis, selected: Candidate | null, ctx: LabelCtx, preferRoman: boolean): string {
  if (a.kind === 'empty') return ''
  if (a.kind === 'single') return pitchText(a.note, ctx.naming)
  if (a.kind === 'interval') {
    if (preferRoman && selected && ctx.key) return romanOf(selected, ctx) ?? intervalText(a, ctx.t)
    return intervalText(a, ctx.t)
  }
  if (!selected) return ''
  if (preferRoman && ctx.key) return romanOf(selected, ctx) ?? nameOf(selected, ctx)
  return nameOf(selected, ctx)
}

export { nameText }
