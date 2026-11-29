import { fmt, useStrings } from '../../../../i18n'
import type { AccentLevel } from '../logic/meter'
import type { Position } from '../useMetronome'
import s from '../MetronomeTool.module.css'

const SHAPE: Record<AccentLevel, { r: number; fill: boolean; dash?: string }> = {
  strong: { r: 13, fill: true },
  medium: { r: 9.5, fill: true },
  weak: { r: 7.5, fill: false },
  mute: { r: 5.5, fill: false, dash: '2.5 2.5' },
}

interface Props {
  accents: readonly AccentLevel[]
  pos: Position
  onCycle?: (beat: number) => void
  counterText?: string
}

export function BeatRow({ accents, pos, onCycle, counterText }: Props) {
  const t = useStrings().metronome
  const counter =
    pos.countLeft !== null
      ? fmt(t.beats.countIn, { n: pos.countLeft })
      : pos.beat === null
        ? t.beats.stopped
        : (counterText ?? fmt(t.beats.bar, { n: pos.bar }))

  return (
    <div className={s.beats}>
      <p className={`${s.counter} ${pos.countLeft !== null ? s.counterCount : ''}`}>{counter}</p>
      <ol className={s.beatList} aria-label={onCycle ? `${t.beats.label}. ${t.accent.help}` : t.beats.label}>
        {accents.map((level, i) => {
          const shape = SHAPE[level]
          const current = pos.beat === i
          const cls = `${s.beat} ${current ? s.beatOn : ''} ${current && pos.countLeft !== null ? s.beatCount : ''}`
          const label = fmt(t.accent.beat, { n: i + 1, level: t.accent.levels[level] })
          const face = (
            <>
              <span className={s.beatNum} aria-hidden="true">
                {i + 1}
              </span>
              <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true" focusable="false">
                <circle
                  cx="15"
                  cy="15"
                  r={shape.r}
                  fill={shape.fill ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth={shape.fill ? 0 : 2}
                  strokeDasharray={shape.dash}
                />
              </svg>
            </>
          )
          return (
            <li key={i}>
              {onCycle ? (
                <button type="button" className={cls} onClick={() => onCycle(i)} aria-label={label}>
                  {face}
                </button>
              ) : (
                <span className={`${cls} ${s.beatStatic}`} role="img" aria-label={label}>
                  {face}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
