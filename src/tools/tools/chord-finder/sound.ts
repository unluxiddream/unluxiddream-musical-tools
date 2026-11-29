import { ensureAudio, getToolBus, playVoice } from '../../../audio/engine'
import { dbToGain } from '../../../audio/gain'
import { midiToFreq } from './sound-util'

const TOOL_ID = 'chord-finder'
const BASE_URL = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/audio/piano`
const VELOCITY = 100
const PIANO_BOOST_DB = 10
let voiceSeq = 0
let pianoOut: GainNode | null = null

function pianoDestination(ctx: AudioContext): GainNode {
  if (!pianoOut || pianoOut.context !== ctx) {
    pianoOut = ctx.createGain()
    pianoOut.gain.value = dbToGain(PIANO_BOOST_DB)
    pianoOut.connect(getToolBus(TOOL_ID))
  }
  return pianoOut
}
const VELOCITY_RANGE: [number, number] = [85, 100]

type Smplr = typeof import('smplr')
type Piano = ReturnType<Smplr['SplendidGrandPiano']>

let lib: Promise<Smplr | null> | null = null
let loader: ReturnType<Smplr['SampleLoader']> | null = null
let piano: Piano | null = null
let loadedRoots = new Set<number>()
let sampleRoots: number[] = []

// smplr notesToLoad는 음높이가 정확히 같은 샘플만 받으므로 가장 가까운 샘플 음을 골라 넘긴다
function rootFor(midi: number): number {
  let best = sampleRoots[0]
  for (const r of sampleRoots) if (Math.abs(r - midi) < Math.abs(best - midi)) best = r
  return best
}
let loading: Promise<void> | null = null

function loadLib(): Promise<Smplr | null> {
  lib ??= import('smplr').catch(() => null)
  return lib
}

function covered(notes: number[]): boolean {
  return sampleRoots.length > 0 && notes.every((n) => loadedRoots.has(rootFor(n)))
}

function preparePiano(notes: number[]): Promise<void> {
  if (piano && covered(notes)) return Promise.resolve()
  if (loading) return loading.then(() => preparePiano(notes))
  loading = (async () => {
    const smplr = await loadLib()
    if (!smplr) return
    if (!sampleRoots.length) {
      const layer = smplr.LAYERS.find((l) => l.name === 'MF')
      sampleRoots = (layer?.samples ?? []).map((x) => Number(x[0])).filter(Number.isFinite).sort((a, b) => a - b)
      if (!sampleRoots.length) return
    }
    const ctx = ensureAudio()
    loader ??= smplr.SampleLoader(ctx)
    const want = [...new Set([...loadedRoots, ...notes.map(rootFor)])]
    const next = smplr.SplendidGrandPiano(ctx, {
      baseUrl: BASE_URL,
      destination: pianoDestination(ctx),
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

function synth(midis: number[], duration: number) {
  const n = Math.max(1, midis.length)
  for (const midi of midis) {
    const f = midiToFreq(midi)
    playVoice({
      toolId: TOOL_ID,
      duration,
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
  }
}

export function playNotes(midis: number[], duration = 2): void {
  if (midis.length === 0) return
  if (piano && covered(midis)) {
    const ctx = ensureAudio()
    const t = ctx.currentTime + 0.02
    for (const m of midis) piano.start({ note: m, velocity: VELOCITY, time: t, duration, stopId: `v${++voiceSeq}` })
    return
  }
  synth(midis, Math.min(duration, 1.6))
  void preparePiano(midis)
}

export function warmPiano(midis: number[]): void {
  void preparePiano(midis)
}
