import { createContext } from 'react'
import type { Timbre } from '../logic/questions'

/** 답 입력 건반이 툴과 주고받는 것 (공통 퀴즈 틀은 이것을 모른다) */
export interface PitchApi {
  /** 이 문제의 음이 처음 나온 시각 (performance.now ms). 아직이면 null */
  onsetOf: (questionId: number) => number | null
  /** 정답 공개 뒤 비교용 소리 */
  playNote: (midi: number, timbre: Timbre) => void
}

export const PitchContext = createContext<PitchApi | null>(null)
