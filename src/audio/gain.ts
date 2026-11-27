/** 오디오 레벨 계산 (순수 함수, 테스트 대상) */

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20)
}

export function gainToDb(gain: number): number {
  return 20 * Math.log10(gain)
}

/** 볼륨 슬라이더(0~1)의 바닥값. 0은 완전 무음이고, 그 위는 이 값부터 0dB까지 dB에 선형으로 매핑한다. */
export const VOLUME_FLOOR_DB = -40

/**
 * 볼륨 슬라이더 위치를 마스터 이득으로 바꾼다.
 * 사람의 귀는 음량을 로그로 느끼므로, 슬라이더를 dB에 선형으로 매핑해야 손에 자연스럽다.
 */
export function volumeToGain(volume: number, muted = false): number {
  if (muted || volume <= 0) return 0
  const v = Math.min(1, volume)
  return dbToGain(VOLUME_FLOOR_DB * (1 - v))
}

export function volumeToDb(volume: number): number {
  if (volume <= 0) return -Infinity
  return VOLUME_FLOOR_DB * (1 - Math.min(1, volume))
}
