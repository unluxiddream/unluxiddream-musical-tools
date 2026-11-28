/**
 * 화면 꺼짐 방지 (Screen Wake Lock API).
 * 지원하지 않거나 거부되면 조용히 무시한다. 탭이 숨겨지면 브라우저가 자동으로 해제하므로,
 * 다시 보일 때 요청한다.
 *
 *   const release = keepScreenOn()
 *   ...
 *   release()
 */
interface WakeLockSentinelLike {
  release(): Promise<void>
}
type WakeLockNav = Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } }

export function keepScreenOn(): () => void {
  const nav = navigator as WakeLockNav
  if (!nav.wakeLock) return () => {}
  let sentinel: WakeLockSentinelLike | null = null
  let active = true

  const request = () => {
    if (!active || document.visibilityState !== 'visible') return
    nav
      .wakeLock!.request('screen')
      .then((s) => {
        if (active) sentinel = s
        else void s.release().catch(() => {})
      })
      .catch(() => {
        /* 거부, 미지원: 무시 */
      })
  }
  const onVisible = () => {
    if (document.visibilityState === 'visible') request()
  }

  request()
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    active = false
    document.removeEventListener('visibilitychange', onVisible)
    void sentinel?.release().catch(() => {})
    sentinel = null
  }
}
