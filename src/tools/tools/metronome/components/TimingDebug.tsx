import type { TimingStats } from '../useMetronome'
import s from '../MetronomeTool.module.css'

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
