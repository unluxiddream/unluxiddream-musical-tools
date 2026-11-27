import type { ComponentType } from 'react'
import type { Voice } from '../audio/engine'
import type { Strings } from '../i18n/ko'
import type { Rng } from '../lib/random'

export type Difficulty = 1 | 2 | 3 | 4 | 5
export const DIFFICULTIES: readonly Difficulty[] = [1, 2, 3, 4, 5]
export const SET_SIZE = 10

/** 채점 결과. error는 툴 고유 단위(옥타브, 팬 값 등)의 절댓값 */
export interface Grade {
  correct: boolean
  error: number
}

export interface AnswerInputProps<Q, A, G extends Grade> {
  question: Q
  difficulty: Difficulty
  /** 제출한 답 (제출 전에는 null) */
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

/**
 * 툴이 공통 퀴즈 틀에 넘기는 정의.
 * 툴은 "문제 생성 + 채점 + 답 입력 UI(+ 오차 표시)"만 만들면 되고,
 * 진행, 점수, 연속 정답, 기록, 단축키, 결과 요약은 QuizShell이 처리한다.
 */
export interface QuizDefinition<Q, A, G extends Grade> {
  toolId: string
  makeQuestion: (difficulty: Difficulty, rng: Rng) => Q
  /** 문제 소리를 재생한다. requestAudio() 이후에 호출된다. */
  play: (question: Q) => Voice
  grade: (question: Q, answer: A, difficulty: Difficulty) => G
  AnswerInput: ComponentType<AnswerInputProps<Q, A, G>>
  Feedback: ComponentType<FeedbackProps<Q, A, G>>
  /** 결과 요약·기록에 쓰는 평균 오차 표기 */
  formatError: (meanError: number, strings: Strings) => string
}
