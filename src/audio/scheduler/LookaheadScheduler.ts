import type { BarInfo, BarProvider, Click, ScheduleEvent } from './types'

export interface Booking {
  cancel(): void
}

export interface SchedulerDeps {
  now(): number
  play(click: Click, time: number): Booking
  setTimer(fn: () => void, ms: number): unknown
  clearTimer(id: unknown): void
  isHidden(): boolean
  onVisibilityChange?(fn: () => void): () => void
}

export interface SchedulerOptions {
  interval?: number
  lookahead?: number
  hiddenLookahead?: number
  startDelay?: number
  replanMargin?: number
  lateDrop?: number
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

  private cur: BarRecord | null = null
  private clickIdx = 0
  private cutIdx = 0
  private ended = false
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

  setProvider(provider: BarProvider): void {
    this.provider = provider
    this.replan()
  }

  replan(): void {
    if (!this.running) return
    const now = this.deps.now()
    const margin = now + this.opt.replanMargin
    const point = this.findCut(margin)

    if (!point) {
      const first = this.history[0]
      this.cancelFrom(-Infinity)
      this.resetAt(0, first ? Math.max(first.start, margin) : margin)
      this.tick()
      return
    }

    this.fill(point.time - EPS, now)
    this.cancelFrom(point.time)
    this.history = this.history.filter((r) => r.start < point.time - EPS)

    let index = point.index
    let cutIdx = point.cut
    let bar = this.provider.barAt(index)
    if (bar && cutIdx >= bar.cuts.length) {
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

  takeDue(time: number): ScheduleEvent[] {
    let n = 0
    while (n < this.events.length && this.events[n].time <= time) n++
    return n ? this.events.splice(0, n) : []
  }

  horizon(): number {
    return this.deps.isHidden() ? this.opt.hiddenLookahead : this.opt.lookahead
  }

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

    if (this.booked.length > 64) this.booked = this.booked.filter((b) => b.time > now - 0.5)
    while (this.history.length > 1 && this.history[0].start + this.history[0].bar.duration < now - 0.5) this.history.shift()
  }

  private fill(until: number, now: number): void {
    while (this.cur && !this.ended) {
      const { start, bar, index } = this.cur
      const clickT = this.clickIdx < bar.clicks.length ? start + bar.clicks[this.clickIdx].at : Infinity
      const cutT = this.cutIdx < bar.cuts.length ? start + bar.cuts[this.cutIdx] : Infinity

      if (clickT === Infinity && cutT === Infinity) {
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
    this.events.push(e)
  }

  private cancelFrom(time: number): void {
    const keep: Booked[] = []
    for (const b of this.booked) {
      if (b.time >= time - EPS) b.booking.cancel()
      else keep.push(b)
    }
    this.booked = keep
    this.events = this.events.filter((e) => e.time < time - EPS)
  }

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
