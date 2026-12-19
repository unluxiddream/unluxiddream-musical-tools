import { mod12 } from '../../../../music/pitch'

/** 검은건반은 ♯ 하나로만 쓴다 */
export const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const

/** 고정도 계이름 (C = 도) */
export const SOLFEGE = ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '라♯', '시'] as const

export function pcName(pc: number): string {
  return SHARP_NAMES[mod12(pc)]
}

/** "F♯" 또는 계이름을 붙여 "F♯ (파♯)" */
export function pcLabel(pc: number, solfege: boolean): string {
  return solfege ? `${pcName(pc)} (${SOLFEGE[mod12(pc)]})` : pcName(pc)
}

export const isBlack = (pc: number) => [1, 3, 6, 8, 10].includes(mod12(pc))

/** 음이름별 컴퓨터 키보드 단축키 (C~B). 흰건반 A S D F G H J, 검은건반 W E T Y U */
export const KEY_LETTERS = ['A', 'W', 'S', 'E', 'D', 'F', 'T', 'G', 'Y', 'H', 'U', 'J'] as const
