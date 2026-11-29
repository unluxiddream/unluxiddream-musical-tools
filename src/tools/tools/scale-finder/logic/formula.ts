import { mod12 } from '../../../../music/pitch'
import type { ScaleDef } from '../data/scales'

/** 장음계 도수별 반음 수 (1~7) */
const MAJOR_SEMIS = [0, 2, 4, 5, 7, 9, 11]

export interface Degree {
  /** 글자 간격 (0 = 1도, 6 = 7도) */
  step: number
  /** 장음계 도수에 대한 임시표 (-2 ~ +2) */
  acc: number
  /** 으뜸음에서의 반음 수 (0~11) */
  semi: number
  /** 원래 표기 ('b3') */
  text: string
}

/** 'b3', '#4', 'bb7', '5' → 도수. 잘못된 표기면 null */
export function parseDegree(text: string): Degree | null {
  const m = /^(bb|b|##|#)?([1-7])$/.exec(text)
  if (!m) return null
  const acc = m[1] ? (m[1][0] === 'b' ? -m[1].length : m[1].length) : 0
  const step = Number(m[2]) - 1
  return { step, acc, semi: mod12(MAJOR_SEMIS[step] + acc), text }
}

const cache = new Map<string, Degree[]>()

export function degreesOf(scale: ScaleDef): Degree[] {
  let d = cache.get(scale.id)
  if (!d) {
    d = scale.formula.map((t) => {
      const v = parseDegree(t)
      if (!v) throw new Error(`잘못된 도수: ${scale.id} ${t}`)
      return v
    })
    cache.set(scale.id, d)
  }
  return d
}

export function semisOf(scale: ScaleDef): number[] {
  return degreesOf(scale).map((d) => d.semi)
}

/** 12비트 음 구성 (으뜸음 = 0) */
export function maskOf(semis: readonly number[]): number {
  let m = 0
  for (const s of semis) m |= 1 << mod12(s)
  return m
}

/** 으뜸음을 옮긴 음 구성 */
export function rotateMask(mask: number, tonicPc: number): number {
  const t = mod12(tonicPc)
  return ((mask << t) | (mask >>> (12 - t))) & 0xfff
}

export function pcsOfMask(mask: number): number[] {
  const out: number[] = []
  for (let i = 0; i < 12; i++) if (mask & (1 << i)) out.push(i)
  return out
}

/** 화면 표시용 도수: b3 → ♭3, #4 → ♯4, bb7 → 𝄫7 */
export function degreeText(d: Degree): string {
  const acc = d.acc === -2 ? '𝄫' : d.acc === 2 ? '𝄪' : d.acc < 0 ? '♭' : d.acc > 0 ? '♯' : ''
  return `${acc}${d.step + 1}`
}

/** 이웃한 음 사이 반음 수 (마지막은 옥타브 위 으뜸음까지) */
export function stepsOf(scale: ScaleDef): number[] {
  const s = semisOf(scale)
  return s.map((v, i) => (i + 1 < s.length ? s[i + 1] : 12) - v)
}
