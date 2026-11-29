import { mod12, type PitchName } from '../../../../music/pitch'
import { SCALES, type ScaleDef } from '../data/scales'
import { maskOf, pcsOfMask, rotateMask, semisOf } from './formula'
import { compareInGroup, compareMatches, NEAR_MIN_NOTES } from './rank'

/** 찾기 모드 입력 하나. 미디·건반·텍스트 어느 쪽이든 이 모양으로 쌓는다 */
export interface InputEvent {
  midi: number
  /** 텍스트로 입력했을 때의 철자 */
  name?: PitchName
}

export interface InputSummary {
  /** 서로 다른 음 종류 (입력 순서) */
  pcs: number[]
  mask: number
  /** 음 종류별 나온 횟수 */
  counts: Map<number, number>
  /** 입력한 철자 (음 종류별 처음 것) */
  names: Map<number, PitchName>
}

export function summarize(events: readonly InputEvent[]): InputSummary {
  const pcs: number[] = []
  const counts = new Map<number, number>()
  const names = new Map<number, PitchName>()
  for (const e of events) {
    const pc = mod12(e.midi)
    if (!counts.has(pc)) pcs.push(pc)
    counts.set(pc, (counts.get(pc) ?? 0) + 1)
    if (e.name && !names.has(pc)) names.set(pc, e.name)
  }
  return { pcs, mask: maskOf(pcs), counts, names }
}

export interface Match {
  scale: ScaleDef
  tonicPc: number
  /** 스케일 음 구성 (실제 음 종류) */
  mask: number
  /** 입력 외에 더 들어가야 하는 음 수 */
  missing: number
  /** 스케일 밖에 있는 입력 음 (1음 다른 후보에서만 1개) */
  outside: number[]
  tier: number
  size: number
  order: number
}

export interface MatchGroup {
  mask: number
  missing: number
  outside: number[]
  items: Match[]
}

export interface FindResult {
  exact: Match[]
  near: Match[]
}

const countBits = (m: number) => pcsOfMask(m).length

function candidates(input: InputSummary, tonicPc: number | null, maxOutside: 0 | 1): Match[] {
  const out: Match[] = []
  SCALES.forEach((scale, order) => {
    if (scale.dictionaryOnly) return
    const base = maskOf(semisOf(scale))
    const tonics = tonicPc === null ? Array.from({ length: 12 }, (_, i) => i) : [tonicPc]
    for (const t of tonics) {
      const mask = rotateMask(base, t)
      const outsideMask = input.mask & ~mask
      const outside = pcsOfMask(outsideMask)
      if (outside.length !== maxOutside) continue
      out.push({
        scale,
        tonicPc: t,
        mask,
        missing: countBits(mask & ~input.mask),
        outside,
        tier: scale.tier,
        size: countBits(mask),
        order,
      })
    }
  })
  return out.sort((a, b) => compareMatches(a, b) || a.tonicPc - b.tonicPc)
}

/** 입력 음이 모두 들어 있는 스케일과, 정확히 1음만 벗어나는 스케일 */
export function findScales(input: InputSummary, tonicPc: number | null): FindResult {
  if (input.pcs.length === 0) return { exact: [], near: [] }
  return {
    exact: candidates(input, tonicPc, 0),
    near: input.pcs.length >= NEAR_MIN_NOTES ? candidates(input, tonicPc, 1) : [],
  }
}

/** 묶음 안에서 앞에 둘 으뜸음 순위: 가장 많이 나온 음, 같으면 처음 입력한 음 */
export function tonicPreference(input: InputSummary): (pc: number) => number {
  const ranked = [...input.pcs].sort((a, b) => (input.counts.get(b) ?? 0) - (input.counts.get(a) ?? 0) || input.pcs.indexOf(a) - input.pcs.indexOf(b))
  return (pc) => {
    const i = ranked.indexOf(pc)
    return i < 0 ? Infinity : i
  }
}

/** 으뜸음 지정 없음: 같은 음 구성끼리 묶는다 */
export function groupMatches(matches: readonly Match[], input: InputSummary): MatchGroup[] {
  const byMask = new Map<number, Match[]>()
  for (const m of matches) {
    const list = byMask.get(m.mask)
    if (list) list.push(m)
    else byMask.set(m.mask, [m])
  }
  const pref = tonicPreference(input)
  const groups = [...byMask.entries()].map(([mask, items]) => {
    items.sort((a, b) => compareInGroup(a, b, pref))
    return { mask, missing: items[0].missing, outside: items[0].outside, items }
  })
  const key = (g: MatchGroup) => ({
    missing: g.missing,
    tier: Math.min(...g.items.map((i) => i.tier)),
    size: g.items[0].size,
    order: Math.min(...g.items.map((i) => i.order)),
  })
  return groups.sort((a, b) => compareMatches(key(a), key(b)) || a.mask - b.mask)
}
