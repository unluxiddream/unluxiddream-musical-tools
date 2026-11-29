import { useCallback, useEffect, useRef, useState } from 'react'
import { ensureAudio } from '../../../../audio/engine'
import { createPiano } from '../../../../audio/piano'
import { requestAudio } from '../../../../audio/safetyGate'

export const piano = createPiano('scale-finder')

export type Direction = 'up' | 'down' | 'updown'

/** 재생할 순서 (음 번호). 반복할 때 상하행은 맨 아래 으뜸음이 두 번 나오지 않게 한다 */
export function playOrder(count: number, dir: Direction, repeat: boolean): number[] {
  const up = Array.from({ length: count }, (_, i) => i)
  if (dir === 'up') return up
  const down = [...up].reverse()
  if (dir === 'down') return down
  const both = [...up, ...down.slice(1)]
  return repeat ? both.slice(0, -1) : both
}

const CHECK_MS = 100
const SAMPLE_WAIT_MS = 1500
const START_DELAY = 0.08
/** 반복할 때 다음 바퀴를 미리 예약하는 여유 (초). 타이머가 늦어져도 끊기지 않게 넉넉히 */
const REFILL_AHEAD = 1.5

/**
 * 스케일 재생. 한 바퀴(상행·하행·상하행)의 음을 시작할 때 오디오 시계 기준으로 한꺼번에 예약한다.
 * 브라우저가 타이머를 늦추거나(창이 가려짐, 바쁜 화면) 화면 그리기가 밀려도 박자가 흐트러지지 않는다.
 * 반복은 바퀴가 끝나기 전에 다음 바퀴를 이어서 예약한다. 템포 변경은 다음 바퀴부터 적용된다.
 * 지금 소리 나는 음은 오디오 시계와 예약 시각을 비교해 알려 준다. 탭이 안 보이면 멈춘다.
 */
export function useScalePlayer(bpm: number, repeat: boolean) {
  const [playing, setPlaying] = useState<Direction | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const bpmRef = useRef(bpm)
  const repeatRef = useRef(repeat)
  const stopRef = useRef<() => void>(() => {})

  useEffect(() => {
    bpmRef.current = bpm
    repeatRef.current = repeat
  })

  const stop = useCallback(() => stopRef.current(), [])

  const start = useCallback(async (midis: readonly number[], dir: Direction) => {
    stopRef.current()
    if (!midis.length || !(await requestAudio())) return
    const ctx = ensureAudio()
    // 한 바퀴를 한꺼번에 예약하므로, 처음에는 샘플을 잠깐 기다린다 (늦으면 합성음으로 시작)
    let cancelled = false
    stopRef.current = () => {
      cancelled = true
    }
    await Promise.race([piano.ready(midis), new Promise((r) => setTimeout(r, SAMPLE_WAIT_MS))])
    if (cancelled) return
    /** 예약한 음: 시작 시각과 음 번호 */
    const booked: { time: number; index: number }[] = []
    let cycleEnd = ctx.currentTime + START_DELAY
    let lastStep = 0

    const bookCycle = (from: number) => {
      const step = 60 / bpmRef.current / 2
      const order = playOrder(midis.length, dir, repeatRef.current)
      order.forEach((index, k) => {
        const time = from + k * step
        piano.play([midis[index]], Math.max(step * 1.6, 0.3), time)
        booked.push({ time, index })
      })
      lastStep = step
      cycleEnd = from + order.length * step
    }

    let timer = 0
    let raf = 0
    const finish = (cut: boolean) => {
      window.clearInterval(timer)
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onHide)
      if (cut) piano.stopAll()
      stopRef.current = () => {}
      setPlaying(null)
      setActive(null)
    }
    const onHide = () => {
      if (document.hidden) finish(true)
    }

    // 반복: 바퀴가 끝나기 전에 다음 바퀴 예약. 반복이 아니면 마지막 음이 끝나면 정리
    const check = () => {
      const now = ctx.currentTime
      if (repeatRef.current) {
        if (now > cycleEnd - REFILL_AHEAD) bookCycle(Math.max(cycleEnd, now + START_DELAY))
      } else if (now >= cycleEnd + lastStep * 0.5) {
        finish(false)
      }
    }
    // 강조 표시: 화면을 그릴 때마다 오디오 시계로 지금 음을 찾는다
    const draw = () => {
      const now = ctx.currentTime
      while (booked.length > 1 && booked[1].time <= now) booked.shift()
      const cur = booked[0] && booked[0].time <= now && now < booked[0].time + lastStep ? booked[0].index : null
      setActive((a) => (a === cur ? a : cur))
      raf = requestAnimationFrame(draw)
    }

    bookCycle(ctx.currentTime + START_DELAY)
    document.addEventListener('visibilitychange', onHide)
    timer = window.setInterval(check, CHECK_MS)
    raf = requestAnimationFrame(draw)
    stopRef.current = () => finish(true)
    setPlaying(dir)
  }, [])

  useEffect(() => () => stopRef.current(), [])

  return { playing, active, start, stop }
}
