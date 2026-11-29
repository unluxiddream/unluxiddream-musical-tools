import { useMemo } from 'react'
import { Notice } from '../../../components/ui/Notice'
import { fmt, useStrings } from '../../../i18n'
import { QuizShell } from '../../../quiz/QuizShell'
import type { Grade, QuizDefinition } from '../../../quiz/types'
import { ChoiceInput, ComparePanel, LoudnessFeedback } from './components/Parts'
import { CompareContext, useComparePlayer } from './components/useComparePlayer'
import { formatSwitches } from './logic/format'
import { GAP_DB, makeQuestion, TRAP_LEVELS, type LoudnessQuestion } from './logic/questions'
import { gradeLoudness, PASS_MARK, type LoudnessAnswer } from './logic/scoring'

const TOOL_ID = 'loudness-diff'

export default function LoudnessDiffTool() {
  const strings = useStrings()
  const t = strings.loudnessDiff
  const api = useComparePlayer(TOOL_ID)
  const { load, stop } = api

  const def = useMemo<QuizDefinition<LoudnessQuestion, LoudnessAnswer, Grade>>(
    () => ({
      toolId: TOOL_ID,
      makeQuestion,
      // 소리는 문제마다 새로 재생하지 않고 계속 이어진다. 첫 문제에서만 자동 재생
      onQuestion: (q, first) => load(q, first),
      onStop: stop,
      grade: (q, a) => gradeLoudness(q, a),
      AnswerInput: ChoiceInput,
      Feedback: LoudnessFeedback,
      formatError: (n, s) => fmt(s.loudnessDiff.switchesValue, { n: formatSwitches(n) }),
      errorLabel: (s) => s.loudnessDiff.switchesLabel,
      passMark: PASS_MARK,
    }),
    [load, stop],
  )

  return (
    <CompareContext.Provider value={api}>
      <QuizShell
        def={def}
        title={strings.tools['loudness-diff'].name}
        intro={t.intro}
        infoLine={(d) => (
          <>
            {fmt(t.gapLine, { gap: GAP_DB[d] })}
            {TRAP_LEVELS.includes(d) && `, ${t.trapLine}`}
          </>
        )}
        player={() => <ComparePanel api={api} />}
        shortcuts={t.shortcuts}
        summaryNotes={
          <>
            <Notice>{t.passNote}</Notice>
            <Notice tone="caution">{t.fatigue}</Notice>
          </>
        }
      />
    </CompareContext.Provider>
  )
}
