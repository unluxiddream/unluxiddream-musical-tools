export function dbToGain(db: number): number {
  return Math.pow(10, db / 20)
}

export function gainToDb(gain: number): number {
  return 20 * Math.log10(gain)
}

export const VOLUME_FLOOR_DB = -40

export function volumeToGain(volume: number, muted = false): number {
  if (muted || volume <= 0) return 0
  const v = Math.min(1, volume)
  return dbToGain(VOLUME_FLOOR_DB * (1 - v))
}

export function volumeToDb(volume: number): number {
  if (volume <= 0) return -Infinity
  return VOLUME_FLOOR_DB * (1 - Math.min(1, volume))
}
