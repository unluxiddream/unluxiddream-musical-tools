import { mod12 } from '../../../../music/pitch'

/** 검은건반은 ♯ 하나로만 쓴다 */
export const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const

/** pc가 흰건반 C D E F G A B 중 몇 번째에 붙는지. 검은건반은 바로 아래 흰건반 */
const WHITE_INDEX = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]

/**
 * 고정도 계이름 (C = 도). syllables는 언어별 흰건반 7개 (문구 파일의 absolutePitch.solfege).
 * 검은건반은 아래 흰건반 + ♯ (도♯, Do♯, ド♯ …)
 */
export function solfegeName(pc: number, syllables: readonly string[]): string {
  const p = mod12(pc)
  return syllables[WHITE_INDEX[p]] + (isBlack(p) ? '♯' : '')
}

export function pcName(pc: number): string {
  return SHARP_NAMES[mod12(pc)]
}

/** "F♯" 또는 계이름을 붙여 "F♯ (파♯)". 계이름을 안 쓰면 syllables는 null */
export function pcLabel(pc: number, syllables: readonly string[] | null): string {
  return syllables ? `${pcName(pc)} (${solfegeName(pc, syllables)})` : pcName(pc)
}

export const isBlack = (pc: number) => [1, 3, 6, 8, 10].includes(mod12(pc))

/** 음이름별 컴퓨터 키보드 단축키 (C~B). 흰건반 A S D F G H J, 검은건반 W E T Y U */
export const KEY_LETTERS = ['A', 'W', 'S', 'E', 'D', 'F', 'T', 'G', 'Y', 'H', 'U', 'J'] as const
