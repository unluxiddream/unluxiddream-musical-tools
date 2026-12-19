import { useEffect, useMemo, useRef } from 'react'
import { Notice } from '../../../components/ui/Notice'
import { fmt, useStrings } from '../../../i18n'
import { useNotation } from '../../../lib/notation'
import { displayOctave, type OctaveNaming } from '../../../music/pitch'
import { QuizShell } from '../../../quiz/QuizShell'
import type { Grade, QuizDefinition } from '../../../quiz/types'
import { createPlayback } from './audio/playback'
import { PitchContext, type PitchApi } from './components/context'
import { PitchAnswerInput, PitchFeedback } from './components/Parts'
import { pcName } from './logic/names'
import { gradePitch, LEVELS, makeQuestion, type PitchAnswer, type PitchQuestion } from './logic/questions'

const TOOL_ID = 'absolute-pitch'

/** 범위 표시용. 옥타브 표기는 사이트 공통 설정을 따른다 */
function noteText(midi: number, naming: OctaveNaming): string {
  return `${pcName(midi)}${displayOctave(Math.floor(midi / 12) - 1, naming)}`
}

export default function AbsolutePitchTool() {
  const strings = useStrings()
  const t = strings.absolutePitch
  const { naming } = useNotation()
  const playback = useMemo(() => createPlayback(TOOL_ID), [])
  const onsets = useRef(new Map<number, number>())

  useEffect(() => () => playback.stopAll(), [playback])

  const def = useMemo<QuizDefinition<PitchQuestion, PitchAnswer, Grade>>(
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
        return playback.playQuestion(q, (at) => {
          if (!onsets.current.has(q.id)) onsets.current.set(q.id, at)
        })
      },
      grade: (q, a) => gradePitch(q, a),
      AnswerInput: PitchAnswerInput,
      Feedback: PitchFeedback,
      formatError: (n, s) => fmt(s.absolutePitch.semitones, { n: n.toFixed(1) }),
    }),
    [playback],
  )

  const api: PitchApi = {
    onsetOf: (id) => onsets.current.get(id) ?? null,
    playNote: (m, timbre) => playback.playNote(m, timbre),
  }

  return (
    <PitchContext.Provider value={api}>
      <QuizShell
        def={def}
        title={strings.tools['absolute-pitch'].name}
        intro={t.intro}
        prompt={t.prompt}
        shortcuts={t.shortcuts}
        infoLine={(d) => {
          const lv = LEVELS[d]
          const line = fmt(t.rangeLine, {
            lo: noteText(lv.lo, naming),
            hi: noteText(lv.hi, naming),
            timbres: lv.timbres.map((x) => t.timbres[x]).join('·'),
          })
          return [line, lv.whiteOnly && t.whiteOnly, lv.solfege && t.solfegeOn].filter(Boolean).join(', ')
        }}
        notices={<Notice tone="caution">{t.notices.speakers}</Notice>}
      />
    </PitchContext.Provider>
  )
}
