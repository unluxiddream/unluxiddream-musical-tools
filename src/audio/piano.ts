import { ensureAudio, getToolBus, playVoice, type Voice } from './engine'
import { dbToGain } from './gain'

/**
 * 샘플 피아노 (smplr SplendidGrandPiano). 처음 쓸 때 필요한 샘플만 불러오고,
 * 불러오는 동안에는 간단한 합성음으로 대신 낸다. 툴마다 createPiano(툴 id)로 만들어 쓴다.
 */

const BASE_URL = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/audio/piano`
const VELOCITY = 100
const PIANO_BOOST_DB = 10
const VELOCITY_RANGE: [number, number] = [85, 100]

type Smplr = typeof import('smplr')
type Piano = ReturnType<Smplr['SplendidGrandPiano']>

let lib: Promise<Smplr | null> | null = null
let loader: ReturnType<Smplr['SampleLoader']> | null = null
let loaderCtx: AudioContext | null = null
let sampleRoots: number[] = []

/**
 * 샘플 이름에 #이 들어 있다 (MF A#2 = B♭3 등 검은건반 근처 16개 음).
 * 주소에서는 %23으로 바뀌는데, Vite 개발·미리보기 서버(sirv)가 이를 파일로 찾지 못하고 HTML을 돌려줘서
 * 그 음들만 디코딩에 실패해 소리가 나지 않았다. 파일 이름의 #을 s로 바꿔 두고(MF As2.ogg) 요청 주소도 맞춰 바꾼다.
 */
const SHARP_SAFE_STORAGE = {
  fetch(url: string) {
    return fetch(sharpSafeUrl(url))
  },
}

export function sharpSafeUrl(url: string): string {
  return url.replace(/%23|#/g, 's')
}

function loadLib(): Promise<Smplr | null> {
  lib ??= import('smplr').catch(() => null)
  return lib
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

// smplr notesToLoad는 음높이가 정확히 같은 샘플만 받으므로 가장 가까운 샘플 음을 골라 넘긴다
function rootFor(midi: number): number {
  let best = sampleRoots[0]
  for (const r of sampleRoots) if (Math.abs(r - midi) < Math.abs(best - midi)) best = r
  return best
}

export interface PianoPlayer {
  /** 음들을 동시에 낸다. when은 AudioContext 시각 (없으면 바로) */
  play(midis: readonly number[], duration?: number, when?: number): void
  /** 샘플을 미리 불러온다 */
  warm(midis: readonly number[]): void
  /** 샘플이 준비될 때까지 기다린다 (실패해도 끝나면 resolve, 이후 재생은 합성음으로) */
  ready(midis: readonly number[]): Promise<void>
  /** 내고 있거나 예약된 소리를 모두 멈춘다 */
  stopAll(): void
}

export function createPiano(toolId: string): PianoPlayer {
  let out: GainNode | null = null
  let piano: Piano | null = null
  let loadedRoots = new Set<number>()
  let loading: Promise<void> | null = null
  let seq = 0
  const synthVoices = new Set<Voice>()

  const destination = (ctx: AudioContext): GainNode => {
    if (!out || out.context !== ctx) {
      out = ctx.createGain()
      out.gain.value = dbToGain(PIANO_BOOST_DB)
      out.connect(getToolBus(toolId))
    }
    return out
  }

  const covered = (notes: readonly number[]) => sampleRoots.length > 0 && notes.every((n) => loadedRoots.has(rootFor(n)))

  const prepare = (notes: readonly number[]): Promise<void> => {
    if (piano && covered(notes)) return Promise.resolve()
    if (loading) return loading.then(() => prepare(notes))
    loading = (async () => {
      const smplr = await loadLib()
      if (!smplr) return
      if (!sampleRoots.length) {
        const layer = smplr.LAYERS.find((l) => l.name === 'MF')
        sampleRoots = (layer?.samples ?? []).map((x) => Number(x[0])).filter(Number.isFinite).sort((a, b) => a - b)
        if (!sampleRoots.length) return
      }
      const ctx = ensureAudio()
      if (!loader || loaderCtx !== ctx) {
        loader = smplr.SampleLoader(ctx, { storage: SHARP_SAFE_STORAGE })
        loaderCtx = ctx
      }
      const want = [...new Set([...loadedRoots, ...notes.map(rootFor)])]
      const next = smplr.SplendidGrandPiano(ctx, {
        baseUrl: BASE_URL,
        destination: destination(ctx),
        loader,
        notesToLoad: { notes: want, velocityRange: VELOCITY_RANGE },
      })
      await next.load
      piano = next
      loadedRoots = new Set(want)
    })()
      .catch(() => undefined)
      .finally(() => {
        loading = null
      })
    return loading
  }

  const synth = (midis: readonly number[], duration: number, when?: number) => {
    const n = Math.max(1, midis.length)
    for (const midi of midis) {
      const f = midiToFreq(midi)
      const v = playVoice({
        toolId,
        duration,
        when,
        gainDb: -14 - 10 * Math.log10(n),
        fade: 0.01,
        createSource: (ctx) => {
          const osc = ctx.createOscillator()
          const real = new Float32Array([0, 1, 0.45, 0.25, 0.12, 0.06])
          const imag = new Float32Array(real.length)
          osc.setPeriodicWave(ctx.createPeriodicWave(real, imag))
          osc.frequency.value = f
          return osc
        },
      })
      synthVoices.add(v)
      void v.ended.then(() => synthVoices.delete(v))
    }
  }

  return {
    play(midis, duration = 2, when) {
      if (midis.length === 0) return
      if (piano && covered(midis)) {
        const ctx = ensureAudio()
        const t = Math.max(ctx.currentTime + 0.02, when ?? 0)
        for (const m of midis) piano.start({ note: m, velocity: VELOCITY, time: t, duration, stopId: `v${++seq}` })
        return
      }
      synth(midis, Math.min(duration, 1.6), when)
      void prepare(midis)
    },
    warm(midis) {
      void prepare(midis)
    },
    ready(midis) {
      return prepare(midis)
    },
    stopAll() {
      piano?.stop()
      for (const v of synthVoices) v.stop()
      synthVoices.clear()
    },
  }
}
