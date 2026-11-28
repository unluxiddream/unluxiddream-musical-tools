import { useCallback, useEffect, useRef, useState } from 'react'
import { ensureAudio, getAudioContext, getToolBus } from '../../../audio/engine'
import { volumeToGain } from '../../../audio/gain'
import { requestAudio } from '../../../audio/safetyGate'
import { LookaheadScheduler, type SchedulerOptions } from '../../../audio/scheduler/LookaheadScheduler'
import type { BarInfo, Click, ScheduleEvent } from '../../../audio/scheduler/types'
import { getSound, playClick, prepareSound, type SoundId } from '../../../audio/sounds'
import { keepScreenOn } from '../../../lib/wakeLock'

export const TOOL_ID = 'metronome'

/** 개발 모드 타이밍 디버그 통계 */
export interface TimingStats {
  /** 예약 여유(예약 시각 - 처리 시각, ms). 클수록 안전, 음수면 늦음 */
  headroomMin: number
  headroomAvg: number
  /** 늦어서 건너뛴 클릭 수 */
  dropped: number
  booked: number
  /** 타이머 간격 최대(ms). 숨김 상태에서 크게 늘어난다 */
  tickGapMax: number
  /** 화면 표시가 소리보다 늦은 정도(ms, 프레임 단위) */
  visualLagAvg: number
  visualLagMax: number
  /** 반영 중인 출력 지연(ms) */
  latency: number
}

export function emptyStats(): TimingStats {
  return { headroomMin: Infinity, headroomAvg: 0, dropped: 0, booked: 0, tickGapMax: 0, visualLagAvg: 0, visualLagMax: 0, latency: 0 }
}

/** 화면 표시를 소리에 맞추기 위한 출력 지연(초). 지원하지 않으면 0 */
function outputLatency(ctx: AudioContext): number {
  const c = ctx as AudioContext & { outputLatency?: number }
  const out = typeof c.outputLatency === 'number' && Number.isFinite(c.outputLatency) ? c.outputLatency : 0
  const base = typeof ctx.baseLatency === 'number' && Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : 0
  return out + base
}

export interface RhythmOptions {
  /**
   * index번째 마디. countIn이면 예비박 마디로 만든다 (재생 시작 때 카운트인이 켜져 있고 index가 0일 때).
   * countInOn: 이번 재생에서 카운트인을 했는지 (변박처럼 마디 번호가 내용을 정할 때 한 칸 밀기 위해).
   * null이면 재생 끝
   */
  buildBar: (index: number, countIn: boolean, countInOn: boolean) => BarInfo | null
  /** 마디에 영향을 주는 설정을 문자열로. 바뀌면 다음 박부터 새 마디를 적용한다 */
  barKey: string
  /** 메트로놈 전체 볼륨 0~1 (툴 버스 이득) */
  masterVolume: number
  /** 재생을 시작할 때 카운트인을 할지 */
  countIn: boolean
  /** 클릭 하나의 선형 이득. 예약하는 순간에 부르므로 볼륨, 솔로, 뮤트 변경이 마디를 다시 만들지 않고 반영된다 */
  gainFor: (click: Click) => number
  /** 재생 전에 준비할 소리 (샘플 파일이면 미리 내려받는다) */
  sounds: readonly SoundId[]
  /** 소리가 실제로 나는 시각에 맞춰 부른다 (화면 표시용). countInOn: 이번 재생에서 카운트인을 했는지 */
  onEvent: (e: ScheduleEvent, countInOn: boolean) => void
  /** 정지했을 때 (화면 초기화용) */
  onStop?: () => void
  /** 개발 모드에서만 true */
  debug?: boolean
}

/**
 * 리듬 재생 훅 (일반, 폴리리듬 공용).
 * 공통 오디오 엔진(툴 버스 → 마스터 → 리미터)과 lookahead 스케줄러로 소리를 내고,
 * 마디 내용은 buildBar가, 클릭 이득은 gainFor가 정한다.
 */
export function useRhythmPlayer(opts: RhythmOptions) {
  const [playing, setPlaying] = useState(false)
  const [stats, setStats] = useState<TimingStats>(emptyStats)

  const optsRef = useRef(opts)
  const schedRef = useRef<LookaheadScheduler | null>(null)
  const rafRef = useRef(0)
  const releaseWakeRef = useRef<(() => void) | null>(null)
  const countInRef = useRef(false)
  const barCache = useRef(new Map<string, BarInfo | null>())
  const statsRef = useRef<TimingStats & { headSum: number; lagSum: number; lagN: number; lastTick: number }>({
    ...emptyStats(),
    headSum: 0,
    lagSum: 0,
    lagN: 0,
    lastTick: 0,
  })

  useEffect(() => {
    optsRef.current = opts
  })

  /** 공급자: 같은 설정, 같은 마디 번호는 한 번만 만들어 재사용한다 (재생 중 변경 때 같은 번호를 다시 묻는다) */
  const provider = useRef({
    barAt(index: number): BarInfo | null {
      const o = optsRef.current
      const countInOn = countInRef.current
      const countIn = countInOn && index === 0
      const key = `${o.barKey}|${index}|${countIn}`
      if (barCache.current.has(key)) return barCache.current.get(key) ?? null
      if (barCache.current.size > 64) barCache.current.clear()
      const bar = o.buildBar(index, countIn, countInOn)
      barCache.current.set(key, bar)
      return bar
    },
  })

  // 전체 볼륨 = 메트로놈 버스 이득 (그 뒤에 사이트 볼륨, 리미터)
  useEffect(() => {
    // 오디오를 아직 만들지 않았으면 할 일 없음 (재생, 미리 듣기 때 그 값으로 설정한다)
    if (!getAudioContext()) return
    const bus = getToolBus(TOOL_ID)
    bus.gain.setTargetAtTime(volumeToGain(opts.masterVolume), bus.context.currentTime, 0.02)
  }, [opts.masterVolume])

  // 재생 중 마디 설정이 바뀌면 다음 박부터 적용
  useEffect(() => {
    schedRef.current?.replan()
  }, [opts.barKey])

  const stop = useCallback(() => {
    const wasPlaying = schedRef.current !== null
    schedRef.current?.stop()
    schedRef.current = null
    cancelAnimationFrame(rafRef.current)
    releaseWakeRef.current?.()
    releaseWakeRef.current = null
    setPlaying(false)
    if (wasPlaying) optsRef.current.onStop?.()
  }, [])

  const start = useCallback(async () => {
    if (schedRef.current) return
    if (!(await requestAudio())) return
    const ctx = ensureAudio()
    const bus = getToolBus(TOOL_ID)
    const o = optsRef.current
    bus.gain.value = volumeToGain(o.masterVolume)
    for (const id of new Set(o.sounds)) void prepareSound(getSound(id), ctx)

    countInRef.current = o.countIn
    barCache.current.clear()
    const st = statsRef.current
    Object.assign(st, emptyStats(), { headSum: 0, lagSum: 0, lagN: 0, lastTick: 0 })
    const debug = Boolean(o.debug)

    const options: SchedulerOptions = debug
      ? {
          onBook: ({ headroom, dropped }) => {
            st.booked++
            if (dropped) st.dropped++
            st.headSum += headroom * 1000
            st.headroomMin = Math.min(st.headroomMin, headroom * 1000)
          },
          onTick: () => {
            const t = performance.now()
            if (st.lastTick) st.tickGapMax = Math.max(st.tickGapMax, t - st.lastTick)
            st.lastTick = t
          },
        }
      : {}

    const sched = new LookaheadScheduler(
      provider.current,
      {
        now: () => ctx.currentTime,
        play: (click, time) =>
          playClick({
            ctx,
            def: getSound(click.sound),
            time,
            level: click.level,
            gain: optsRef.current.gainFor(click),
            pan: click.pan,
            out: bus,
          }),
        setTimer: (fn, ms) => window.setInterval(fn, ms),
        clearTimer: (id) => window.clearInterval(id as number),
        isHidden: () => document.visibilityState === 'hidden',
        onVisibilityChange: (fn) => {
          document.addEventListener('visibilitychange', fn)
          return () => document.removeEventListener('visibilitychange', fn)
        },
      },
      options,
    )
    schedRef.current = sched
    sched.start()
    setPlaying(true)
    releaseWakeRef.current = keepScreenOn()

    // 소리가 실제로 나는 시각에 맞춰 화면을 그린다
    let lastStats = 0
    const frame = () => {
      if (schedRef.current !== sched) return
      const latency = outputLatency(ctx)
      const now = ctx.currentTime - latency
      for (const e of sched.takeDue(now)) {
        if (debug) {
          const lag = (now - e.time) * 1000
          st.lagSum += lag
          st.lagN++
          st.visualLagMax = Math.max(st.visualLagMax, lag)
        }
        optsRef.current.onEvent(e, countInRef.current)
      }
      if (debug && performance.now() - lastStats > 250) {
        lastStats = performance.now()
        setStats({
          ...st,
          headroomAvg: st.booked ? st.headSum / st.booked : 0,
          visualLagAvg: st.lagN ? st.lagSum / st.lagN : 0,
          latency: latency * 1000,
        })
      }
      rafRef.current = requestAnimationFrame(frame)
    }
    rafRef.current = requestAnimationFrame(frame)
  }, [])

  const toggle = useCallback(() => {
    if (schedRef.current) stop()
    else void start()
  }, [start, stop])

  // 페이지를 떠나거나 모드를 바꾸면 멈춘다
  useEffect(() => stop, [stop])

  return { playing, stats, start, stop, toggle }
}

/** 미리 듣기: 소리를 강, 약 레벨로 한 번씩 바로 낸다 */
export async function previewClick(
  id: SoundId,
  opts: { masterVolume: number; strongGain: number; weakGain: number; pan?: number },
): Promise<void> {
  if (!(await requestAudio())) return
  const ctx = ensureAudio()
  const bus = getToolBus(TOOL_ID)
  bus.gain.value = volumeToGain(opts.masterVolume)
  const def = getSound(id)
  await prepareSound(def, ctx)
  const t = ctx.currentTime + 0.03
  const pan = opts.pan ?? 0
  playClick({ ctx, def, time: t, level: 'strong', gain: opts.strongGain, pan, out: bus })
  playClick({ ctx, def, time: t + 0.32, level: 'weak', gain: opts.weakGain, pan, out: bus })
}
