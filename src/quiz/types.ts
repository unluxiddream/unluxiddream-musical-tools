import type { ComponentType } from 'react'
import type { Voice } from '../audio/engine'
import type { Strings } from '../i18n/ko'
import type { Rng } from '../lib/random'

export type Difficulty = 1 | 2 | 3 | 4 | 5
export const DIFFICULTIES: readonly Difficulty[] = [1, 2, 3, 4, 5]
export const SET_SIZE = 10

export interface Grade {
  correct: boolean
  error: number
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
  makeQuestion: (difficulty: Difficulty, rng: Rng) => Q
  play: (question: Q) => Voice
  grade: (question: Q, answer: A, difficulty: Difficulty) => G
  AnswerInput: ComponentType<AnswerInputProps<Q, A, G>>
  Feedback: ComponentType<FeedbackProps<Q, A, G>>
  formatError: (meanError: number, strings: Strings) => string
}
