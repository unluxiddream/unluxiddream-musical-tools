import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Icon } from '../../components/ui/Icon'
import { useStrings } from '../../i18n'
import s from './ScaleInput.module.css'

export interface ScaleTick {
  ratio: number
  label?: string
}

export interface ScaleResult {
  band: [number, number]
  target: number
  pick: number
  correct: boolean
  targetLabel: string
  pickLabel: string
}

interface Props {
  label: string
  keyboardHint: string
  ticks: readonly ScaleTick[]
  format: (ratio: number) => string
  snap?: (ratio: number) => number
  step: number
  bigStep: number
  initial?: number
  locked: boolean
  onSubmit: (ratio: number) => void
  result?: ScaleResult | null
  centerLine?: boolean
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const pct = (r: number) => `${(r * 100).toFixed(3)}%`

export function ScaleInput({
  label,
  keyboardHint,
  ticks,
  format,
  snap = (r) => r,
  step,
  bigStep,
  initial = 0.5,
  locked,
  onSubmit,
  result,
  centerLine,
}: Props) {
  const strings = useStrings()
  const trackRef = useRef<HTMLDivElement>(null)
  const hintId = useId()
  const [hover, setHover] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const [kb, setKb] = useState<number | null>(null)

  const ratioAt = (clientX: number) => {
    const el = trackRef.current
    if (!el) return 0.5
    const rect = el.getBoundingClientRect()
    return snap(clamp01((clientX - rect.left) / rect.width))
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (locked || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    setHover(ratioAt(e.clientX))
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (locked) return
    if (dragging || e.pointerType === 'mouse') setHover(ratioAt(e.clientX))
  }

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    setDragging(false)
    const r = ratioAt(e.clientX)
    if (e.pointerType !== 'mouse') setHover(null)
    if (!locked) onSubmit(r)
  }

  const onPointerCancel = () => {
    setDragging(false)
    setHover(null)
  }

  const onPointerLeave = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && !dragging) setHover(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (locked) return
    const cur = kb ?? hover ?? initial
    let next: number | null = null
    const d = e.shiftKey ? bigStep : step
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = cur + d
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = cur - d
    else if (e.key === 'PageUp') next = cur + bigStep
    else if (e.key === 'PageDown') next = cur - bigStep
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = 1
    else if (e.key === 'Enter' && kb !== null) {
      e.preventDefault()
      e.stopPropagation()
      onSubmit(kb)
      return
    }
    if (next !== null) {
      e.preventDefault()
      setKb(snap(clamp01(next)))
      setHover(null)
    }
  }

  const cursor = locked ? null : (hover ?? kb)
  const valueNow = cursor ?? result?.pick ?? initial

  return (
    <div className={s.root}>
      <div
        className={`${s.scale} ${locked ? s.locked : ''}`}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-describedby={hintId}
        aria-valuemin={0}
        aria-valuemax={1000}
        aria-valuenow={Math.round(valueNow * 1000)}
        aria-valuetext={format(valueNow)}
        aria-disabled={locked || undefined}
        data-owns-enter={!locked && kb !== null ? 'true' : undefined}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerLeave}
        onBlur={() => setKb(null)}
      >
        <div className={s.above}>
          {cursor !== null && (
            <span className={`${s.bubble} tnum`} style={{ left: pct(cursor), translate: `${-cursor * 100}% 0` }}>
              {format(cursor)}
            </span>
          )}
          {result && (
            <span
              className={`${s.tag} ${result.correct ? s.tagOk : s.tagNo} tnum`}
              style={{ left: pct(result.pick), translate: `${-result.pick * 100}% 0` }}
            >
              <Icon name={result.correct ? 'check' : 'cross'} size={13} strokeWidth={3} />
              {strings.quiz.yourAnswer} {result.pickLabel}
            </span>
          )}
        </div>

        <div ref={trackRef} className={s.track}>
          {ticks.map((t) => (
            <span key={t.ratio} className={t.label ? s.tickMajor : s.tickMinor} style={{ left: pct(t.ratio) }} />
          ))}
          {centerLine && <span className={s.center} />}

          {result && (
            <>
              <span
                className={s.band}
                style={{ left: pct(result.band[0]), width: pct(result.band[1] - result.band[0]) }}
              />
              <span className={s.target} style={{ left: pct(result.target) }} />
              <span className={`${s.pick} ${result.correct ? s.pickOk : s.pickNo}`} style={{ left: pct(result.pick) }} />
            </>
          )}

          {cursor !== null && <span className={s.cursor} style={{ left: pct(cursor) }} />}
        </div>

        <div className={s.labels} aria-hidden="true">
          {ticks
            .filter((t) => t.label)
            .map((t) => (
              <span key={t.ratio} className="tnum" style={{ left: pct(t.ratio), translate: `${-t.ratio * 100}% 0` }}>
                {t.label}
              </span>
            ))}
        </div>

        <div className={s.below}>
          {result && (
            <span
              className={`${s.targetTag} tnum`}
              style={{ left: pct(result.target), translate: `${-result.target * 100}% 0` }}
            >
              {strings.quiz.answer} {result.targetLabel}
            </span>
          )}
        </div>
      </div>
      <p id={hintId} className={s.hint}>
        {keyboardHint}
      </p>
    </div>
  )
}
