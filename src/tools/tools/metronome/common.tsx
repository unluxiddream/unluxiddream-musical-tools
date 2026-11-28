/**
 * 메트로놈 모드(일반, 폴리리듬)가 함께 쓰는 화면 부품
 */
import type { RefObject } from 'react'
import { Button } from '../../../components/ui/Button'
import { useStrings } from '../../../i18n'
import s from './MetronomeTool.module.css'

export function MessageLine({ message }: { message: { text: string; n: number } | null }) {
  return (
    <p className={s.message} role="status" key={message?.n}>
      {message?.text}
    </p>
  )
}

export function FlashOverlay({ flashRef }: { flashRef: RefObject<HTMLDivElement | null> }) {
  return <div ref={flashRef} className={s.flash} aria-hidden="true" />
}

/** 재생/정지, ×2, ÷2, 탭 */
export function Transport({
  playing,
  onToggle,
  onScale,
  onTap,
}: {
  playing: boolean
  onToggle: () => void
  onScale: (f: 2 | 0.5) => void
  onTap: () => void
}) {
  const t = useStrings().metronome
  return (
    <div className={s.transport}>
      <Button variant="primary" size="lg" icon={playing ? 'stop' : 'play'} className={s.playBtn} onClick={onToggle}>
        {playing ? t.stop : t.play}
      </Button>
      <div className={s.tapGroup}>
        <Button size="lg" onClick={() => onScale(2)} aria-label={t.tap.double}>
          ×2
        </Button>
        <Button size="lg" onClick={() => onScale(0.5)} aria-label={t.tap.half}>
          ÷2
        </Button>
        <Button size="lg" onClick={onTap} aria-label={t.tap.label} className={s.tapBtn}>
          {t.tap.button}
        </Button>
      </div>
    </div>
  )
}
