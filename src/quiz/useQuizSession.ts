import { useCallback, useEffect, useRef, useState } from 'react'
import type { Voice } from '../audio/engine'
import { requestAudio } from '../audio/safetyGate'
import { defaultRng } from '../lib/random'
import { saveRecord } from './records'
import { summarize, type SetSummary } from './summary'
import { SET_SIZE, type Difficulty, type Grade, type PlayContext, type QuizDefinition } from './types'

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
    def.onStop?.()
  }, [def])

  const playQuestion = useCallback(
    async (q: Q, ctx: PlayContext) => {
      if (!def.play) return
      const ok = await requestAudio()
      if (!ok) return
      voiceRef.current?.stop()
      const token = ++tokenRef.current
      const v = def.play(q, ctx)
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
      const prevQ = reset ? undefined : items[items.length - 1]?.question
      const q = def.makeQuestion(difficulty, defaultRng, prevQ)
      setItems((prev) => [...(reset ? [] : prev), { question: q, answer: null, grade: null }])
      setPhase('question')
      if (def.play) void playQuestion(q, { replay: false, first: reset })
      else def.onQuestion?.(q, reset)
    },
    [def, difficulty, items, playQuestion],
  )

  const start = useCallback(() => {
    setResult(null)
    pushQuestion(true)
  }, [pushQuestion])

  const replay = useCallback(() => {
    const cur = items[items.length - 1]
    if (cur && (phase === 'question' || phase === 'answered')) void playQuestion(cur.question, { replay: true, first: false })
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
        ...(def.partialCredit ? { score: summary.score } : {}),
        total: summary.total,
        meanError: summary.meanError,
        ...(summary.meanTime !== undefined ? { meanTime: summary.meanTime } : {}),
        date: Date.now(),
      }, def.rankBy)
      setResult({ summary, isNewBest })
      setPhase('summary')
    } else {
      pushQuestion(false)
    }
  }, [def.toolId, def.partialCredit, def.rankBy, difficulty, items, phase, pushQuestion, stopSound])

  const quit = useCallback(() => {
    stopSound()
    setItems([])
    setResult(null)
    setPhase('idle')
  }, [stopSound])

  useEffect(() => () => voiceRef.current?.stop(), [])

  return { phase, items, playing, result, start, replay, submit, next, quit }
}
