import { ensureAudio, playVoice, type Voice } from '../../../../audio/engine'
import { createPiano, midiToFreq } from '../../../../audio/piano'
import { sineSource } from '../../../../audio/sources/sine'
import type { PitchQuestion, Timbre } from '../logic/questions'

export const PIANO_SEC = 1.5
export const SINE_SEC = 1
/** 사인파 문제 음 레벨 (사인파 주파수 찾기와 같다) */
export const SINE_DB = -18
/** 피아노 샘플을 기다리는 최대 시간. 넘으면 합성음으로 낸다 */
const SAMPLE_WAIT_MS = 3000

export interface Playback {
  /**
   * 문제 음을 낸다.
   * onOnset에는 문제 음이 실제로 나오는 시각(performance.now 기준 ms)을 알려 준다.
   */
  playQuestion(q: PitchQuestion, onOnset: (at: number) => void): Voice
  /** 정답 공개 뒤 건반을 눌렀을 때 비교용 */
  playNote(midi: number, timbre: Timbre): void
  /** 범위 안의 피아노 샘플을 미리 불러온다 */
  warm(lo: number, hi: number): void
  stopAll(): void
}

export function createPlayback(toolId: string): Playback {
  const piano = createPiano(toolId)
  const sines = new Set<Voice>()

  const sine = (hz: number, duration: number, gainDb: number, when?: number) => {
    const v = playVoice({ toolId, createSource: sineSource(hz), duration, gainDb, when })
    sines.add(v)
    void v.ended.then(() => sines.delete(v))
    return v
  }

  const stopAll = () => {
    piano.stopAll()
    for (const v of sines) v.stop()
    sines.clear()
  }

  return {
    playQuestion(q, onOnset) {
      let stopped = false
      let resolve!: () => void
      const ended = new Promise<void>((r) => (resolve = r))
      const own: Voice[] = []
      let timer: ReturnType<typeof setTimeout> | undefined

      const run = async () => {
        if (q.timbre === 'piano') {
          // 샘플이 없으면 합성음이 나가 음색이 달라지므로 잠깐 기다린다
          await Promise.race([piano.ready([q.midi]), new Promise((r) => setTimeout(r, SAMPLE_WAIT_MS))])
        }
        if (stopped) return
        const ctx = ensureAudio()
        const t = ctx.currentTime + 0.03
        const dur = q.timbre === 'piano' ? PIANO_SEC : SINE_SEC
        if (q.timbre === 'piano') piano.play([q.midi], dur, t)
        else own.push(sine(midiToFreq(q.midi), dur, SINE_DB, t))
        const lead = (t - ctx.currentTime) * 1000
        onOnset(performance.now() + lead)
        timer = setTimeout(resolve, lead + dur * 1000 + 100)
      }
      void run().catch(() => resolve())

      return {
        ended,
        stop() {
          if (stopped) return
          stopped = true
          clearTimeout(timer)
          for (const v of own) v.stop()
          piano.stopAll()
          resolve()
        },
      }
    },
    playNote(midi, timbre) {
      if (timbre === 'piano') piano.play([midi], PIANO_SEC)
      else sine(midiToFreq(midi), SINE_SEC, SINE_DB)
    },
    warm(lo, hi) {
      piano.warm(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i))
    },
    stopAll,
  }
}
