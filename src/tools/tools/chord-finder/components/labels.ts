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
  return fmt(t.interval.name, { quality: t.interval.quality[iv.quality], number: intervalNumber(iv.number, t.interval.numbers) })
}

const HANZI = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']

/** 음정 도수 표기: arabic = 3, ordinal = 3rd (1도·8도는 unison·octave), hanzi = 三·十一·二十二 */
export function intervalNumber(n: number, style: string): string {
  if (style === 'ordinal') {
    if (n === 1) return 'unison'
    if (n === 8) return 'octave'
    const tens = n % 100
    const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
    return `${n}${suffix}`
  }
  if (style === 'hanzi' && n >= 1 && n < 100) {
    const t = Math.floor(n / 10)
    const o = n % 10
    if (t === 0) return HANZI[o]
    return `${t === 1 ? '' : HANZI[t]}十${HANZI[o]}`
  }
  return String(n)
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
