import type { Grade } from '../../../../quiz/types'
import type { LoudnessQuestion } from './questions'

/** 10문제 중 이 개수 이상 맞히면 통과. 둘 중 하나를 찍으면 평균 5문제 */
export const PASS_MARK = 8

export interface LoudnessAnswer {
  /** 고른 선택지 (dB) */
  pick: number
  /** 제출할 때까지 A/D를 바꾼 횟수 */
  switches: number
}

/**
 * 채점. 공통 퀴즈 틀의 error 자리에 A/D 전환 횟수를 넣는다.
 * 그래서 세트 평균 오차 = 문제당 평균 전환 횟수가 되고,
 * 맞힌 개수가 같으면 전환 횟수가 적은 기록이 최고 기록이 된다.
 */
export function gradeLoudness(q: LoudnessQuestion, a: LoudnessAnswer): Grade {
  return { correct: a.pick === q.answer, error: a.switches }
}

export function isPassed(correct: number, passMark = PASS_MARK): boolean {
  return correct >= passMark
}
