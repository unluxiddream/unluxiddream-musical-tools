import type { ClickLevel } from '../../../../audio/scheduler/types'
import { fmt, useStrings } from '../../../../i18n'
import { layerAudible, polyLevel, type PolyPosition, type PolySettings } from '../logic/poly'
import s from '../MetronomeTool.module.css'

const SHAPE: Record<Exclude<ClickLevel, 'sub'>, { r: number; fill: boolean }> = {
  strong: { r: 13, fill: true },
  medium: { r: 9.5, fill: true },
  weak: { r: 7.5, fill: false },
}

/** 박 표시 두 줄 (레이어 A, B). 들리지 않는 레이어(뮤트, 솔로에서 빠짐)는 흐리게 */
export function PolyBeatRows({ settings, pos }: { settings: PolySettings; pos: PolyPosition }) {
  const strings = useStrings()
  const t = strings.metronome
  const counter =
    pos.countLeft !== null
      ? fmt(t.beats.countIn, { n: pos.countLeft })
      : pos.cycle === 0
        ? t.beats.stopped
        : settings.span === 'bar'
          ? fmt(t.beats.bar, { n: pos.cycle })
          : fmt(t.poly.cycle, { n: pos.cycle })

  return (
    <div className={s.beats}>
      <p className={`${s.counter} ${pos.countLeft !== null ? s.counterCount : ''}`}>{counter}</p>
      <div className={s.polyRows} role="group" aria-label={t.poly.rows}>
        {([0, 1] as const).map((layer) => {
          const name = layer === 0 ? 'A' : 'B'
          const n = settings.layers[layer].count
          const quiet = !layerAudible(settings.layers, layer)
          return (
            <div key={layer} className={`${s.polyRow} ${quiet ? s.polyQuiet : ''}`}>
              <span className={s.polyName} aria-hidden="true">
                {name}
              </span>
              <ol className={s.beatList} aria-label={fmt(t.poly.row, { name, n })}>
                {Array.from({ length: n }, (_, k) => {
                  const level = polyLevel(settings, layer, k) as Exclude<ClickLevel, 'sub'>
                  const shape = SHAPE[level]
                  const current = pos.beats[layer] === k
                  return (
                    <li
                      key={k}
                      className={`${s.beat} ${s.polyBeat} ${current ? s.beatOn : ''}`}
                      aria-label={fmt(t.poly.beat, { name, n: k + 1, level: t.accent.levels[level] })}
                    >
                      <span className={s.beatNum} aria-hidden="true">
                        {k + 1}
                      </span>
                      <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true" focusable="false">
                        <circle
                          cx="15"
                          cy="15"
                          r={shape.r}
                          fill={shape.fill ? 'currentColor' : 'none'}
                          stroke="currentColor"
                          strokeWidth={shape.fill ? 0 : 2}
                        />
                      </svg>
                    </li>
                  )
                })}
              </ol>
            </div>
          )
        })}
      </div>
    </div>
  )
}
