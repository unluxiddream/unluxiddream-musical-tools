import type { Lang, Strings } from '../../../../i18n'
import { fmt } from '../../../../i18n'
import { nameText, type PitchName } from '../../../../music/pitch'
import type { ScaleDef } from '../data/scales'

/** 한국어 화면은 한국어 이름, 나머지는 영어 이름 (ja·zh 번역 전까지) */
export function scaleName(scale: ScaleDef, lang: Lang): string {
  return lang === 'ko' ? scale.name.ko : scale.name.en
}

export function fullName(tonic: PitchName, scale: ScaleDef, lang: Lang): string {
  return `${nameText(tonic)} ${scaleName(scale, lang)}`
}

/** 다른 이름: 한국어 화면은 영어 대표 이름과 한국어·영어 별칭, 그 밖은 영어 별칭 */
export function aliasList(scale: ScaleDef, lang: Lang): string[] {
  const ko = scale.aliases?.ko ?? []
  const en = scale.aliases?.en ?? []
  return lang === 'ko' ? [...ko, ...en] : [...en]
}

/** 간격 표시: 반, 온, 1½, 그 이상은 온음 단위 숫자 */
export function stepText(semis: number, t: Strings['scaleFinder']['step']): string {
  if (semis === 1) return t.half
  if (semis === 2) return t.whole
  if (semis === 3) return t.aug2
  const whole = Math.floor(semis / 2)
  return fmt(t.other, { n: semis % 2 ? `${whole}½` : String(whole) })
}
