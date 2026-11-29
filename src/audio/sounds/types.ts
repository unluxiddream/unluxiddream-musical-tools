import type { ClickLevel } from '../scheduler/types'

export interface SynthSound {
  kind: 'synth'
  play(ctx: BaseAudioContext, time: number, level: ClickLevel, out: AudioNode): AudioScheduledSourceNode[]
}

export interface SampleSound {
  kind: 'sample'
  url: string
  levels?: Partial<Record<ClickLevel, string>>
  trimDb?: number
}

export type SoundDef = SynthSound | SampleSound
