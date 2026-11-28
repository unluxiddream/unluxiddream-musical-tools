import { fmt, useStrings } from '../../../../i18n'
import type { AccentLevel } from '../logic/meter'
import type { Position } from '../useMetronome'
import s from '../MetronomeTool.module.css'

/** 강세 레벨별 동그라미: 강 = 크고 채움, 중 = 중간 채움, 약 = 작은 테두리, 무음 = 점선 테두리 */
const SHAPE: Record<AccentLevel, { r: number; fill: boolean; dash?: string }> = {
  strong: { r: 13, fill: true },
  medium: { r: 9.5, fill: true },
  weak: { r: 7.5, fill: false },
  mute: { r: 5.5, fill: false, dash: '2.5 2.5' },
}

interface Props {
  accents: readonly AccentLevel[]
  pos: Position
  /** 없으면 읽기 전용 (변박: 강세는 블록의 그룹으로만 정한다) */
  onCycle?: (beat: number) => void
  /** 카운터 문구를 바꿀 때 (변박: "블록 2/3, 1/2마디") */
  counterText?: string
}

/** 박 표시 (onCycle이 있으면 눌러서 강세 순환) + 마디 카운터 */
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
