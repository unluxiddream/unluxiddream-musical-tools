import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FADE_SEC, getToolBus } from '../../../../audio/engine'
import { requestAudio } from '../../../../audio/safetyGate'
import { PINK_SOURCE } from '../../loudness-diff/audio/source'
import type { Side } from '../../loudness-diff/logic/questions'
import { createEqPlayer, type EqPlayer } from '../audio/player'
import type { Bell } from '../logic/eq'
import type { EqQuestion } from '../logic/questions'

export interface EqApi {
  side: Side
  playing: boolean
  /** A/D 버튼, 키. 그쪽으로 바꾸고, 정지 중이면 재생을 시작한다 */
  choose: (side: Side) => void
  toggle: () => void
  stop: () => void
  /** 새 문제. A로 돌아간다. 재생 중이면 끊지 않는다 */
  load: (q: EqQuestion, autoplay: boolean) => void
  /** 이 문제를 낸 시각 (performance.now ms) */
  loadedAt: () => number
}

export const EqContext = createContext<EqApi | null>(null)

/**
 * 화면과 EQ 비교 재생기를 잇는다 (음량 차이 맞히기의 비교 재생과 같은 방식).
 * 재생기는 처음 재생할 때 만든다 (오디오 컨텍스트는 사용자 클릭 안에서만 만들 수 있음).
 * 탭이 안 보이면 정지한다.
 */
export function useEqPlayer(toolId: string): EqApi {
  const [side, setSide] = useState<Side>('A')
  const [playing, setPlaying] = useState(false)
  const playerRef = useRef<EqPlayer | null>(null)
  const pendingRef = useRef<Promise<EqPlayer> | null>(null)
  const st = useRef({
    side: 'A' as Side,
    playing: false,
    bell: null as Bell | null,
    loadedAt: 0,
    token: 0,
  })

  const ensure = useCallback(() => {
    if (playerRef.current) return Promise.resolve(playerRef.current)
    pendingRef.current ??= (async () => {
      const bus = getToolBus(toolId)
      const source = await PINK_SOURCE.prepare(bus.context)
      const p = createEqPlayer({ ctx: bus.context, destination: bus, source, fade: FADE_SEC })
      if (st.current.bell) p.load(st.current.bell)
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
        c.side = next
        setSide(next)
        playerRef.current?.setSide(next)
      }
      if (!c.playing) void play()
    },
    [play],
  )

  const load = useCallback(
    (q: EqQuestion, autoplay: boolean) => {
      const c = st.current
      c.bell = { freq: q.freq, gainDb: q.gainDb, q: q.q }
      c.side = 'A'
      c.loadedAt = performance.now()
      setSide('A')
      playerRef.current?.load(c.bell)
      if (autoplay && !c.playing) void play()
    },
    [play],
  )

  const loadedAt = useCallback(() => st.current.loadedAt, [])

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

  return useMemo(() => ({ side, playing, choose, toggle, stop, load, loadedAt }), [side, playing, choose, toggle, stop, load, loadedAt])
}
