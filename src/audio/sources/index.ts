import { pinkNoiseSource } from './pinkNoise'

/**
 * 패닝 훈련 등에서 고를 수 있는 모노 소스 목록.
 * 나중에 루프 음원을 추가하려면 여기에 항목을 더하면 된다.
 * (예: { id: 'drums', create: loopFileSource('/audio/drums.ogg') } — fetch + decodeAudioData로 버퍼를 만들어 캐시)
 */
export type MonoSourceId = 'pink'

export interface MonoSource {
  id: MonoSourceId
  create: () => (ctx: AudioContext) => AudioScheduledSourceNode
  /** 소스 고유의 레벨 보정(dB) */
  trimDb: number
}

export const MONO_SOURCES: readonly MonoSource[] = [{ id: 'pink', create: pinkNoiseSource, trimDb: 0 }]

export function getMonoSource(id: MonoSourceId): MonoSource {
  return MONO_SOURCES.find((s) => s.id === id) ?? MONO_SOURCES[0]
}
