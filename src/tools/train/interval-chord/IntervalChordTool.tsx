import { useEffect, useMemo, useRef } from 'react'
import { NavLink, useParams } from 'react-router-dom'
import { NotationFields } from '../../../components/notation/NotationFields'
import { IconMenu } from '../../../components/ui/IconMenu'
import { Notice } from '../../../components/ui/Notice'
import { fmt, useLangPath, useStrings } from '../../../i18n'
import { QuizShell } from '../../../quiz/QuizShell'
import type { QuizDefinition } from '../../../quiz/types'
import { createPolyPlayback } from '../absolute-pitch-poly/audio/playback'
import { IcContext, type IcApi } from './components/context'
import { IcAnswerInput, IcFeedback } from './components/Parts'
import { itemOf, ROOT_LO, TOP_LIMIT, visibleGroups, type Mode } from './logic/items'
import { gradeIc, makeQuestion, type IcAnswer, type IcGrade, type IcQuestion } from './logic/questions'
import s from './IntervalChordTool.module.css'

const TOOL_ID = 'interval-chord'
const BASE = '/train/interval-chord'

const MODES = [
  { sub: '', mode: 'interval' },
  { sub: 'chord', mode: 'chord' },
] as const satisfies readonly { sub: string; mode: Mode }[]

export default function IntervalChordTool() {
  const strings = useStrings()
  const t = strings.intervalChord
  const lp = useLangPath()
  const sub = (useParams()['*'] ?? '').replace(/^\/+|\/+$/g, '')
  const mode: Mode = sub === 'chord' ? 'chord' : 'interval'

  const playback = useMemo(() => createPolyPlayback(TOOL_ID), [])
  const onsets = useRef(new Map<number, number>())

  useEffect(() => () => playback.stopAll(), [playback, mode])

  const def = useMemo<QuizDefinition<IcQuestion, IcAnswer, IcGrade>>(
    () => ({
      // 난이도와 기록은 모드별로 따로 저장한다
      toolId: `${TOOL_ID}:${mode}`,
      makeQuestion: (d, rng, prev) => makeQuestion(mode, d, rng, prev),
      play: (q, ctx) => {
        if (ctx.first) {
          onsets.current.clear()
          // 근음 범위부터 맨 위 음까지 피아노 샘플을 미리 불러 둔다
          playback.warm(ROOT_LO, TOP_LIMIT)
        }
        // 반응 시간은 처음 들려준 때부터 잰다
        return playback.playChord(q, (at) => {
          if (!onsets.current.has(q.id)) onsets.current.set(q.id, at)
        })
      },
      grade: (q, a) => gradeIc(q, a),
      AnswerInput: IcAnswerInput,
      Feedback: IcFeedback,
      formatError: (n, str) => fmt(str.intervalChord.errorUnit[mode], { n: n.toFixed(1) }),
      errorLabel: (str) => str.intervalChord.errorLabel[mode],
      rankBy: 'time',
    }),
    [playback, mode],
  )

  const api: IcApi = {
    onsetOf: (id) => onsets.current.get(id) ?? null,
    playItem: (q, id) => playback.playNotes(itemOf(q.mode, id).semis.map((x) => q.root + x)),
  }

  const modeBar = (
    <div className={s.modeBar}>
      <nav aria-label={t.modes.label} className={s.modes}>
        <ul>
          {MODES.map((m) => (
            <li key={m.mode}>
              <NavLink to={lp(m.sub ? `${BASE}/${m.sub}` : BASE)} end className={s.mode}>
                {t.modes[m.mode]}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      {mode === 'chord' && (
        <div data-no-shortcuts="">
          <IconMenu
            label={t.settingsMenu}
            items={[
              {
                id: 'settings',
                icon: 'settings',
                label: strings.chordFinder.settings.title,
                content: () => (
                  <section className={s.settings} aria-label={strings.chordFinder.settings.title}>
                    <h2 className={s.settingsTitle}>{strings.chordFinder.settings.title}</h2>
                    <NotationFields show={{ style: true }} plainHalfDim />
                  </section>
                ),
              },
            ]}
          />
        </div>
      )}
    </div>
  )

  return (
    <IcContext.Provider value={api}>
      <QuizShell
        // 모드를 바꾸면 세트를 처음부터 (난이도는 모드별 저장값으로)
        key={mode}
        def={def}
        title={strings.tools[TOOL_ID].name}
        intro={t.intro[mode]}
        prompt={t.prompt[mode]}
        shortcuts={(d) =>
          [
            t.shortcutsHead,
            visibleGroups(mode, d)
              .map((g) => fmt(t.shortcutsKeys, { group: t.groups[g.id as keyof typeof t.groups], keys: g.items.map((it) => it.key).join(' ') }))
              .join(t.shortcutsSep),
            t.shortcutsTail[mode],
          ].join('\n')
        }
        modeBar={modeBar}
        // 출제 범위는 답 버튼으로 보이므로 따로 적지 않는다
        infoLine={() => null}
        notices={<Notice tone="caution">{strings.absolutePitch.notices.speakers}</Notice>}
      />
    </IcContext.Provider>
  )
}
