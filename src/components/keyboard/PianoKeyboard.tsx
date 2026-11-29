import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { defaultName, displayOctave, mod12, nameText, type OctaveNaming } from '../../music/pitch'
import { Icon } from '../ui/Icon'
import { endOf, initialStart, octavesFor, offscreen, playable, recenter, clampStart } from './range'
import s from './PianoKeyboard.module.css'

export interface PianoLabels {
  keyboard: string
  octaveDown: string
  octaveUp: string
  below: (n: number) => string
  above: (n: number) => string
  middleC: string
}

interface Props {
  accumulated: ReadonlySet<number>
  held: ReadonlySet<number>
  onToggle: (midi: number) => void
  naming: OctaveNaming
  labels: PianoLabels
}

const COARSE = '(pointer: coarse)'
function useTouch(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(COARSE)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    () => window.matchMedia(COARSE).matches,
    () => false,
  )
}

const BLACK = new Set([1, 3, 6, 8, 10])
const BLACK_OFFSET: Record<number, number> = { 1: -0.1, 3: 0.1, 6: -0.12, 8: 0, 10: 0.12 }

export function PianoKeyboard({ accumulated, held, onToggle, naming, labels }: Props) {
  const touch = useTouch()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [view, setView] = useState<{ start: number; octaves: number } | null>(null)

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  const octaves = width ? octavesFor(width, touch) : 1
  if (view && view.octaves !== octaves) {
    setView({ start: recenter(view.start, view.octaves, octaves), octaves })
  }

  const start = view?.start ?? initialStart(octaves)
  const end = endOf(start, octaves)
  const off = offscreen(accumulated, start, octaves)
  const move = (to: number) => setView({ start: clampStart(to, octaves), octaves })

  const keys: number[] = []
  for (let m = start; m <= end; m++) keys.push(m)
  const whites = keys.filter((m) => !BLACK.has(mod12(m)))
  const whiteW = 100 / whites.length

  const keyLabel = (m: number) => {
    const name = defaultName(m)
    const oct = displayOctave(Math.floor(m / 12) - 1, naming)
    return `${nameText(name)}${oct}`
  }

  const renderKey = (m: number) => {
    const black = BLACK.has(mod12(m))
    const on = accumulated.has(m)
    const midi = held.has(m)
    const isC = mod12(m) === 0
    const middle = m === 60
    let style: React.CSSProperties
    if (black) {
      const leftWhite = whites.findIndex((w) => w > m)
      style = { left: `${(leftWhite + BLACK_OFFSET[mod12(m)]) * whiteW - whiteW * 0.3}%`, width: `${whiteW * 0.6}%` }
    } else {
      style = { width: `${whiteW}%` }
    }
    const label = `${keyLabel(m)}${middle ? ` (${labels.middleC})` : ''}`
    return (
      <button
        key={m}
        type="button"
        className={`${black ? s.black : s.white} ${on ? s.on : ''} ${midi ? s.held : ''} ${middle ? s.middle : ''}`}
        style={style}
        aria-label={label}
        aria-pressed={on}
        disabled={!playable(m)}
        onClick={() => onToggle(m)}
      >
        {isC && !black && (
          <span className={s.cLabel} aria-hidden="true">
            {keyLabel(m)}
          </span>
        )}
      </button>
    )
  }

  return (
    <div className={s.wrap}>
      <div className={s.nav}>
        <div className={s.navSide}>
          <button type="button" className={s.navBtn} onClick={() => move(start - 12)} disabled={start <= 12} aria-label={labels.octaveDown} title={labels.octaveDown}>
            <Icon name="arrowLeft" size={18} />
          </button>
          {off.below > 0 && (
            <button type="button" className={s.offBtn} onClick={() => move(off.toBelow)} aria-label={labels.below(off.below)}>
              ◀ {off.below}
            </button>
          )}
        </div>
        <span className={s.range} aria-hidden="true">
          {keyLabel(start)} ~ {keyLabel(end)}
        </span>
        <div className={`${s.navSide} ${s.navRight}`}>
          {off.above > 0 && (
            <button type="button" className={s.offBtn} onClick={() => move(off.toAbove)} aria-label={labels.above(off.above)}>
              {off.above} ▶
            </button>
          )}
          <button
            type="button"
            className={s.navBtn}
            onClick={() => move(start + 12)}
            disabled={clampStart(start + 12, octaves) === start}
            aria-label={labels.octaveUp}
            title={labels.octaveUp}
          >
            <Icon name="arrowRight" size={18} />
          </button>
        </div>
      </div>
      <div ref={wrapRef} className={`${s.keys} ${touch ? s.touch : ''}`} role="group" aria-label={labels.keyboard}>
        {whites.map(renderKey)}
        {keys.filter((m) => BLACK.has(mod12(m))).map(renderKey)}
      </div>
      <div className={s.labelRow} aria-hidden="true">
        {whites.includes(60) && (
          <span className={s.middleTag} style={{ left: `${(whites.indexOf(60) + 0.5) * whiteW}%` }}>
            {labels.middleC}
          </span>
        )}
      </div>
    </div>
  )
}
