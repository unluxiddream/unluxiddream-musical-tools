import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { barSeconds, type Meter } from '../logic/search'
import s from '../HitPointTool.module.css'
import { splitBeat } from './usePreview'

export interface TimelineHit {
  n: number
  t: number
  ok: boolean
  must: boolean
  title: string
}

const W = 1000

/**
 * 박 격자 위에 히트를 찍은 띠. 선은 SVG, 글자와 표시는 HTML로 얹어 늘어나지 않게 한다.
 * 누르면 가장 가까운 박부터 재생하고, 히트 표시를 누르면 그 히트 1마디 전부터 재생한다.
 * 키보드: ←/→ 1박 (Shift는 1마디), Enter 재생, Space 재생/정지, Esc 정지
 */
export function Timeline({
  hits,
  bpm,
  offset,
  meter,
  playing,
  playheadAt,
  onSeek,
  onPlayHit,
  onStop,
  label,
  cursorLabel,
  posText,
  hint,
}: {
  hits: readonly TimelineHit[]
  bpm: number
  offset: number
  meter: Meter
  playing: boolean
  /** 지금 재생 위치 (음악 시작점 기준 초). 재생 중 매 프레임 부른다 */
  playheadAt: () => number | null
  /** beat번째 박(음악 시작점 = 0)부터 재생 */
  onSeek: (beat: number) => void
  onPlayHit: (t: number) => void
  onStop: () => void
  label: string
  cursorLabel: string
  /** 마디, 박 (둘 다 1부터) → "12마디 3박" */
  posText: (bar: number, beat: number) => string
  hint: string
}) {
  const barSec = barSeconds(bpm, meter)
  const beatSec = barSec / meter.num
  const times = hits.map((h) => h.t)
  const t0 = Math.min(0, offset, ...times)
  const t1 = Math.max(t0 + barSec, ...times) + barSec / 2
  const span = t1 - t0
  const x = (t: number) => ((t - t0) / span) * W
  const pct = (t: number) => `${((t - t0) / span) * 100}%`

  const firstBar = Math.floor((t0 - offset) / barSec)
  const lastBar = Math.ceil((t1 - offset) / barSec)
  const barPx = (barSec / span) * W
  const showBeats = (beatSec / span) * W >= 6
  let labelEvery = 1
  while (barPx * labelEvery < 90) labelEvery *= 2

  // 표시가 겹칠 만큼 촘촘하면 번호 없이 작은 점으로
  const sorted = [...times].sort((a, b) => a - b)
  const compact = sorted.some((v, i) => i > 0 && x(v) - x(sorted[i - 1]) < 28)

  // 박 번호(음악 시작점 = 0)와 화면 위치
  const beatMin = Math.ceil((t0 - offset) / beatSec - 1e-9)
  const beatMax = Math.floor((t1 - offset) / beatSec + 1e-9)
  const clampBeat = (k: number) => Math.min(beatMax, Math.max(beatMin, k))
  const beatTime = (k: number) => offset + k * beatSec
  const beatText = (k: number) => {
    const p = splitBeat(k, meter.num)
    return posText(p.bar + 1, p.beat + 1)
  }

  const boxRef = useRef<HTMLDivElement>(null)
  const playRef = useRef<SVGLineElement>(null)
  const hintId = useId()
  const sumId = useId()
  const [hover, setHover] = useState<number | null>(null)
  const [cursor, setCursor] = useState(0)
  const [focused, setFocused] = useState(false)
  const cur = clampBeat(cursor)

  const beatAt = (clientX: number) => {
    const r = boxRef.current?.getBoundingClientRect()
    if (!r || r.width <= 0) return null
    const t = t0 + ((clientX - r.left) / r.width) * span
    return clampBeat(Math.round((t - offset) / beatSec))
  }
  const onHitMark = (e: { target: EventTarget }) => (e.target as Element).closest?.('[data-hit]') !== null

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    setHover(onHitMark(e) ? null : beatAt(e.clientX))
  }
  const onClick = (e: { clientX: number; target: EventTarget }) => {
    if (onHitMark(e)) return
    const k = beatAt(e.clientX)
    if (k === null) return
    setCursor(k)
    onSeek(k)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? meter.num : 1
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      setCursor(clampBeat(cur + (e.key === 'ArrowLeft' ? -step : step)))
    } else if (e.key === 'Home') {
      setCursor(clampBeat(0))
    } else if (e.key === 'Enter') {
      onSeek(cur)
    } else if (e.key === ' ') {
      if (playing) onStop()
      else onSeek(cur)
    } else if (e.key === 'Escape') {
      if (!playing) return
      onStop()
    } else return
    e.preventDefault()
  }

  // 재생 위치선은 렌더 없이 매 프레임 직접 옮긴다
  const view = useRef({ t0, span })
  useEffect(() => {
    view.current = { t0, span }
  })
  useEffect(() => {
    const line = playRef.current
    if (!line) return
    if (!playing) {
      line.style.visibility = ''
      return
    }
    let raf = 0
    const frame = () => {
      const p = playheadAt()
      if (p === null) line.style.visibility = ''
      else {
        const xx = String(((p - view.current.t0) / view.current.span) * W)
        line.setAttribute('x1', xx)
        line.setAttribute('x2', xx)
        line.style.visibility = 'visible'
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [playing, playheadAt])

  // 마우스를 올린 박, 없으면 키보드로 고른 박
  const marker = hover ?? (focused ? cur : null)
  const markerPct = marker === null ? 0 : ((beatTime(marker) - t0) / span) * 100
  const markerAlign = markerPct < 12 ? s.alignStart : markerPct > 88 ? s.alignEnd : ''

  const bars: number[] = []
  for (let b = firstBar; b <= lastBar; b++) bars.push(b)
  const beatLines: number[] = []
  if (showBeats)
    for (const b of bars) for (let k = 1; k < meter.num; k++) beatLines.push(offset + b * barSec + k * beatSec)

  return (
    <>
      <div
        ref={boxRef}
        className={s.timeline}
        role="slider"
        tabIndex={0}
        aria-label={cursorLabel}
        aria-describedby={`${sumId} ${hintId}`}
        aria-valuemin={beatMin}
        aria-valuemax={beatMax}
        aria-valuenow={cur}
        aria-valuetext={beatText(cur)}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setHover(null)}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        <svg className={s.timelineSvg} viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" aria-hidden="true">
          {beatLines.map((t) => (
            <line key={`b${t}`} className={s.beatLine} x1={x(t)} x2={x(t)} y1={40} y2={100} />
          ))}
          {bars.map((b) => {
            const xx = x(offset + b * barSec)
            return <line key={`m${b}`} className={b === 0 ? s.startLine : s.barLine} x1={xx} x2={xx} y1={22} y2={100} />
          })}
          {hits.map((h) => (
            <line key={`h${h.n}`} className={`${s.hitLine} ${h.ok ? s.hitOk : s.hitMiss}`} x1={x(h.t)} x2={x(h.t)} y1={30} y2={100} />
          ))}
          {marker !== null && (
            <line className={s.cursorLine} x1={x(beatTime(marker))} x2={x(beatTime(marker))} y1={0} y2={100} />
          )}
          <line ref={playRef} className={s.playhead} y1={0} y2={100} />
        </svg>
        <div className={s.timelineLabels} aria-hidden="true">
          {bars
            .filter((b) => b >= 0 && b % labelEvery === 0 && offset + b * barSec <= t1)
            .map((b) => (
              <span key={b} className={s.barNum} style={{ left: pct(offset + b * barSec) }}>
                {b + 1}
              </span>
            ))}
          {hits.map((h) => (
            <span
              key={h.n}
              className={`${s.hitMark} ${h.ok ? s.hitOk : s.hitMiss} ${h.must ? s.hitMust : ''} ${compact ? s.hitDot : ''}`}
              style={{ left: pct(h.t) }}
              title={h.title}
              data-hit=""
              onClick={() => onPlayHit(h.t)}
            >
              {compact ? null : h.must ? '★' : h.n}
            </span>
          ))}
          {marker !== null && (
            <span className={`${s.cursorText} ${markerAlign}`} style={{ left: `${markerPct}%` }}>
              {beatText(marker)}
            </span>
          )}
        </div>
      </div>
      <p id={hintId} className={s.small}>
        {hint}
      </p>
      <span id={sumId} className="visually-hidden">
        {label}
      </span>
    </>
  )
}
