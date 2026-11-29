/**
 * ★ 후보 순위 규칙. 순위를 조정하려면 이 파일의 숫자만 고친다.
 *
 * 점수는 "벌점"이다. 낮을수록 위에 온다. 후보마다 아래 항목을 더한다.
 *
 * 1) 코드의 단순함 (FAMILY)
 *    3화음 0 < 파워코드 3 < 서스 4 < 7화음 6 < 6화음 8 < 애드 9 < 텐션 12, 텐션이 하나 늘 때마다 +2
 * 2) 베이스가 근음이 아님 (INVERSION)
 *    클래식은 전위가 흔하므로 +10, 재즈는 기본형을 강하게 선호하므로 +30
 * 3) 클래식 모드에서 6화음, 애드, 텐션 코드 (CLASSICAL_COLOR)
 *    +15. 그래서 C E A는 클래식에서 Am/C(0 + 10 = 10)가 C6(8 + 15 = 23)보다 위,
 *    재즈에서는 C6(8)이 Am/C(0 + 30 = 30)보다 위가 된다.
 * 4) 생략음 (OMIT)
 *    이름에 표시하는 생략(no5) +8, 텐션 코드에서 흔히 빼는 음(표시 안 함) +3
 * 5) Key와의 관계 (KEY), Key를 지정했을 때만
 *    다이아토닉 0
 *    < 세컨더리 7화음(V7/x, vii°7/x, viiø7/x), 나폴리, 증6화음 12
 *    < 흔한 차용(에올리안, 장조, 도리안, 믹솔리디안, 화성단음계) 14
 *    < 세컨더리 3화음(V/x, vii°/x) 16
 *    < 드문 차용(프리지안, 리디안, 로크리안) 20
 *    < Key와 관계없는 해석 30
 *    < 종지 6/4 40 (I 6/4를 V의 장식으로 보는 해석은 일부러 낮게)
 * 6) 증6화음의 베이스가 ♭6이 아님 +10
 * 7) 텍스트로 입력한 철자와 해석의 철자가 다른 음 하나당 +3 (SPELLING)
 *    G B D F A#은 7(#9), G B D F B♭은 7(♭10)이 위로. 철자 없는 입력(건반, MIDI)에는 해당 없음
 * 8) 같은 소리의 다른 이름 중 뒤로 보낼 것 (코드 종류 표의 bias). 7(#9)는 7(♭10)보다 +1
 *
 * 점수가 같으면 계열 순서, 근음 순서로 정해서 결과가 늘 같게 한다.
 */
import type { ChordFamily } from './chordTypes'

export type Notation = 'classical' | 'jazz'

export const FAMILY: Record<ChordFamily, number> = {
  triad: 0,
  power: 3,
  sus: 4,
  seventh: 6,
  sixth: 8,
  add: 9,
  tension: 12,
}

export const EXTRA_TENSION = 2

export const INVERSION: Record<Notation, number> = { classical: 10, jazz: 30 }

export const CLASSICAL_COLOR = 15

export const OMIT = { label: 8, silent: 3 }

export const KEY = {
  diatonic: 0,
  secondarySeventh: 12,
  special: 12,
  borrowedCommon: 14,
  secondaryTriad: 16,
  borrowedRare: 20,
  other: 30,
  cadential64: 40,
}

export const AUG6_NOT_ON_FLAT6 = 10

export const SPELLING = 3

export function isTertian(f: ChordFamily): boolean {
  return f === 'triad' || f === 'seventh'
}

export interface ScoreInput {
  family: ChordFamily
  tensions: number
  inverted: boolean
  omitLabeled: number
  omitSilent: number
  keyPenalty: number
  notation: Notation
  spellingMismatch?: number
  bias?: number
}

export function score(s: ScoreInput): number {
  let p = FAMILY[s.family] + Math.max(0, s.tensions - 1) * EXTRA_TENSION
  if (s.inverted) p += INVERSION[s.notation]
  if (s.notation === 'classical' && (s.family === 'sixth' || s.family === 'add' || s.family === 'tension')) p += CLASSICAL_COLOR
  p += s.omitLabeled * OMIT.label + s.omitSilent * OMIT.silent
  return p + s.keyPenalty + (s.spellingMismatch ?? 0) * SPELLING + (s.bias ?? 0)
}

const FAMILY_ORDER: readonly ChordFamily[] = ['triad', 'seventh', 'power', 'sus', 'sixth', 'add', 'tension']

export function familyOrder(f: ChordFamily): number {
  return FAMILY_ORDER.indexOf(f)
}
