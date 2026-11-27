/** 0 이상 1 미만의 난수를 돌려주는 함수. 테스트에서 고정값을 주입하기 위해 분리했다. */
export type Rng = () => number

export const defaultRng: Rng = Math.random

/** [min, max] 균등 실수 */
export function uniform(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng()
}

/** [min, max] 균등 정수 (양 끝 포함) */
export function randomInt(rng: Rng, min: number, max: number): number {
  return Math.min(max, Math.floor(min + (max - min + 1) * rng()))
}

/** 시드 고정 난수 (mulberry32). 테스트용. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
