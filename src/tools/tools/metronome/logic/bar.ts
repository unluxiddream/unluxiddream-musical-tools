/**
 * 일반 메트로놈의 마디 만들기 (순수 함수, 테스트 대상)
 *
 * 설정 → BarInfo(마디 길이 + 클릭 목록). 엔진은 이 결과를 시각에 맞춰 예약만 한다.
 */
import type { BarInfo, Click, ClickLevel } from '../../../../audio/scheduler/types'
import type { SoundId } from '../../../../audio/sounds'
import { beatQuarters, beatsPerBar, effectiveUnit, isCompound, type AccentLevel, type ClickUnit, type Meter } from './meter'

/** 세분: 한 박을 몇 개로 나눌지 (1 = 없음) */
export type Subdivision = 1 | 2 | 3 | 4 | 6

export const SWING_MIN = 50
export const SWING_MAX = 75

/** 클릭 간격이 이보다 짧아지는 세분은 쓸 수 없다 */
export const MIN_CLICK_GAP_SEC = 0.06

/**
 * 클릭 단위에 맞는 세분 선택지.
 * 단순박자(그리고 3의 배수가 아닌 8분 박자): 없음, 2, 3, 4분할
 * 복합박자 큰 박: 없음, 3, 6분할 / 복합박자 분모 음표마다: 없음, 2분할
 */
export function subdivisionOptions(m: Meter, unit: ClickUnit): readonly Subdivision[] {
  if (!isCompound(m)) return [1, 2, 3, 4]
  return effectiveUnit(m, unit) === 'big' ? [1, 3, 6] : [1, 2]
}

/** 한 박의 길이(초) */
export function beatSeconds(quarterBpm: number, m: Meter, unit: ClickUnit): number {
  return (60 / quarterBpm) * beatQuarters(m, unit)
}

/** 이 템포에서 세분을 쓸 수 있는지 (세분 간격 60ms 이상) */
export function subdivisionAllowed(sub: Subdivision, beatSec: number): boolean {
  return sub === 1 || beatSec / sub >= MIN_CLICK_GAP_SEC - 1e-9
}

/** 스윙은 2분할일 때만 */
export function swingActive(sub: Subdivision): boolean {
  return sub === 2
}

export function clampSwing(v: number): number {
  if (!Number.isFinite(v)) return SWING_MIN
  return Math.min(SWING_MAX, Math.max(SWING_MIN, Math.round(v)))
}

/**
 * 한 박 안의 클릭 위치 (박 길이에 대한 비율 0~1).
 * 스윙(2분할만): 두 번째 클릭이 swing% 지점. 50 = 스트레이트, 66.7 ≈ 셋잇단, 75 = 점8분+16분
 */
export function subdivisionOffsets(sub: Subdivision, swing = SWING_MIN): number[] {
  if (sub === 2) return [0, clampSwing(swing) / 100]
  return Array.from({ length: sub }, (_, i) => i / sub)
}

export interface BasicBarInput {
  quarterBpm: number
  meter: Meter
  unit: ClickUnit
  accents: readonly AccentLevel[]
  sub: Subdivision
  swing: number
  sound: SoundId
}

const LEVEL: Record<Exclude<AccentLevel, 'mute'>, ClickLevel> = { strong: 'strong', medium: 'medium', weak: 'weak' }

/**
 * 일반 메트로놈 한 마디.
 * - 무음 박은 그 박의 세분 클릭도 내지 않는다.
 * - 쓸 수 없는 세분(60ms 미만)은 없음으로 처리한다.
 * - 변경 지점(cuts)은 각 박의 시작.
 */
export function buildBasicBar(input: BasicBarInput): BarInfo {
  const { meter, unit, sound } = input
  const beats = beatsPerBar(meter, unit)
  const beatSec = beatSeconds(input.quarterBpm, meter, unit)
  const sub = subdivisionOptions(meter, unit).includes(input.sub) && subdivisionAllowed(input.sub, beatSec) ? input.sub : 1
  const offsets = subdivisionOffsets(sub, swingActive(sub) ? input.swing : SWING_MIN)

  const clicks: Click[] = []
  const cuts: number[] = []
  for (let b = 0; b < beats; b++) {
    const start = b * beatSec
    cuts.push(start)
    const level = input.accents[b] ?? 'weak'
    if (level === 'mute') continue
    offsets.forEach((o, i) => {
      clicks.push({
        at: start + o * beatSec,
        level: i === 0 ? LEVEL[level] : 'sub',
        layer: 0,
        sound,
        pan: 0,
        beat: b,
      })
    })
  }
  return { duration: beats * beatSec, clicks, cuts, beats }
}
