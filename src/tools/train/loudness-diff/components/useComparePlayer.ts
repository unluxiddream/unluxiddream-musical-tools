import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FADE_SEC, getToolBus } from '../../../../audio/engine'
import { requestAudio } from '../../../../audio/safetyGate'
import type { LoudnessQuestion, Side } from '../logic/questions'
import { createComparePlayer, type ComparePlayer, type Levels } from '../audio/player'
import { PINK_SOURCE } from '../audio/source'

export interface CompareApi {
  side: Side
  playing: boolean
  /** A/D 버튼, 키. 그쪽으로 바꾸고, 정지 중이면 재생을 시작한다 */
  choose: (side: Side) => void
  toggle: () => void
  stop: () => void
  /** 새 문제. A로 돌아가고 전환 횟수를 0으로. 재생 중이면 끊지 않는다 */
  load: (q: LoudnessQuestion, autoplay: boolean) => void
  /** 제출했다. 이후 전환은 세지 않는다 (정답 확인 후 다시 비교) */
  lock: () => void
  switches: () => number
}

/** 선택지 입력이 전환 횟수를 읽으려고 쓴다 */
export const CompareContext = createContext<CompareApi | null>(null)

/**
 * 화면과 비교 재생기를 잇는다.
 * 재생기는 처음 재생할 때 만든다 (오디오 컨텍스트는 사용자 클릭 안에서만 만들 수 있음).
 * 탭이 안 보이면 정지한다.
 */
export function useComparePlayer(toolId: string): CompareApi {
  const [side, setSide] = useState<Side>('A')
  const [playing, setPlaying] = useState(false)
  const playerRef = useRef<ComparePlayer | null>(null)
  const pendingRef = useRef<Promise<ComparePlayer> | null>(null)
  const st = useRef({
    side: 'A' as Side,
    playing: false,
    levels: { originDb: 0, gainDb: 0 } as Levels,
    switches: 0,
    counting: true,
    token: 0,
  })

  const ensure = useCallback(() => {
    if (playerRef.current) return Promise.resolve(playerRef.current)
    pendingRef.current ??= (async () => {
      const bus = getToolBus(toolId)
      const source = await PINK_SOURCE.prepare(bus.context)
      const p = createComparePlayer({ ctx: bus.context, destination: bus, source, fade: FADE_SEC })
      p.load(st.current.levels)
      p.setSide(st.current.side)
      playerRef.current = p
      return p
    })()
    return pendingRef.current
  }, [toolId])

  const play = useCallback(async () => {
    const c = st.current
    c.playing = true
    setPlaying(true)
    const token = ++c.token
    const ok = await requestAudio()
    if (token !== c.token) return
    if (!ok) {
      c.playing = false
      setPlaying(false)
      return
    }
    const p = await ensure()
    // 준비하는 동안 정지를 눌렀으면 재생하지 않는다
    if (token === c.token && c.playing) p.play()
  }, [ensure])

  const stop = useCallback(() => {
    const c = st.current
    c.token++
    c.playing = false
    setPlaying(false)
    playerRef.current?.stop()
  }, [])

  const toggle = useCallback(() => {
    if (st.current.playing) stop()
    else void play()
  }, [play, stop])

  const choose = useCallback(
    (next: Side) => {
      const c = st.current
      if (next !== c.side) {
        if (c.counting) c.switches++
        c.side = next
        setSide(next)
        playerRef.current?.setSide(next)
      }
      if (!c.playing) void play()
    },
    [play],
  )

  const load = useCallback(
    (q: LoudnessQuestion, autoplay: boolean) => {
      const c = st.current
      c.levels = { originDb: q.originDb, gainDb: q.answer }
      c.side = 'A'
      c.switches = 0
      c.counting = true
      setSide('A')
      playerRef.current?.load(c.levels)
      if (autoplay && !c.playing) void play()
    },
    [play],
  )

  const lock = useCallback(() => {
    st.current.counting = false
  }, [])

  const switches = useCallback(() => st.current.switches, [])

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [stop])

  useEffect(
    () => () => {
      playerRef.current?.dispose()
      playerRef.current = null
      pendingRef.current = null
    },
    [],
  )

  return useMemo(
    () => ({ side, playing, choose, toggle, stop, load, lock, switches }),
    [side, playing, choose, toggle, stop, load, lock, switches],
  )
}
