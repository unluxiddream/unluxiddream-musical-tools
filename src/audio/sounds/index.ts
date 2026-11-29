import { dbToGain } from '../gain'
import type { Booking } from '../scheduler/LookaheadScheduler'
import type { ClickLevel } from '../scheduler/types'
import { levelRatio, SYNTHS } from './synth'
import type { SampleSound, SoundDef } from './types'

export type { SoundDef } from './types'

export const SOUNDS = [
  { id: 'woodblock', def: SYNTHS.woodblock },
  { id: 'clave', def: SYNTHS.clave },
  { id: 'beep', def: SYNTHS.beep },
  { id: 'rimshot', def: SYNTHS.rimshot },
  { id: 'hihat', def: SYNTHS.hihat },
] as const satisfies readonly { id: string; def: SoundDef }[]

export type SoundId = (typeof SOUNDS)[number]['id']
export const DEFAULT_SOUND: SoundId = 'woodblock'

export function isSoundId(v: unknown): v is SoundId {
  return SOUNDS.some((s) => s.id === v)
}

export function getSound(id: SoundId): SoundDef {
  return (SOUNDS.find((s) => s.id === id) ?? SOUNDS[0]).def
}

const buffers = new Map<string, AudioBuffer>()
const loading = new Map<string, Promise<void>>()

function sampleUrl(def: SampleSound, level: ClickLevel): string {
  return def.levels?.[level] ?? def.url
}

export function prepareSound(def: SoundDef, ctx: BaseAudioContext): Promise<void> {
  if (def.kind !== 'sample') return Promise.resolve()
  const urls = new Set([def.url, ...Object.values(def.levels ?? {})])
  return Promise.all(
    [...urls].map((url) => {
      if (buffers.has(url)) return Promise.resolve()
      let p = loading.get(url)
      if (!p) {
        p = fetch(url)
          .then((r) => r.arrayBuffer())
          .then((a) => ctx.decodeAudioData(a))
          .then((b) => void buffers.set(url, b))
          .catch(() => undefined)
        loading.set(url, p)
      }
      return p
    }),
  ).then(() => undefined)
}

export interface PlayClickOptions {
  ctx: BaseAudioContext
  def: SoundDef
  time: number
  level: ClickLevel
  gain: number
  pan: number
  out: AudioNode
}

export function playClick({ ctx, def, time, level, gain, pan, out }: PlayClickOptions): Booking {
  const g = ctx.createGain()
  g.gain.value = gain
  let tail: AudioNode = g
  if (pan !== 0) {
    const p = ctx.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, pan))
    g.connect(p)
    tail = p
  }
  tail.connect(out)

  let sources: AudioScheduledSourceNode[] = []
  if (def.kind === 'synth') {
    sources = def.play(ctx, time, level, g)
  } else {
    const url = sampleUrl(def, level)
    const buf = buffers.get(url)
    if (buf) {
      const s = ctx.createBufferSource()
      s.buffer = buf
      if (!def.levels?.[level]) s.playbackRate.value = levelRatio(level)
      g.gain.value = gain * dbToGain(def.trimDb ?? 0)
      s.connect(g)
      s.start(time)
      sources = [s]
    }
  }

  const cleanup = () => {
    try {
      tail.disconnect()
      g.disconnect()
    } catch {
      /* 이미 끊김 */
    }
  }
  let left = sources.length
  if (left === 0) cleanup()
  for (const s of sources) {
    s.onended = () => {
      if (--left === 0) cleanup()
    }
  }

  return {
    cancel() {
      g.gain.cancelScheduledValues(0)
      g.gain.setValueAtTime(0, ctx.currentTime)
      for (const s of sources) {
        try {
          s.stop()
        } catch {
          /* 이미 멈춤 */
        }
      }
    },
  }
}
