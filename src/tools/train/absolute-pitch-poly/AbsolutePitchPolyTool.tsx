import { useEffect, useMemo, useRef } from 'react'
import { Notice } from '../../../components/ui/Notice'
import { fmt, useStrings } from '../../../i18n'
import { useNotation } from '../../../lib/notation'
import { displayOctave, type OctaveNaming } from '../../../music/pitch'
import { QuizShell } from '../../../quiz/QuizShell'
import type { QuizDefinition } from '../../../quiz/types'
import { pcName } from '../absolute-pitch/logic/names'
import { createPolyPlayback } from './audio/playback'
import { PolyContext, type PolyApi } from './components/context'
import { PolyAnswerInput, PolyFeedback } from './components/Parts'
import { gradePoly, LEVELS, makeQuestion, type PolyAnswer, type PolyGrade, type PolyQuestion } from './logic/questions'

const TOOL_ID = 'absolute-pitch-poly'

/** 범위 표시용. 옥타브 표기는 사이트 공통 설정을 따른다 */
function noteText(midi: number, naming: OctaveNaming): string {
  return `${pcName(midi)}${displayOctave(Math.floor(midi / 12) - 1, naming)}`
}

export default function AbsolutePitchPolyTool() {
  const strings = useStrings()
  const t = strings.absolutePitchPoly
  const { naming } = useNotation()
  const playback = useMemo(() => createPolyPlayback(TOOL_ID), [])
  const onsets = useRef(new Map<number, number>())

  useEffect(() => () => playback.stopAll(), [playback])

  const def = useMemo<QuizDefinition<PolyQuestion, PolyAnswer, PolyGrade>>(
    () => ({
      toolId: TOOL_ID,
      makeQuestion,
      play: (q, ctx) => {
        if (ctx.first) {
          onsets.current.clear()
          // 이번 세트 난이도 범위의 피아노 샘플을 미리 불러 둔다
          playback.warm(LEVELS[q.difficulty].lo, LEVELS[q.difficulty].hi)
        }
        // 반응 시간은 처음 들려준 때부터 잰다
        return playback.playChord(q, (at) => {
          if (!onsets.current.has(q.id)) onsets.current.set(q.id, at)
        })
      },
      grade: (q, a) => gradePoly(q, a),
      AnswerInput: PolyAnswerInput,
      Feedback: PolyFeedback,
      formatError: (n, s) => fmt(s.absolutePitchPoly.errorCount, { n: n.toFixed(1) }),
      errorLabel: (s) => s.absolutePitchPoly.errorLabel,
      partialCredit: true,
    }),
    [playback],
  )

  const api: PolyApi = {
    onsetOf: (id) => onsets.current.get(id) ?? null,
    playNote: (m) => playback.playNote(m),
    playArpeggio: (q) => playback.playArpeggio(q),
  }

  return (
    <PolyContext.Provider value={api}>
      <QuizShell
        def={def}
        title={strings.tools['absolute-pitch-poly'].name}
        intro={t.intro}
        prompt={t.prompt}
        shortcuts={t.shortcuts}
        infoLine={(d) => {
          const lv = LEVELS[d]
          const line = fmt(t.rangeLine, { lo: noteText(lv.lo, naming), hi: noteText(lv.hi, naming) })
          return [line, lv.whiteOnly && strings.absolutePitch.whiteOnly, lv.solfege && strings.absolutePitch.solfegeOn].filter(Boolean).join(', ')
        }}
        notices={<Notice tone="caution">{strings.absolutePitch.notices.speakers}</Notice>}
      />
    </PolyContext.Provider>
  )
}
