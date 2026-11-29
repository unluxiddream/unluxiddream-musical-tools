import { useEffect, useMemo, useRef, useState } from 'react'
import { playVoice, type Voice } from '../../../audio/engine'
import { requestAudio } from '../../../audio/safetyGate'
import { MONO_SOURCES, getMonoSource, type MonoSourceId } from '../../../audio/sources'
import { Button } from '../../../components/ui/Button'
import { Notice } from '../../../components/ui/Notice'
import { SegmentedControl } from '../../../components/ui/SegmentedControl'
import { fmt, useStrings } from '../../../i18n'
import { getSettings, updateSettings, useSettings } from '../../../lib/settings'
import { QuizShell } from '../../../quiz/QuizShell'
import { ScaleInput, type ScaleTick } from '../../../quiz/components/ScaleInput'
import type { AnswerInputProps, FeedbackProps, QuizDefinition } from '../../../quiz/types'
import {
  PAN_TOLERANCE,
  formatPan,
  formatTolerance,
  gradePan,
  panBand,
  panToAudio,
  panToRatio,
  randomLevelJitter,
  randomPan,
  ratioToPan,
  snapPanRatio,
  type PanGrade,
} from './logic'
import s from './PanningTool.module.css'

const TOOL_ID = 'panning'
const DURATION = 2
const BASE_DB = 0

interface PanQuestion {
  pan: number
  levelDb: number
  id: number
}

let questionSeq = 0

const TICKS: ScaleTick[] = Array.from({ length: 21 }, (_, i) => {
  const p = -100 + i * 10
  const major = p % 50 === 0
  return { ratio: panToRatio(p), label: major ? formatPan(p) : undefined }
})

const formatRatio = (r: number) => formatPan(ratioToPan(r))

function PanAnswer({ question, answer, grade, locked, onSubmit }: AnswerInputProps<PanQuestion, number, PanGrade>) {
  const t = useStrings().panning
  const result =
    grade && answer !== null
      ? (() => {
          const [l, r] = panBand(question.pan, grade.tol)
          return {
            band: [panToRatio(l), panToRatio(r)] as [number, number],
            target: panToRatio(question.pan),
            pick: panToRatio(answer),
            correct: grade.correct,
            targetLabel: formatPan(question.pan),
            pickLabel: formatPan(answer),
          }
        })()
      : null

  return (
    <ScaleInput
      key={question.id}
      label={t.barLabel}
      keyboardHint={t.keyboardHint}
      ticks={TICKS}
      format={formatRatio}
      snap={snapPanRatio}
      step={1 / 200}
      bigStep={10 / 200}
      initial={0.5}
      locked={locked}
      onSubmit={(r) => onSubmit(ratioToPan(r))}
      result={result}
      centerLine
    />
  )
}

function PanFeedback({ grade }: FeedbackProps<PanQuestion, number, PanGrade>) {
  const strings = useStrings()
  const t = strings.panning
  const e = grade.signedError
  const dir =
    e === 0
      ? t.errNone
      : fmt(e > 0 ? t.errRight : t.errLeft, { value: Math.abs(e) })
  return (
    <span>
      {strings.quiz.error} {dir}, {strings.quiz.tolerance} ±{formatTolerance(grade.tol)}
    </span>
  )
}

function makePanningQuiz(sourceId: MonoSourceId): QuizDefinition<PanQuestion, number, PanGrade> {
  const source = getMonoSource(sourceId)
  return {
    toolId: TOOL_ID,
    makeQuestion: (_d, rng) => ({ pan: randomPan(rng), levelDb: randomLevelJitter(rng), id: ++questionSeq }),
    play: (q) =>
      playVoice({
        toolId: TOOL_ID,
        createSource: source.create(),
        duration: DURATION,
        gainDb: BASE_DB + source.trimDb + q.levelDb,
        pan: panToAudio(q.pan),
      }),
    grade: (q, a, d) => gradePan(q.pan, a, d, getSettings().panEdgeBonus),
    AnswerInput: PanAnswer,
    Feedback: PanFeedback,
    formatError: (e) => e.toFixed(1),
  }
}

function HeadphoneCheck({ sourceId }: { sourceId: MonoSourceId }) {
  const t = useStrings().panning
  const voiceRef = useRef<Voice | null>(null)

  useEffect(() => () => voiceRef.current?.stop(), [])

  const play = async (side: -1 | 1) => {
    if (!(await requestAudio())) return
    voiceRef.current?.stop()
    const src = getMonoSource(sourceId)
    voiceRef.current = playVoice({
      toolId: TOOL_ID,
      createSource: src.create(),
      duration: 1.2,
      gainDb: BASE_DB + src.trimDb,
      pan: side,
    })
  }
  return (
    <div className={s.box}>
      <div className={s.boxHead}>
        <h2 className={s.boxTitle}>{t.headphoneTitle}</h2>
        <p className={s.boxDesc}>{t.headphoneDesc}</p>
      </div>
      <div className={s.lr}>
        <Button icon="headphones" onClick={() => void play(-1)}>
          {t.leftOnly}
        </Button>
        <Button icon="headphones" onClick={() => void play(1)}>
          {t.rightOnly}
        </Button>
      </div>
    </div>
  )
}

export default function PanningTool() {
  const strings = useStrings()
  const t = strings.panning
  const settings = useSettings()
  const [sourceId, setSourceId] = useState<MonoSourceId>('pink')
  const def = useMemo(() => makePanningQuiz(sourceId), [sourceId])
  const sourceOptions = MONO_SOURCES.map((src) => ({ value: src.id, label: t.sources[src.id] }))

  return (
    <QuizShell
      def={def}
      title={strings.tools.panning.name}
      intro={t.intro}
      infoLine={(d) => (
        <>
          {fmt(t.toleranceLine, { tol: PAN_TOLERANCE[d] })}
          {', '}
          {settings.panEdgeBonus ? t.edgeBonusOn : t.edgeBonusOff}
        </>
      )}
      notices={<Notice tone="caution">{t.notices.deviceFx}</Notice>}
      footnotes={
        <>
          <Notice>{t.notices.panLaw}</Notice>
          <Notice>{t.notices.loudness}</Notice>
        </>
      }
      setup={
        <>
          <HeadphoneCheck sourceId={sourceId} />
          <div className={s.options}>
            <div className={s.option}>
              <span className={s.optionLabel} aria-hidden="true">
                {t.source}
              </span>
              <SegmentedControl label={t.source} options={sourceOptions} value={sourceId} onChange={setSourceId} />
            </div>
            <label className={s.check}>
              <input
                type="checkbox"
                checked={settings.panEdgeBonus}
                onChange={(e) => updateSettings({ panEdgeBonus: e.target.checked })}
              />
              <span>{t.edgeBonusToggle}</span>
            </label>
          </div>
        </>
      }
    />
  )
}
