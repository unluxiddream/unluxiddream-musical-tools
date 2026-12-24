import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Icon } from '../../../../components/ui/Icon'
import { useStrings } from '../../../../i18n'
import { formatHz } from '../../frequency/logic'
import { bellDb, type Bell } from '../logic/eq'
import { F_HI, F_LO, freqToX, xToFreq } from '../logic/questions'
import s from './EqGraph.module.css'

/** 그래프 세로 범위 (dB). 부스트만 내는 난이도는 0 dB 선 아래를 거의 쓰지 않는다 */
const DB_TOP = 15
const DB_BOTTOM_MIXED = -15
const DB_BOTTOM_BOOST = -3

/** 그래프 곡선 계산용. 화면에서는 샘플레이트 차이가 보이지 않는다 */
const DRAW_SR = 48000
const CURVE_POINTS = 160
/** 고르는 중 미리 보여 주는 곡선의 게인 */
const PREVIEW_DB = 9

const MAJOR = [100, 200, 500, 1000, 2000, 5000, 10000]
const MINOR = [300, 400, 600, 700, 800, 900, 3000, 4000, 6000, 7000, 8000, 9000]

/** SVG 좌표계 (가로세로 비율은 CSS가 정하고, 선은 non-scaling-stroke) */
const VW = 1000
const VH = 300

export interface EqPick {
  freq: number
  boost: boolean
}

export interface EqResult {
  answer: Bell
  /** 인정 범위 (Hz) */
  band: [number, number]
  pick: EqPick
  /** 내 답을 곡선으로 그릴 때의 EQ (정답과 같은 게인 크기, 그 난이도의 Q) */
  pickBell: Bell
  mark: 'ok' | 'partial' | 'no'
  answerLabel: string
  pickLabel: string
}

interface Props {
  /** 부스트만 내는 난이도: 그래프 어디를 눌러도 부스트 */
  boostOnly: boolean
  /** 고르는 중 미리 보기 곡선의 Q */
  previewQ: { boost: number; cut: number }
  locked: boolean
  onSubmit: (pick: EqPick) => void
  result: EqResult | null
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const pct = (r: number) => `${(r * 100).toFixed(3)}%`
const fmtTick = (f: number) => (f >= 1000 ? `${f / 1000}k` : String(f))

/**
 * EQ 답 입력 그래프. 가로는 주파수(로그), 세로는 게인.
 * 팹필터 Pro-Q처럼 0 dB 선 위를 누르면 부스트, 아래를 누르면 컷.
 * 키보드: ←/→ 주파수 이동 (Shift: 크게), ↑/↓ 부스트/컷, Enter 제출.
 */
export function EqGraph({ boostOnly, previewQ, locked, onSubmit, result }: Props) {
  const strings = useStrings()
  const t = strings.eqBand
  const plotRef = useRef<HTMLDivElement>(null)
  const hintId = useId()
  const [hover, setHover] = useState<EqPick | null>(null)
  const [dragging, setDragging] = useState(false)
  const [kb, setKb] = useState<EqPick | null>(null)

  const dbBottom = boostOnly ? DB_BOTTOM_BOOST : DB_BOTTOM_MIXED
  const dbToY = (db: number) => ((DB_TOP - db) / (DB_TOP - dbBottom)) * VH
  const zeroRatio = DB_TOP / (DB_TOP - dbBottom)

  const pickAt = (clientX: number, clientY: number): EqPick => {
    const el = plotRef.current
    if (!el) return { freq: 1000, boost: true }
    const r = el.getBoundingClientRect()
    const x = clamp01((clientX - r.left) / r.width)
    const y = clamp01((clientY - r.top) / r.height)
    return { freq: xToFreq(x), boost: boostOnly || y <= zeroRatio }
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (locked || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    setHover(pickAt(e.clientX, e.clientY))
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (locked) return
    if (dragging || e.pointerType === 'mouse') setHover(pickAt(e.clientX, e.clientY))
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    setDragging(false)
    const p = pickAt(e.clientX, e.clientY)
    if (e.pointerType !== 'mouse') setHover(null)
    if (!locked) onSubmit(p)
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
    const cur = kb ?? hover ?? { freq: 1000, boost: true }
    let next: EqPick | null = null
    const d = e.shiftKey ? 1 / 12 : 1 / 120
    const x = freqToX(cur.freq)
    if (e.key === 'ArrowRight') next = { ...cur, freq: xToFreq(x + d) }
    else if (e.key === 'ArrowLeft') next = { ...cur, freq: xToFreq(x - d) }
    else if (e.key === 'ArrowUp') next = { ...cur, boost: true }
    else if (e.key === 'ArrowDown') next = { ...cur, boost: boostOnly }
    else if (e.key === 'Home') next = { ...cur, freq: F_LO }
    else if (e.key === 'End') next = { ...cur, freq: F_HI }
    else if (e.key === 'Enter' && kb !== null) {
      e.preventDefault()
      e.stopPropagation()
      onSubmit(kb)
      return
    }
    if (next !== null) {
      e.preventDefault()
      setKb(next)
      setHover(null)
    }
  }

  const kindText = (boost: boolean) => (boost ? t.boost : t.cut)
  const cursor = locked ? null : (hover ?? kb)
  const valueNow = cursor ?? result?.pick ?? { freq: 1000, boost: true }

  /** 벨 곡선 경로. fill이면 0 dB 선까지 닫는다 */
  const curvePath = (bell: Bell, fill: boolean) => {
    const pts: string[] = []
    for (let i = 0; i <= CURVE_POINTS; i++) {
      const x = i / CURVE_POINTS
      const db = Math.max(dbBottom, Math.min(DB_TOP, bellDb(xToFreq(x), bell, DRAW_SR)))
      pts.push(`${(x * VW).toFixed(1)},${dbToY(db).toFixed(1)}`)
    }
    const line = `M${pts.join('L')}`
    return fill ? `${line}L${VW},${dbToY(0)}L0,${dbToY(0)}Z` : line
  }

  const preview: Bell | null = cursor
    ? { freq: cursor.freq, gainDb: cursor.boost ? PREVIEW_DB : -PREVIEW_DB, q: cursor.boost ? previewQ.boost : previewQ.cut }
    : null

  const dbLines = boostOnly ? [12, 6] : [12, 6, -6, -12]
  const markCls = result ? (result.mark === 'ok' ? s.ok : result.mark === 'partial' ? s.partial : s.no) : ''

  return (
    <div className={s.root}>
      <p className={s.guide}>{boostOnly ? t.guideBoost : t.guideMixed}</p>
      <div
        className={`${s.graph} ${locked ? s.locked : ''}`}
        role="slider"
        tabIndex={0}
        aria-label={t.graphLabel}
        aria-describedby={hintId}
        aria-valuemin={0}
        aria-valuemax={1000}
        aria-valuenow={Math.round(freqToX(valueNow.freq) * 1000)}
        aria-valuetext={`${formatHz(valueNow.freq)} ${kindText(valueNow.boost)}`}
        aria-disabled={locked || undefined}
        data-owns-enter={!locked && kb !== null ? 'true' : undefined}
        onKeyDown={onKeyDown}
        onBlur={() => setKb(null)}
      >
        <div className={s.above}>
          {cursor && (
            <span className={`${s.bubble} tnum`} style={{ left: pct(freqToX(cursor.freq)), translate: `${-freqToX(cursor.freq) * 100}% 0` }}>
              {formatHz(cursor.freq)} {kindText(cursor.boost)}
            </span>
          )}
          {result && (
            <span className={`${s.tag} ${markCls} tnum`} style={{ left: pct(freqToX(result.pick.freq)), translate: `${-freqToX(result.pick.freq) * 100}% 0` }}>
              <Icon name={result.mark === 'ok' ? 'check' : result.mark === 'partial' ? 'triangle' : 'cross'} size={13} strokeWidth={3} />
              {strings.quiz.yourAnswer} {result.pickLabel}
            </span>
          )}
        </div>

        <div
          ref={plotRef}
          className={s.plot}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={onPointerLeave}
        >
          <svg className={s.svg} viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden="true">
            {MINOR.map((f) => (
              <line key={f} className={s.gridMinor} x1={freqToX(f) * VW} x2={freqToX(f) * VW} y1={0} y2={VH} />
            ))}
            {MAJOR.map((f) => (
              <line key={f} className={s.gridMajor} x1={freqToX(f) * VW} x2={freqToX(f) * VW} y1={0} y2={VH} />
            ))}
            {dbLines.map((db) => (
              <line key={db} className={s.gridMinor} x1={0} x2={VW} y1={dbToY(db)} y2={dbToY(db)} />
            ))}
            {/* 부스트/컷 영역 */}
            {!boostOnly && <rect className={s.cutZone} x={0} y={dbToY(0)} width={VW} height={VH - dbToY(0)} />}
            <line className={s.zero} x1={0} x2={VW} y1={dbToY(0)} y2={dbToY(0)} />

            {result && (
              <>
                <rect className={s.band} x={freqToX(result.band[0]) * VW} y={0} width={(freqToX(result.band[1]) - freqToX(result.band[0])) * VW} height={VH} />
                <path className={s.answerFill} d={curvePath(result.answer, true)} />
                <path className={s.answerLine} d={curvePath(result.answer, false)} />
                {/* 내 답 곡선: 틀림 빨강, 부분 정답 주황, 인정 범위 안 파랑 (정답 곡선 청록과 구분) */}
                <path className={`${s.pickFill} ${markCls}`} d={curvePath(result.pickBell, true)} />
                <path className={`${s.pickCurve} ${markCls}`} d={curvePath(result.pickBell, false)} />
              </>
            )}

            {preview && (
              <>
                <path className={s.previewFill} d={curvePath(preview, true)} />
                <path className={s.previewLine} d={curvePath(preview, false)} />
                <line className={s.cursorLine} x1={freqToX(preview.freq) * VW} x2={freqToX(preview.freq) * VW} y1={0} y2={VH} />
              </>
            )}
          </svg>

          {/* 영역 이름: 위 부스트, 아래 컷 */}
          <span className={s.zoneBoost} aria-hidden="true">
            ▲ {t.boost}
          </span>
          {!boostOnly && (
            <span className={s.zoneCut} style={{ top: pct(zeroRatio) }} aria-hidden="true">
              ▼ {t.cut}
            </span>
          )}
          {/* 게인 눈금 (오른쪽) */}
          {[...dbLines, 0].map((db) => (
            <span key={db} className={`${s.dbLabel} ${db === 0 ? s.dbZero : ''} tnum`} style={{ top: pct(dbToY(db) / VH) }} aria-hidden="true">
              {db > 0 ? `+${db}` : db < 0 ? `−${-db}` : '0 dB'}
            </span>
          ))}
          {result && (
            <span
              className={`${s.pickDot} ${markCls}`}
              style={{
                left: pct(freqToX(result.pick.freq)),
                top: pct(dbToY(Math.max(dbBottom, Math.min(DB_TOP, result.pickBell.gainDb))) / VH),
              }}
              aria-hidden="true"
            />
          )}
        </div>

        <div className={s.labels} aria-hidden="true">
          {MAJOR.map((f) => (
            <span key={f} className="tnum" style={{ left: pct(freqToX(f)), translate: `${-freqToX(f) * 100}% 0` }}>
              {fmtTick(f)}
            </span>
          ))}
        </div>

        <div className={s.below}>
          {result && (
            <span className={`${s.targetTag} tnum`} style={{ left: pct(freqToX(result.answer.freq)), translate: `${-freqToX(result.answer.freq) * 100}% 0` }}>
              {strings.quiz.answer} {result.answerLabel}
            </span>
          )}
        </div>
      </div>
      <p id={hintId} className={s.hint}>
        {boostOnly ? t.keyboardHintBoost : t.keyboardHintMixed}
      </p>
    </div>
  )
}
