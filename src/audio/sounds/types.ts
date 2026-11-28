import type { ClickLevel } from '../scheduler/types'

/**
 * 클릭 소리 정의. 합성 함수 또는 샘플 파일 둘 다 받는다.
 * 1차에는 모두 합성이고, 나중에 녹음된 샘플로 바꿀 때는 같은 id로 kind: 'sample' 정의를 넣으면 된다.
 */
export interface SynthSound {
  kind: 'synth'
  /**
   * time(오디오 시계)에 level의 소리를 out에 연결해 예약하고, 만든 소스 노드를 돌려준다.
   * 피크는 약 0.5(-6dBFS) 이하로 맞춘다 (리미터에 눌리지 않도록).
   */
  play(ctx: BaseAudioContext, time: number, level: ClickLevel, out: AudioNode): AudioScheduledSourceNode[]
}

export interface SampleSound {
  kind: 'sample'
  /** 기본 파일. 레벨별 파일이 없으면 이 파일의 재생 속도로 음높이를 바꾼다 */
  url: string
  levels?: Partial<Record<ClickLevel, string>>
  /** 파일 레벨 보정(dB) */
  trimDb?: number
}

export type SoundDef = SynthSound | SampleSound
