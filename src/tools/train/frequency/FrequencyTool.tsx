import { playVoice } from '../../../audio/engine'
import { sineSource } from '../../../audio/sources/sine'
import { Notice } from '../../../components/ui/Notice'
import { fmt, useStrings } from '../../../i18n'
import { QuizShell } from '../../../quiz/QuizShell'
import { ScaleInput, type ScaleTick } from '../../../quiz/components/ScaleInput'
import type { AnswerInputProps, FeedbackProps, QuizDefinition } from '../../../quiz/types'
import {
  LEVELS,
  MAJOR_TICKS,
  MINOR_TICKS,
  QUESTION_RANGE,
  formatHz,
  formatTick,
  freqToRatio,
  octavesToCents,
  gradeFrequency,
  randomLogFrequency,
  ratioToFreq,
  signed,
  toleranceCents,
  toleranceBand,
  type FrequencyGrade,
  type FrequencyQuestion,
} from './logic'

const TOOL_ID = 'frequency'
const DURATION = 2
const LEVEL_DB = -18

const TICKS: ScaleTick[] = [
  ...MAJOR_TICKS.map((f) => ({ ratio: freqToRatio(f), label: formatTick(f) })),
  ...MINOR_TICKS.map((f) => ({ ratio: freqToRatio(f) })),
]

const formatRatio = (r: number) => formatHz(ratioToFreq(r))

function FrequencyAnswer({ question, answer, grade, locked, onSubmit }: AnswerInputProps<FrequencyQuestion, number, FrequencyGrade>) {
  const t = useStrings().frequency
  const result =
    grade && answer !== null
      ? (() => {
          const [lo, hi] = toleranceBand(question.frequency, grade.tol)
          return {
            band: [freqToRatio(lo), freqToRatio(hi)] as [number, number],
            target: freqToRatio(question.frequency),
            pick: freqToRatio(answer),
            correct: grade.correct,
            targetLabel: formatHz(question.frequency),
            pickLabel: formatHz(answer),
          }
        })()
      : null

  return (
    <ScaleInput
      key={question.frequency}
      label={t.graphLabel}
      keyboardHint={t.keyboardHint}
      ticks={TICKS}
      format={formatRatio}
      step={1 / 120} // 약 1/12 옥타브
      bigStep={1 / 10} // 약 1 옥타브
      initial={freqToRatio(1000)}
      locked={locked}
      onSubmit={(r) => onSubmit(ratioToFreq(r))}
      result={result}
    />
  )
}

function FrequencyFeedback({ grade }: FeedbackProps<FrequencyQuestion, number, FrequencyGrade>) {
  const strings = useStrings()
  const t = strings.frequency
  return (
    <span>
      {strings.quiz.error} {fmt(t.errorCents, { value: signed(grade.cents, 0) })} (
      {fmt(t.errorHz, { value: signed(grade.hz, 0) })}),{' '}
      {strings.quiz.tolerance} ±{fmt(t.errorCents, { value: toleranceCents(grade.tol) })}
    </span>
  )
}

const frequencyQuiz: QuizDefinition<FrequencyQuestion, number, FrequencyGrade> = {
  toolId: TOOL_ID,
  // 출제 범위는 난이도와 무관하게 20Hz~20kHz
  makeQuestion: (_d, rng) => ({ frequency: randomLogFrequency(QUESTION_RANGE.lo, QUESTION_RANGE.hi, rng) }),
  play: (q) =>
    playVoice({ toolId: TOOL_ID, createSource: sineSource(q.frequency), duration: DURATION, gainDb: LEVEL_DB }),
  grade: (q, a, d) => gradeFrequency(q.frequency, a, LEVELS[d].tol),
  AnswerInput: FrequencyAnswer,
  Feedback: FrequencyFeedback,
  // 채점·기록은 옥타브로 저장하고, 화면에는 센트로 보여 준다 (예전 기록도 그대로 변환됨)
  formatError: (oct, strings) => fmt(strings.frequency.errorCents, { value: Math.round(octavesToCents(oct)) }),
}

export default function FrequencyTool() {
  const strings = useStrings()
  const t = strings.frequency
  return (
    <QuizShell
      def={frequencyQuiz}
      title={strings.tools.frequency.name}
      intro={t.intro}
      infoLine={(d) =>
        fmt(t.rangeLine, {
          lo: formatHz(QUESTION_RANGE.lo),
          hi: formatHz(QUESTION_RANGE.hi),
          tol: toleranceCents(LEVELS[d].tol),
        })
      }
      notices={<Notice tone="danger">{t.notices.highFreq}</Notice>}
      footnotes={<Notice>{t.notices.speakers}</Notice>}
    />
  )
}
