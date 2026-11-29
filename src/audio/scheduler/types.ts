import type { SoundId } from '../sounds'

export type ClickLevel = 'strong' | 'medium' | 'weak' | 'sub'

export interface Click {
  at: number
  level: ClickLevel
  layer: number
  sound: SoundId
  pan: number
  beat?: number
}

export interface BarInfo {
  duration: number
  clicks: Click[]
  cuts: number[]
  beats: number
  meta?: Readonly<Record<string, unknown>>
}

export interface BarProvider {
  barAt(index: number): BarInfo | null
}

export type ScheduleEvent =
  | { kind: 'cut'; time: number; barIndex: number; cut: number; bar: BarInfo }
  | { kind: 'click'; time: number; barIndex: number; click: Click; bar: BarInfo }
  | { kind: 'end'; time: number; barIndex: number }
