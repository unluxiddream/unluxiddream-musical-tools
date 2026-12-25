import { useEffect, useRef, useState } from 'react'
import { searchTempos, type Evaluation, type SearchParams } from '../logic/search'
import type { SearchRequest, SearchResponse } from '../logic/search.worker'

export type SearchState = { status: 'idle' } | { status: 'busy'; results: Evaluation[] } | { status: 'done'; results: Evaluation[] }

const DEBOUNCE_MS = 200

const createWorker = () => new Worker(new URL('../logic/search.worker.ts', import.meta.url), { type: 'module' })

/**
 * 히트가 많으면 계산이 수 초 걸릴 수 있어 워커에서 돌린다.
 * 입력이 바뀌면 진행 중인 계산을 버리고, 새 결과가 올 때까지는 이전 결과를 busy로 보여 준다.
 */
export function useTempoSearch(params: SearchParams | null): SearchState {
  const [res, setRes] = useState<{ key: string; results: Evaluation[] } | null>(null)
  const workerRef = useRef<Worker | null>(null)
  const busyRef = useRef(false)
  const key = params ? JSON.stringify(params) : ''
  const paramsRef = useRef(params)

  useEffect(() => {
    paramsRef.current = params
  })

  useEffect(() => {
    if (!key) return
    const timer = window.setTimeout(() => {
      const p = paramsRef.current
      if (!p) return
      if (typeof Worker === 'undefined') {
        setRes({ key, results: searchTempos(p) })
        return
      }
      // 계산 중인 워커는 멈출 수 없으니 버리고 새로 만든다
      if (busyRef.current) {
        workerRef.current?.terminate()
        workerRef.current = null
      }
      const w = workerRef.current ?? createWorker()
      workerRef.current = w
      const id = Date.now()
      w.onmessage = (e: MessageEvent<SearchResponse>) => {
        if (e.data.id !== id) return
        busyRef.current = false
        setRes({ key, results: e.data.results })
      }
      busyRef.current = true
      const req: SearchRequest = { id, params: p }
      w.postMessage(req)
    }, DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [key])

  useEffect(
    () => () => {
      workerRef.current?.terminate()
      workerRef.current = null
    },
    [],
  )

  if (!key) return { status: 'idle' }
  if (res?.key === key) return { status: 'done', results: res.results }
  return { status: 'busy', results: res?.results ?? [] }
}
