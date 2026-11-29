import { pinkNoiseSource } from './pinkNoise'

export type MonoSourceId = 'pink'

export interface MonoSource {
  id: MonoSourceId
  create: () => (ctx: AudioContext) => AudioScheduledSourceNode
  trimDb: number
}

export const MONO_SOURCES: readonly MonoSource[] = [{ id: 'pink', create: pinkNoiseSource, trimDb: 0 }]

export function getMonoSource(id: MonoSourceId): MonoSource {
  return MONO_SOURCES.find((s) => s.id === id) ?? MONO_SOURCES[0]
}
