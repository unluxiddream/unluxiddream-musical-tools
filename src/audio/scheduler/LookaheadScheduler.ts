import type { BarInfo, BarProvider, Click, ScheduleEvent } from './types'

/**
 * lookahead 스케줄러.
 *
 * setInterval로 직접 소리를 내지 않는다. 짧은 주기(25ms) 타이머가 "앞으로 lookahead 안에 울릴 클릭"을
 * 오디오 시계(AudioContext.currentTime) 기준의 정확한 시각에 예약한다. 타이머가 조금 늦어도 소리는 제때 난다.
 *
 * - 탭이 숨겨지면 브라우저가 타이머를 느리게 만들므로, 예약 범위를 hiddenLookahead(1.5초)로 늘린다.
 * - 재생 중 설정이 바뀌면 replan(): "지금 + 여유" 이후의 첫 변경 지점(박 시작)을 기준점으로,
 *   그 뒤에 이미 예약한 클릭을 취소하고 새 마디를 이어 붙인다. 박이 튀거나 겹치지 않는다.
 *
 * 오디오 의존성은 deps로 주입한다 (테스트에서는 가짜 시계와 가짜 재생 함수를 쓴다).
 */

export interface Booking {
  /** 아직 울리지 않은 예약 클릭을 취소한다 */
  cancel(): void
}

export interface SchedulerDeps {
  /** 오디오 시계(초) */
  now(): number
  /** time(오디오 시계)에 클릭을 예약한다 */
  play(click: Click, time: number): Booking
  setTimer(fn: () => void, ms: number): unknown
  clearTimer(id: unknown): void
  isHidden(): boolean
  /** 화면 숨김 상태가 바뀔 때 fn을 부르도록 구독하고, 해제 함수를 돌려준다 */
  onVisibilityChange?(fn: () => void): () => void
}

export interface SchedulerOptions {
  /** 타이머 주기(ms) */
  interval?: number
  /** 보이는 동안의 예약 범위(초) */
  lookahead?: number
  /** 숨겨진 동안의 예약 범위(초) */
  hiddenLookahead?: number
  /** 재생 시작까지의 여유(초) */
  startDelay?: number
  /** replan 기준점을 지금보다 최소 이만큼 뒤로 잡는다(초) */
  replanMargin?: number
  /** 이보다 늦은 클릭은 내지 않고 건너뛴다(초). 탭이 잠시 멈췄다 돌아왔을 때 몰아서 울리지 않도록 */
  lateDrop?: number
  /** 예약할 때마다 호출 (개발 모드 타이밍 디버그용). headroom = 예약 시각 - 현재 시각 */
  onBook?: (info: { time: number; headroom: number; dropped: boolean }) => void
  onTick?: (now: number) => void
}

interface BarRecord {
  index: number
  start: number
  bar: BarInfo
}

interface Booked {
  time: number
  booking: Booking
}

const EPS = 1e-6

export class LookaheadScheduler {
  private readonly deps: SchedulerDeps
  private readonly opt: Required<Omit<SchedulerOptions, 'onBook' | 'onTick'>> & Pick<SchedulerOptions, 'onBook' | 'onTick'>
  private provider: BarProvider
  private timer: unknown = null
  private unsubscribeVisibility: (() => void) | null = null

  /** 지금 예약 중인 마디 */
  private cur: BarRecord | null = null
  private clickIdx = 0
  private cutIdx = 0
  private ended = false
  /** 최근에 예약한 마디들 (replan 때 기준점을 찾기 위해) */
  private history: BarRecord[] = []
  private booked: Booked[] = []
  private events: ScheduleEvent[] = []

  constructor(provider: BarProvider, deps: SchedulerDeps, options: SchedulerOptions = {}) {
    this.provider = provider
    this.deps = deps
    this.opt = {
      interval: 25,
      lookahead: 0.1,
      hiddenLookahead: 1.5,
      startDelay: 0.06,
      replanMargin: 0.03,
      lateDrop: 0.02,
      ...options,
    }
  }

  get running(): boolean {
    return this.timer !== null
  }

  start(): void {
    if (this.running) return
    this.resetAt(0, this.deps.now() + this.opt.startDelay)
    this.timer = this.deps.setTimer(() => this.tick(), this.opt.interval)
    // 숨겨지는 순간 바로 예약 범위를 늘린다 (다음 타이머까지 기다리지 않음)
    this.unsubscribeVisibility = this.deps.onVisibilityChange?.(() => this.tick()) ?? null
    this.tick()
  }

  stop(): void {
    if (this.timer !== null) this.deps.clearTimer(this.timer)
    this.timer = null
    this.unsubscribeVisibility?.()
    this.unsubscribeVisibility = null
    const now = this.deps.now()
    for (const b of this.booked) if (b.time > now) b.booking.cancel()
    this.booked = []
    this.events = []
    this.history = []
    this.cur = null
  }

  /** 공급자를 바꾸고 다시 계획한다 (예: 일반 → 다른 공급자). 보통은 같은 공급자로 replan()만 부른다 */
  setProvider(provider: BarProvider): void {
    this.provider = provider
    this.replan()
  }

  /**
   * 설정이 바뀌었을 때 호출. 다음 변경 지점(박 시작)부터 새 설정을 적용한다.
   * 기준점 이전의 클릭은 기존 설정 그대로 울린다: 이미 예약된 것은 두고,
   * 아직 예약 범위 밖이라 예약하지 않은 것(예: 느린 템포의 세분 클릭)도 먼저 채워 예약한다.
   */
  replan(): void {
    if (!this.running) return
    const now = this.deps.now()
    const margin = now + this.opt.replanMargin
    const point = this.findCut(margin)

    if (!point) {
      // 아직 첫 박 전: 처음부터 다시
      const first = this.history[0]
      this.cancelFrom(-Infinity)
      this.resetAt(0, first ? Math.max(first.start, margin) : margin)
      this.tick()
      return
    }

    // 기준점 직전까지는 기존 계획대로 채운다 (빠지는 클릭이 없도록)
    this.fill(point.time - EPS, now)
    this.cancelFrom(point.time)
    this.history = this.history.filter((r) => r.start < point.time - EPS)

    let index = point.index
    let cutIdx = point.cut
    let bar = this.provider.barAt(index)
    if (bar && cutIdx >= bar.cuts.length) {
      // 박 수가 줄어 그 박이 없다: 기준점에서 새 마디를 시작
      index += 1
      cutIdx = 0
      bar = this.provider.barAt(index)
    }
    if (!bar) {
      this.finish(point.time, index)
      return
    }
    const start = point.time - bar.cuts[cutIdx]
    this.cur = { index, start, bar }
    this.history.push(this.cur)
    this.cutIdx = cutIdx
    const from = bar.cuts[cutIdx] - EPS
    this.clickIdx = bar.clicks.findIndex((c) => c.at >= from)
    if (this.clickIdx < 0) this.clickIdx = bar.clicks.length
    this.ended = false
    this.tick()
  }

  /** time(오디오 시계) 이전에 울릴 화면 이벤트를 꺼낸다 */
  takeDue(time: number): ScheduleEvent[] {
    let n = 0
    while (n < this.events.length && this.events[n].time <= time) n++
    return n ? this.events.splice(0, n) : []
  }

  /** 테스트, 디버그용: 지금 예약 범위 */
  horizon(): number {
    return this.deps.isHidden() ? this.opt.hiddenLookahead : this.opt.lookahead
  }

  // ── 내부 ─────────────────────────────────────────

  private resetAt(index: number, start: number): void {
    this.history = []
    this.ended = false
    const bar = this.provider.barAt(index)
    if (!bar) {
      this.cur = null
      this.ended = true
      return
    }
    this.cur = { index, start, bar }
    this.history.push(this.cur)
    this.clickIdx = 0
    this.cutIdx = 0
  }

  private tick(): void {
    if (!this.running) return
    const now = this.deps.now()
    this.opt.onTick?.(now)
    this.fill(now + this.horizon(), now)

    // 이미 울린 예약과 지나간 마디는 정리 (지금 마디는 남긴다)
    if (this.booked.length > 64) this.booked = this.booked.filter((b) => b.time > now - 0.5)
    while (this.history.length > 1 && this.history[0].start + this.history[0].bar.duration < now - 0.5) this.history.shift()
  }

  /** until(오디오 시계)까지의 클릭과 박 표시를 예약한다 */
  private fill(until: number, now: number): void {
    while (this.cur && !this.ended) {
      const { start, bar, index } = this.cur
      const clickT = this.clickIdx < bar.clicks.length ? start + bar.clicks[this.clickIdx].at : Infinity
      const cutT = this.cutIdx < bar.cuts.length ? start + bar.cuts[this.cutIdx] : Infinity

      if (clickT === Infinity && cutT === Infinity) {
        // 다음 마디
        const nextStart = start + bar.duration
        if (nextStart > until) break
        const next = this.provider.barAt(index + 1)
        if (!next) {
          this.finish(nextStart, index + 1)
          break
        }
        this.cur = { index: index + 1, start: nextStart, bar: next }
        this.history.push(this.cur)
        this.clickIdx = 0
        this.cutIdx = 0
        continue
      }

      // 같은 시각이면 박 표시(cut)를 먼저
      if (cutT <= clickT) {
        if (cutT > until) break
        this.pushEvent({ kind: 'cut', time: cutT, barIndex: index, cut: this.cutIdx, bar })
        this.cutIdx++
      } else {
        if (clickT > until) break
        const click = bar.clicks[this.clickIdx]
        const headroom = clickT - now
        const dropped = headroom < -this.opt.lateDrop
        if (!dropped) {
          this.booked.push({ time: clickT, booking: this.deps.play(click, clickT) })
          this.pushEvent({ kind: 'click', time: clickT, barIndex: index, click, bar })
        }
        this.opt.onBook?.({ time: clickT, headroom, dropped })
        this.clickIdx++
      }
    }
  }

  private finish(time: number, barIndex: number): void {
    this.ended = true
    this.cur = null
    this.pushEvent({ kind: 'end', time, barIndex })
  }

  private pushEvent(e: ScheduleEvent): void {
    // 시간 순서는 tick 안에서 보장된다
    this.events.push(e)
  }

  /** time 이후(포함)에 예약된 클릭과 화면 이벤트를 취소한다 */
  private cancelFrom(time: number): void {
    const keep: Booked[] = []
    for (const b of this.booked) {
      if (b.time >= time - EPS) b.booking.cancel()
      else keep.push(b)
    }
    this.booked = keep
    this.events = this.events.filter((e) => e.time < time - EPS)
  }

  /** time 이후의 첫 변경 지점 (마디 index, 그 마디의 cut 번호, 시각) */
  private findCut(time: number): { index: number; cut: number; time: number } | null {
    for (const r of this.history) {
      if (time >= r.start + r.bar.duration - EPS) continue
      if (time < r.start - EPS) return { index: r.index, cut: 0, time: r.start }
      const cut = r.bar.cuts.findIndex((c) => r.start + c >= time - EPS)
      if (cut >= 0) return { index: r.index, cut, time: r.start + r.bar.cuts[cut] }
      return { index: r.index + 1, cut: 0, time: r.start + r.bar.duration }
    }
    const last = this.history[this.history.length - 1]
    if (last && time >= last.start) return { index: last.index + 1, cut: 0, time: Math.max(time, last.start + last.bar.duration) }
    return null
  }
}
