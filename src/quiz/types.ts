import type { ComponentType } from 'react'
import type { Voice } from '../audio/engine'
import type { Strings } from '../i18n/ko'
import type { Rng } from '../lib/random'
import type { RankBy } from './records'

export type Difficulty = 1 | 2 | 3 | 4 | 5
export const DIFFICULTIES: readonly Difficulty[] = [1, 2, 3, 4, 5]
export const SET_SIZE = 10

export interface Grade {
  correct: boolean
  error: number
  /** 반응 시간 (ms). 재는 툴만 넣는다. 있으면 결과와 기록에 평균 반응 시간이 나온다 */
  time?: number
  /** 부분 점수 (0~1). 없으면 맞으면 1, 틀리면 0 */
  credit?: number
}

/** 이 문제의 점수 (0~1) */
export function creditOf(g: Grade): number {
  return g.credit ?? (g.correct ? 1 : 0)
}

/** 틀렸지만 점수를 일부 받은 문제 */
export function isPartial(g: Grade): boolean {
  return !g.correct && creditOf(g) > 0
}

export interface PlayContext {
  /** 다시 듣기면 true, 새 문제면 false */
  replay: boolean
  /** 세트의 첫 문제 */
  first: boolean
}

export interface AnswerInputProps<Q, A, G extends Grade> {
  question: Q
  difficulty: Difficulty
  answer: A | null
  grade: G | null
  locked: boolean
  onSubmit: (answer: A) => void
}

export interface FeedbackProps<Q, A, G extends Grade> {
  question: Q
  answer: A
  grade: G
  difficulty: Difficulty
}

export interface QuizDefinition<Q, A, G extends Grade> {
  toolId: string
  /** prev: 같은 세트의 바로 앞 문제 (첫 문제면 없음) */
  makeQuestion: (difficulty: Difficulty, rng: Rng, prev?: Q) => Q
  /**
   * 문제 소리를 한 번 재생한다. 없으면 툴이 재생을 직접 다룬다 (onQuestion, onStop).
   * 이때 공통 틀은 Space(다시 듣기)를 처리하지 않는다.
   */
  play?: (question: Q, ctx: PlayContext) => Voice
  /** play가 없을 때: 새 문제가 나왔다. first는 세트의 첫 문제 (시작 버튼 클릭 안에서 불린다) */
  onQuestion?: (question: Q, first: boolean) => void
  /** play가 없을 때: 세트가 끝나거나 중단되었다 */
  onStop?: () => void
  grade: (question: Q, answer: A, difficulty: Difficulty) => G
  AnswerInput: ComponentType<AnswerInputProps<Q, A, G>>
  Feedback: ComponentType<FeedbackProps<Q, A, G>>
  formatError: (meanError: number, strings: Strings) => string
  /** 결과와 기록에서 "평균 오차" 대신 쓸 이름 */
  errorLabel?: (strings: Strings) => string
  /** 이 개수 이상 맞히면 통과. 있으면 결과와 기록에 통과 여부를 보여 준다 */
  passMark?: number
  /** 부분 점수를 주는 툴. 점수를 소수 한 자리로 보여 주고, 기록도 점수로 비교한다 */
  partialCredit?: boolean
  /** 최고 기록 비교 순서. time이면 점수 → 반응 시간 → 오차 (기본: 점수 → 오차 → 반응 시간) */
  rankBy?: RankBy
}
