import { useContext, useEffect, useRef, useState } from 'react'
import { Icon } from '../../../../components/ui/Icon'
import { fmt, useStrings } from '../../../../i18n'
import { isTextEntry } from '../../../../quiz/keys'
import type { AnswerInputProps, FeedbackProps, Grade } from '../../../../quiz/types'
import { choiceLabel, formatDb } from '../logic/format'
import type { LoudnessQuestion, Side } from '../logic/questions'
import type { LoudnessAnswer } from '../logic/scoring'
import { CompareContext, type CompareApi } from './useComparePlayer'
import s from '../LoudnessDiffTool.module.css'

const SIDES: readonly Side[] = ['A', 'D']

/** 단축키를 무시할 상황 */
function skipKey(e: KeyboardEvent): boolean {
  return e.altKey || e.ctrlKey || e.metaKey || isTextEntry(e.target) || !!document.querySelector('dialog[open]')
}

/**
 * A/D 비교 버튼과 재생/정지. 세트 진행 중에만 보인다.
 * EQ 대역 맞히기도 같이 쓴다 (sideHint: 버튼 아래 설명만 바꾼다)
 */
export function ComparePanel({
  api,
  sideHint,
}: {
  api: Pick<CompareApi, 'side' | 'playing' | 'choose' | 'toggle'>
  sideHint?: Record<Side, string>
}) {
  const t = useStrings().loudnessDiff
  const { choose, toggle } = api

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (skipKey(e)) return
      // 한글 자판에서도 되도록 글자 대신 키 위치로 판단
      if (e.code === 'KeyA' || e.code === 'KeyD') {
        e.preventDefault()
        if (!e.repeat) choose(e.code === 'KeyA' ? 'A' : 'D')
      } else if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) toggle()
      }
    }
    // 버튼에 포커스가 있을 때 Space를 떼면 그 버튼이 눌리므로 막는다
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !skipKey(e)) e.preventDefault()
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
  }, [choose, toggle])

  return (
    <div className={s.compare} role="group" aria-label={t.compareLabel}>
      <div className={s.sides}>
        {/* 재생/정지는 A/D가 함께 쓰는 소리를 켜고 끈다. 같은 줄 맨 왼쪽 */}
        <button type="button" className={s.transport} onClick={toggle} aria-keyshortcuts="Space">
          <Icon name={api.playing ? 'stop' : 'play'} size={22} />
          <span className={s.transportLabel}>{api.playing ? t.stop : t.play}</span>
        </button>
        {SIDES.map((k) => {
          const on = api.side === k
          return (
            <button
              key={k}
              type="button"
              className={`${s.side} ${on ? (api.playing ? s.sidePlaying : s.sideStopped) : ''}`}
              aria-pressed={on}
              aria-keyshortcuts={k}
              onClick={() => choose(k)}
            >
              <span className={s.sideKey} aria-hidden="true">
                {k}
              </span>
              <span className={s.sideText}>
                <span className={s.sideName}>{t.sides[k]}</span>
                <span className={s.sideState}>
                  {on ? (
                    <>
                      {api.playing && <span className={s.wave} aria-hidden="true" />}
                      {api.playing ? t.nowPlaying : t.nowStopped}
                    </>
                  ) : (
                    (sideHint ?? t.sideHint)[k]
                  )}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <span className="visually-hidden" aria-live="polite">
        {fmt(t.nowListening, { side: t.sides[api.side] })}, {api.playing ? t.nowPlaying : t.nowStopped}
      </span>
    </div>
  )
}

/**
 * 좌우 선택지. 마우스 클릭, 터치는 바로 제출한다.
 * 키보드는 ← → 로 고르고 Enter로 제출한다.
 */
export function ChoiceInput({ question, answer, locked, onSubmit }: AnswerInputProps<LoudnessQuestion, LoudnessAnswer, Grade>) {
  const t = useStrings().loudnessDiff
  const api = useContext(CompareContext)
  const [sel, setSel] = useState<{ id: number; i: number } | null>(null)
  const selected = sel?.id === question.id ? sel.i : null
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    if (locked) return
    const submit = (i: number) => {
      api?.lock()
      onSubmit({ pick: question.choices[i], switches: api?.switches() ?? 0 })
    }
    const onDown = (e: KeyboardEvent) => {
      if (skipKey(e)) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        const i = e.key === 'ArrowLeft' ? 0 : 1
        setSel({ id: question.id, i })
        refs.current[i]?.focus({ preventScroll: true })
      } else if (e.key === 'Enter' && !e.repeat) {
        // 선택지 버튼에 포커스가 있어도 Enter는 고른 쪽 제출로만 쓴다
        e.preventDefault()
        if (selected !== null) submit(selected)
      }
    }
    window.addEventListener('keydown', onDown)
    return () => window.removeEventListener('keydown', onDown)
  }, [api, locked, onSubmit, question, selected])

  const click = (i: number, e: React.MouseEvent) => {
    if (locked) return
    // detail 0 = 키보드로 눌린 클릭. 키보드는 Enter 제출만 쓴다
    if (e.detail === 0) return
    api?.lock()
    onSubmit({ pick: question.choices[i], switches: api?.switches() ?? 0 })
  }

  return (
    <div className={s.choiceBlock}>
      <div className={s.choices} role="group" aria-label={t.choicesLabel}>
        {question.choices.map((v, i) => {
          const isAnswer = v === question.answer
          const picked = answer?.pick === v
          const cls = locked
            ? isAnswer
              ? s.choiceCorrect
              : picked
                ? s.choiceWrong
                : s.choiceDim
            : selected === i
              ? s.choiceSel
              : ''
          return (
            <button
              key={`${question.id}-${i}`}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              className={`${s.choice} ${cls}`}
              aria-pressed={locked ? picked : selected === i}
              aria-disabled={locked || undefined}
              onFocus={() => {
                if (!locked) setSel({ id: question.id, i })
              }}
              onClick={(e) => click(i, e)}
            >
              <span className={`${s.choiceValue} tnum`}>{choiceLabel(v, t.zero)}</span>
              {locked && (isAnswer || picked) && (
                <Icon name={isAnswer ? 'check' : 'cross'} size={22} strokeWidth={3} className={s.choiceIcon} />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function LoudnessFeedback({ question, grade }: FeedbackProps<LoudnessQuestion, LoudnessAnswer, Grade>) {
  const t = useStrings().loudnessDiff
  return (
    <span className={s.feedback}>
      <span>{fmt(grade.correct ? t.resultCorrect : t.resultWrong, { gain: formatDb(question.answer) })}</span>
      <span className={s.reviewHint}>{t.reviewHint}</span>
    </span>
  )
}
