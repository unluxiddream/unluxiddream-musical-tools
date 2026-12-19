import { createContext } from 'react'
import type { IcQuestion } from '../logic/questions'

/** 답 입력 영역이 툴과 주고받는 것 (공통 퀴즈 틀은 이것을 모른다) */
export interface IcApi {
  /** 이 문제의 소리가 처음 나온 시각 (performance.now ms). 아직이면 null */
  onsetOf: (questionId: number) => number | null
  /** 정답 공개 뒤 비교용: 이 문제의 근음으로 해당 음정·코드를 낸다 */
  playItem: (question: IcQuestion, itemId: string) => void
}

export const IcContext = createContext<IcApi | null>(null)
