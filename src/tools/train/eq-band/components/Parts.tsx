import { useContext } from 'react'
import { fmt, useStrings, type Strings } from '../../../../i18n'
import type { AnswerInputProps, FeedbackProps } from '../../../../quiz/types'
import { formatHz, octavesToCents, signed } from '../../frequency/logic'
import { LEVELS, toleranceCents, type EqAnswer, type EqGrade, type EqQuestion } from '../logic/questions'
import { EqGraph, type EqResult } from './EqGraph'
import { EqContext } from './useEqPlayer'

type T = Strings['eqBand']

const kind = (t: T, boost: boolean) => (boost ? t.boost : t.cut)

/** "2.40 kHz +9 dB 부스트" */
function answerText(t: T, q: EqQuestion): string {
  return `${formatHz(q.freq)} ${q.gainDb > 0 ? '+' : '−'}${Math.abs(q.gainDb)} dB ${kind(t, q.gainDb > 0)}`
}

/** "3.10 kHz 부스트" */
function pickText(t: T, a: EqAnswer): string {
  return `${formatHz(a.freq)} ${kind(t, a.boost)}`
}

/** 답 입력: 그래프를 누르면 바로 제출. 정답 공개 뒤에도 A/D로 계속 비교할 수 있다 */
export function EqAnswerInput({ question, difficulty, answer, grade, locked, onSubmit }: AnswerInputProps<EqQuestion, EqAnswer, EqGrade>) {
  const t = useStrings().eqBand
  const api = useContext(EqContext)
  const lv = LEVELS[difficulty]

  const result: EqResult | null =
    locked && answer && grade
      ? {
          answer: { freq: question.freq, gainDb: question.gainDb, q: question.q },
          band: [question.freq * 2 ** -grade.tol, question.freq * 2 ** grade.tol],
          pick: { freq: answer.freq, boost: answer.boost },
          pickBell: {
            freq: answer.freq,
            gainDb: (answer.boost ? 1 : -1) * Math.abs(question.gainDb),
            q: answer.boost ? lv.q : lv.cutQ,
          },
          mark: grade.correct ? 'ok' : (grade.credit ?? 0) > 0 ? 'partial' : 'no',
          answerLabel: answerText(t, question),
          pickLabel: pickText(t, answer),
        }
      : null

  return (
    <EqGraph
      key={question.id}
      boostOnly={!lv.cuts}
      previewQ={{ boost: lv.q, cut: lv.cutQ }}
      locked={locked}
      result={result}
      onSubmit={(p) => {
        const at = api?.loadedAt() ?? 0
        onSubmit({ freq: p.freq, boost: p.boost, time: at > 0 ? Math.max(0, performance.now() - at) : 0 })
      }}
    />
  )
}

export function EqFeedback({ question, answer, grade }: FeedbackProps<EqQuestion, EqAnswer, EqGrade>) {
  const t = useStrings().eqBand
  const err = fmt(t.errorCents, { n: signed(octavesToCents(grade.octaves), 0) })
  const tol = toleranceCents(grade.tol)
  return (
    <span>
      {grade.correct
        ? fmt(t.resultCorrect, { answer: answerText(t, question), error: err })
        : fmt(t.resultWrong, { answer: answerText(t, question), pick: pickText(t, answer), error: err, tol })}
      {!grade.signOk && `. ${t.signWrong}`}
    </span>
  )
}
