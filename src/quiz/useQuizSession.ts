import { useCallback, useEffect, useRef, useState } from 'react'
import type { Voice } from '../audio/engine'
import { requestAudio } from '../audio/safetyGate'
import { defaultRng } from '../lib/random'
import { saveRecord } from './records'
import { summarize, type SetSummary } from './summary'
import { SET_SIZE, type Difficulty, type Grade, type QuizDefinition } from './types'

export type Phase = 'idle' | 'question' | 'answered' | 'summary'

export interface QuizItem<Q, A, G> {
  question: Q
  answer: A | null
  grade: G | null
}

export interface SessionResult {
  summary: SetSummary
  isNewBest: boolean
}

/** 한 세트(10문제)의 진행 상태와 동작 */
export function useQuizSession<Q, A, G extends Grade>(def: QuizDefinition<Q, A, G>, difficulty: Difficulty) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [items, setItems] = useState<QuizItem<Q, A, G>[]>([])
  const [playing, setPlaying] = useState(false)
  const [result, setResult] = useState<SessionResult | null>(null)
  const voiceRef = useRef<Voice | null>(null)
  const tokenRef = useRef(0)

  const stopSound = useCallback(() => {
    tokenRef.current++
    voiceRef.current?.stop()
    voiceRef.current = null
    setPlaying(false)
  }, [])

  const playQuestion = useCallback(
    async (q: Q) => {
      // requestAudio는 내부에서 동기적으로 AudioContext를 깨운다(클릭 핸들러 안이어야 함)
      const ok = await requestAudio()
      if (!ok) return
      voiceRef.current?.stop()
      const token = ++tokenRef.current
      const v = def.play(q)
      voiceRef.current = v
      setPlaying(true)
      void v.ended.then(() => {
        if (token === tokenRef.current) setPlaying(false)
      })
    },
    [def],
  )

  const pushQuestion = useCallback(
    (reset: boolean) => {
      const q = def.makeQuestion(difficulty, defaultRng)
      setItems((prev) => [...(reset ? [] : prev), { question: q, answer: null, grade: null }])
      setPhase('question')
      void playQuestion(q)
    },
    [def, difficulty, playQuestion],
  )

  const start = useCallback(() => {
    setResult(null)
    pushQuestion(true)
  }, [pushQuestion])

  const replay = useCallback(() => {
    const cur = items[items.length - 1]
    if (cur && (phase === 'question' || phase === 'answered')) void playQuestion(cur.question)
  }, [items, phase, playQuestion])

  const submit = useCallback(
    (answer: A) => {
      if (phase !== 'question') return
      const cur = items[items.length - 1]
      if (!cur) return
      const grade = def.grade(cur.question, answer, difficulty)
      setItems((prev) => prev.map((it, i) => (i === prev.length - 1 ? { ...it, answer, grade } : it)))
      setPhase('answered')
    },
    [def, difficulty, items, phase],
  )

  const next = useCallback(() => {
    if (phase !== 'answered') return
    if (items.length >= SET_SIZE) {
      stopSound()
      const grades = items.map((it) => it.grade).filter((g): g is G => g !== null)
      const summary = summarize(grades)
      const isNewBest = saveRecord(def.toolId, difficulty, {
        correct: summary.correct,
        total: summary.total,
        meanError: summary.meanError,
        date: Date.now(),
      })
      setResult({ summary, isNewBest })
      setPhase('summary')
    } else {
      pushQuestion(false)
    }
  }, [def.toolId, difficulty, items, phase, pushQuestion, stopSound])

  const quit = useCallback(() => {
    stopSound()
    setItems([])
    setResult(null)
    setPhase('idle')
  }, [stopSound])

  // 화면을 떠나면 소리를 멈춘다
  useEffect(() => () => voiceRef.current?.stop(), [])

  return { phase, items, playing, result, start, replay, submit, next, quit }
}
