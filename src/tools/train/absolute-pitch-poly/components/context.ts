import { createContext } from 'react'
import type { PolyQuestion } from '../logic/questions'

/** 답 입력 영역이 툴과 주고받는 것 (공통 퀴즈 틀은 이것을 모른다) */
export interface PolyApi {
  /** 이 문제의 소리가 처음 나온 시각 (performance.now ms). 아직이면 null */
  onsetOf: (questionId: number) => number | null
  /** 정답 공개 뒤 비교용 소리 */
  playNote: (midi: number) => void
  /** 정답 공개 뒤 아르페지오로 듣기 */
  playArpeggio: (q: PolyQuestion) => void
}

export const PolyContext = createContext<PolyApi | null>(null)
