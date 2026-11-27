import { useEffect, useRef } from 'react'
import s from './WaveHero.module.css'

/**
 * 첫 화면 히어로의 파형 모티프.
 * 서로 다른 주기·진폭·투명도의 사인파를 SVG로 겹쳐 그리고, 위상을 천천히 흘린다.
 * - 좌우 끝은 그라데이션으로 사라지게 해서 화면 가장자리에서 잘린 느낌이 없게 한다
 * - prefers-reduced-motion이면 정지한 한 장면만 그린다
 * - React 상태를 거치지 않고 path의 d 속성만 직접 바꿔서 리렌더 비용이 없다
 */

const W = 1200
const H = 280
const MID = H / 2
const POINTS = 160

interface Wave {
  /** 화면 폭 안의 주기 수 */
  cycles: number
  /** 진폭 (높이의 절반 대비 비율) */
  amp: number
  /** 위상 속도 (rad/s), 음수면 반대 방향 */
  speed: number
  phase: number
  width: number
  opacity: number
  color: 'a' | 'b' | 'c'
}

const WAVES: Wave[] = [
  { cycles: 1, amp: 0.86, speed: 0.22, phase: 2.6, width: 2.2, opacity: 0.9, color: 'a' },
  { cycles: 2, amp: 0.6, speed: -0.34, phase: 0.4, width: 1.8, opacity: 0.55, color: 'b' },
  { cycles: 3.5, amp: 0.4, speed: 0.5, phase: 1.2, width: 1.6, opacity: 0.42, color: 'c' },
  { cycles: 5, amp: 0.24, speed: -0.62, phase: 3.1, width: 1.2, opacity: 0.32, color: 'b' },
  { cycles: 1.5, amp: 0.7, speed: 0.15, phase: 4.4, width: 1.4, opacity: 0.25, color: 'c' },
]

function pathFor(w: Wave, t: number): string {
  const ph = w.phase + w.speed * t
  const a = w.amp * (MID - 6)
  let d = ''
  for (let i = 0; i <= POINTS; i++) {
    const x = (i / POINTS) * W
    const y = MID - a * Math.sin((i / POINTS) * w.cycles * 2 * Math.PI + ph)
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
  }
  return d
}

export function WaveHero() {
  const pathRefs = useRef<(SVGPathElement | null)[]>([])

  useEffect(() => {
    const draw = (t: number) => {
      WAVES.forEach((w, i) => pathRefs.current[i]?.setAttribute('d', pathFor(w, t)))
    }

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    let start = 0

    const loop = (now: number) => {
      if (!start) start = now
      draw((now - start) / 1000)
      raf = requestAnimationFrame(loop)
    }

    const apply = () => {
      cancelAnimationFrame(raf)
      if (mq.matches) {
        draw(0)
      } else {
        start = 0
        raf = requestAnimationFrame(loop)
      }
    }

    apply()
    mq.addEventListener('change', apply)
    return () => {
      cancelAnimationFrame(raf)
      mq.removeEventListener('change', apply)
    }
  }, [])

  return (
    <div className={s.wrap} aria-hidden="true">
      <svg className={s.svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" focusable="false">
        <defs>
          {(['a', 'b', 'c'] as const).map((c) => (
            <linearGradient key={c} id={`wave-${c}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2="0">
              <stop offset="0" className={s[`stop${c}`]} stopOpacity="0" />
              <stop offset="0.18" className={s[`stop${c}`]} stopOpacity="1" />
              <stop offset="0.82" className={s[`stop${c}`]} stopOpacity="1" />
              <stop offset="1" className={s[`stop${c}`]} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        <line x1="0" y1={MID} x2={W} y2={MID} className={s.axis} vectorEffect="non-scaling-stroke" />
        {WAVES.map((w, i) => (
          <path
            key={i}
            ref={(el) => {
              pathRefs.current[i] = el
            }}
            d={pathFor(w, 0)}
            fill="none"
            stroke={`url(#wave-${w.color})`}
            strokeWidth={w.width}
            strokeOpacity={w.opacity}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
    </div>
  )
}
