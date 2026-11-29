import { mod12, pitchClass, type PitchName } from '../../../../music/pitch'
import { SCALE_BY_ID, SCALES, type ScaleDef } from '../data/scales'
import { maskOf, rotateMask, semisOf } from './formula'
import { spellScale } from './spell'

export interface Related {
  scale: ScaleDef
  tonic: PitchName
  /** 공식이 완전히 같음 (같은 스케일의 다른 이름) */
  sameFormula: boolean
  /** 이 스케일의 n번째 선법이면 n */
  modeDegree: number | null
}

/**
 * 같은 음 구성인 다른 스케일 (반음계 제외). 으뜸음 철자는 지금 스케일의 철자를 따른다.
 * 공식이 같은 것 → 이 스케일의 선법 → 나머지 순서.
 */
export function relatedScales(scale: ScaleDef, tonic: PitchName): Related[] {
  const tonicPc = pitchClass(tonic)
  const names = spellScale(scale, tonic)
  const semis = semisOf(scale)
  const mask = rotateMask(maskOf(semis), tonicPc)
  const out: Related[] = []
  for (const other of SCALES) {
    if (other.dictionaryOnly) continue
    const base = maskOf(semisOf(other))
    for (const s of semis) {
      const pc = mod12(tonicPc + s)
      if (rotateMask(base, pc) !== mask) continue
      if (other.id === scale.id && s === 0) continue
      const name = names[semis.indexOf(s)]
      out.push({
        scale: other,
        tonic: name,
        sameFormula: s === 0,
        modeDegree: other.modeOf?.id === scale.id ? other.modeOf.degree : null,
      })
    }
  }
  const rank = (r: Related) => (r.sameFormula ? 0 : r.modeDegree !== null ? 1 : 2)
  return out.sort((a, b) => rank(a) - rank(b) || (a.modeDegree ?? 0) - (b.modeDegree ?? 0) || SCALES.indexOf(a.scale) - SCALES.indexOf(b.scale))
}

/** 이 스케일이 다른 스케일의 선법이면 그 스케일과 으뜸음 ("D 도리안 = C 장조의 2번째 선법") */
export function parentOf(scale: ScaleDef, tonic: PitchName): { scale: ScaleDef; tonic: PitchName; degree: number } | null {
  if (!scale.modeOf) return null
  const parent = SCALE_BY_ID.get(scale.modeOf.id)
  if (!parent) return null
  const names = spellScale(scale, tonic)
  const n = names.length
  // 부모 스케일의 1도 = 이 스케일에서 (n - (degree - 1))번째 음
  const name = names[(n - (scale.modeOf.degree - 1)) % n]
  return { scale: parent, tonic: name, degree: scale.modeOf.degree }
}
