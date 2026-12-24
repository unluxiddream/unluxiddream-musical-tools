import { useMemo } from 'react'
import { Notice } from '../../../components/ui/Notice'
import { fmt, useStrings } from '../../../i18n'
import { QuizShell } from '../../../quiz/QuizShell'
import type { QuizDefinition } from '../../../quiz/types'
import { octavesToCents } from '../frequency/logic'
import { ComparePanel } from '../loudness-diff/components/Parts'
import { EqAnswerInput, EqFeedback } from './components/Parts'
import { EqContext, useEqPlayer } from './components/useEqPlayer'
import { gradeEq, LEVELS, makeQuestion, toleranceCents, type EqAnswer, type EqGrade, type EqQuestion } from './logic/questions'

const TOOL_ID = 'eq-band'

export default function EqBandTool() {
  const strings = useStrings()
  const t = strings.eqBand
  const api = useEqPlayer(TOOL_ID)
  const { load, stop } = api

  const def = useMemo<QuizDefinition<EqQuestion, EqAnswer, EqGrade>>(
    () => ({
      toolId: TOOL_ID,
      makeQuestion: (d, rng) => makeQuestion(d, rng),
      // 소리는 문제마다 새로 재생하지 않고 계속 이어진다. 첫 문제에서만 자동 재생
      onQuestion: (q, first) => load(q, first),
      onStop: stop,
      grade: (q, a) => gradeEq(q, a),
      AnswerInput: EqAnswerInput,
      Feedback: EqFeedback,
      formatError: (oct, s) => fmt(s.eqBand.errorCents, { n: Math.round(octavesToCents(oct)) }),
      partialCredit: true,
    }),
    [load, stop],
  )

  return (
    <EqContext.Provider value={api}>
      <QuizShell
        def={def}
        title={strings.tools[TOOL_ID].name}
        intro={t.intro}
        infoLine={(d) => {
          const lv = LEVELS[d]
          const gain = lv.gainMin === lv.gainMax ? `${lv.gainMin}` : `${lv.gainMin}~${lv.gainMax}`
          return fmt(lv.cuts ? t.infoMixed : t.infoBoost, {
            gain,
            q: lv.q.toFixed(1),
            cutQ: lv.cutQ.toFixed(1),
            tol: toleranceCents(lv.tol),
          })
        }}
        player={() => <ComparePanel api={api} sideHint={t.sideHint} />}
        shortcuts={(d) => (LEVELS[d].cuts ? t.shortcutsMixed : t.shortcutsBoost)}
        notices={<Notice tone="caution">{t.speakers}</Notice>}
      />
    </EqContext.Provider>
  )
}
