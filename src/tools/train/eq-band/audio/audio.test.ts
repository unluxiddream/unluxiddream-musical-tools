import { OfflineAudioContext } from 'node-web-audio-api'
import { describe, expect, it } from 'vitest'
import { gainToDb } from '../../../../audio/gain'
import { seededRng } from '../../../../lib/random'
import { measure, preparePink } from '../../loudness-diff/audio/source'
import type { Side } from '../../loudness-diff/logic/questions'
import type { Bell } from '../logic/eq'
import { createEqPlayer } from './player'

const SR = 48000
const SECONDS = 3

/** 핑크노이즈를 한쪽(A 또는 D)으로 렌더한다. 시작 페이드를 피해 0.5초 뒤부터 잰다 */
async function render(bell: Bell, side: Side) {
  const ctx = new OfflineAudioContext(1, SR * SECONDS, SR)
  const source = preparePink(ctx as unknown as BaseAudioContext, seededRng(7), 10)
  const p = createEqPlayer({ ctx: ctx as unknown as BaseAudioContext, destination: ctx.destination as unknown as AudioNode, source, fade: 0.015, offset: 0 })
  p.load(bell, 0)
  p.play(0)
  if (side === 'D') p.setSide('D', 0.05)
  const out = await ctx.startRendering()
  return measure(out.getChannelData(0).subarray(SR / 2))
}

describe('EQ 비교 재생', () => {
  const cases: Bell[] = [
    { freq: 1000, gainDb: 12, q: 1 },
    { freq: 150, gainDb: 12, q: 2.8 },
    { freq: 6000, gainDb: 9, q: 2 },
    { freq: 400, gainDb: -12, q: 1 },
    { freq: 3000, gainDb: -6, q: 1.4 },
  ]

  for (const bell of cases) {
    it(`적용(D)과 원본(A)의 평균 음량이 같다: ${bell.freq} Hz ${bell.gainDb} dB Q ${bell.q}`, async () => {
      const a = await render(bell, 'A')
      const d = await render(bell, 'D')
      expect(Math.abs(gainToDb(d.rms / a.rms))).toBeLessThan(0.3)
      // 보정 뒤에도 피크가 리미터 임계값(−3 dBFS)보다 충분히 낮다
      expect(gainToDb(d.peak)).toBeLessThan(-6)
    })
  }
})
