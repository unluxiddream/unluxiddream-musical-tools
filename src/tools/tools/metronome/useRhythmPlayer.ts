import { useCallback, useEffect, useRef, useState } from 'react'
import { ensureAudio, getAudioContext, getToolBus } from '../../../audio/engine'
import { volumeToGain } from '../../../audio/gain'
import { requestAudio } from '../../../audio/safetyGate'
import { LookaheadScheduler, type SchedulerOptions } from '../../../audio/scheduler/LookaheadScheduler'
import type { BarInfo, Click, ScheduleEvent } from '../../../audio/scheduler/types'
import { getSound, playClick, prepareSound, type SoundId } from '../../../audio/sounds'
import { keepScreenOn } from '../../../lib/wakeLock'

export const TOOL_ID = 'metronome'

export interface TimingStats {
  headroomMin: number
  headroomAvg: number
  dropped: number
  booked: number
  tickGapMax: number
  visualLagAvg: number
  visualLagMax: number
  latency: number
}

export function emptyStats(): TimingStats {
  return { headroomMin: Infinity, headroomAvg: 0, dropped: 0, booked: 0, tickGapMax: 0, visualLagAvg: 0, visualLagMax: 0, latency: 0 }
}

/** 예약한 소리가 실제로 들리기까지의 지연 (초) */
export function outputLatency(ctx: AudioContext): number {
  const c = ctx as AudioContext & { outputLatency?: number }
  const out = typeof c.outputLatency === 'number' && Number.isFinite(c.outputLatency) ? c.outputLatency : 0
  const base = typeof ctx.baseLatency === 'number' && Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : 0
  return out + base
}

export interface RhythmOptions {
  buildBar: (index: number, countIn: boolean, countInOn: boolean) => BarInfo | null
  barKey: string
  masterVolume: number
  countIn: boolean
  gainFor: (click: Click) => number
  sounds: readonly SoundId[]
  onEvent: (e: ScheduleEvent, countInOn: boolean) => void
  onStop?: () => void
  debug?: boolean
}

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

  useEffect(() => {
    if (!getAudioContext()) return
    const bus = getToolBus(TOOL_ID)
    bus.gain.setTargetAtTime(volumeToGain(opts.masterVolume), bus.context.currentTime, 0.02)
  }, [opts.masterVolume])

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

  useEffect(() => stop, [stop])

  return { playing, stats, start, stop, toggle }
}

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
