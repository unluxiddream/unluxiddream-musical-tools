import { ensureAudio, type Voice } from '../../../../audio/engine'
import { createPiano } from '../../../../audio/piano'

/** 화음을 동시에 울리는 길이 */
export const CHORD_SEC = 2
/** 아르페지오: 낮은 음부터 이 간격으로 */
export const ARP_STEP_SEC = 0.4
/** 아르페지오 각 음 길이 */
export const ARP_NOTE_SEC = 1.5
/** 정답 공개 뒤 건반을 눌렀을 때 */
export const NOTE_SEC = 1.5
/** 피아노 샘플을 기다리는 최대 시간. 넘으면 합성음으로 낸다 */
const SAMPLE_WAIT_MS = 3000

/** 재생에 필요한 것: 실제로 낼 음 (낮은 음부터). 음정·코드 듣기도 같이 쓴다 */
export interface Sounding {
  midis: readonly number[]
}

export interface PolyPlayback {
  /** 문제 화음을 동시에 낸다. onOnset에는 소리가 실제로 나오는 시각(performance.now 기준 ms) */
  playChord(q: Sounding, onOnset: (at: number) => void): Voice
  /** 정답 공개 뒤: 낮은 음부터 하나씩 */
  playArpeggio(q: Sounding): void
  /** 정답 공개 뒤 건반을 눌렀을 때 비교용 */
  playNote(midi: number): void
  /** 여러 음을 동시에 (정답 공개 뒤 비교용). 앞 소리는 끊는다 */
  playNotes(midis: readonly number[], sec?: number): void
  /** 범위 안의 피아노 샘플을 미리 불러온다 */
  warm(lo: number, hi: number): void
  stopAll(): void
}

export function createPolyPlayback(toolId: string): PolyPlayback {
  const piano = createPiano(toolId)

  /** 샘플이 없으면 합성음이 나가 음색이 달라지므로 잠깐 기다린다 */
  const waitSamples = (midis: readonly number[]) => Promise.race([piano.ready(midis), new Promise((r) => setTimeout(r, SAMPLE_WAIT_MS))])

  return {
    playChord(q, onOnset) {
      let stopped = false
      let resolve!: () => void
      const ended = new Promise<void>((r) => (resolve = r))
      let timer: ReturnType<typeof setTimeout> | undefined

      const run = async () => {
        await waitSamples(q.midis)
        if (stopped) return
        const ctx = ensureAudio()
        const t = ctx.currentTime + 0.03
        piano.play(q.midis, CHORD_SEC, t)
        const lead = (t - ctx.currentTime) * 1000
        onOnset(performance.now() + lead)
        timer = setTimeout(resolve, lead + CHORD_SEC * 1000 + 100)
      }
      void run().catch(() => resolve())

      return {
        ended,
        stop() {
          if (stopped) return
          stopped = true
          clearTimeout(timer)
          piano.stopAll()
          resolve()
        },
      }
    },
    playArpeggio(q) {
      piano.stopAll()
      void waitSamples(q.midis).then(() => {
        const t = ensureAudio().currentTime + 0.03
        q.midis.forEach((m, i) => piano.play([m], ARP_NOTE_SEC, t + i * ARP_STEP_SEC))
      })
    },
    playNote(midi) {
      piano.play([midi], NOTE_SEC)
    },
    playNotes(midis, sec = CHORD_SEC) {
      piano.stopAll()
      void waitSamples(midis).then(() => piano.play(midis, sec, ensureAudio().currentTime + 0.03))
    },
    warm(lo, hi) {
      piano.warm(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i))
    },
    stopAll: () => piano.stopAll(),
  }
}
