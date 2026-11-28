import type { TimingStats } from '../useMetronome'
import s from '../MetronomeTool.module.css'

/**
 * 개발 모드(npm run dev) 전용 타이밍 디버그 표시. 배포 빌드에는 들어가지 않는다
 * (BasicMode에서 import.meta.env.DEV일 때만 lazy import).
 *
 * 예약 여유: 클릭 시각 - 예약을 처리한 시각. 0보다 크면 소리가 제때 난다. 음수면 늦게 예약된 것.
 * 화면 지연: 화면이 박을 그린 시각 - 소리가 나는 시각 (출력 지연 반영 후). 한 프레임(약 16ms) 이하가 정상.
 */
export default function TimingDebug({ stats, playing }: { stats: TimingStats; playing: boolean }) {
  const f = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : '-')
  const rows: [string, string, boolean?][] = [
    ['예약한 클릭', String(stats.booked)],
    ['예약 여유 최소 (ms)', f(stats.headroomMin), stats.headroomMin < 0],
    ['예약 여유 평균 (ms)', f(stats.headroomAvg)],
    ['늦어서 건너뛴 클릭', String(stats.dropped), stats.dropped > 0],
    ['타이머 간격 최대 (ms)', f(stats.tickGapMax), stats.tickGapMax > 100],
    ['화면 지연 평균 (ms)', f(stats.visualLagAvg)],
    ['화면 지연 최대 (ms)', f(stats.visualLagMax), stats.visualLagMax > 50],
    ['출력 지연 보정 (ms)', f(stats.latency)],
  ]
  return (
    <section className={s.debug} aria-label="타이밍 디버그 (개발 모드)">
      <h2 className={s.debugTitle}>타이밍 디버그 (개발 모드 전용{playing ? '' : ', 재생하면 측정'})</h2>
      <dl className={s.debugList}>
        {rows.map(([k, v, warn]) => (
          <div key={k} className={warn ? s.debugWarn : undefined}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
