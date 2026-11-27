import { useId, type CSSProperties } from 'react'
import { volumeToDb } from '../../audio/gain'
import { useStrings } from '../../i18n'
import { updateSettings, useSettings } from '../../lib/settings'
import { Button } from '../ui/Button'
import s from './VolumeControl.module.css'

/** 마스터 볼륨. 값은 설정에 저장되고 오디오 엔진의 마스터 gain에 바로 반영된다. */
export function VolumeControl({ showValue = false }: { showValue?: boolean }) {
  const strings = useStrings()
  const { volume, muted } = useSettings()
  const id = useId()
  const pct = Math.round(volume * 100)
  const db = volumeToDb(volume)
  const effectiveMuted = muted || volume === 0

  return (
    <div className={s.wrap}>
      <Button
        variant="ctrl"
        iconOnly
        icon={effectiveMuted ? 'mute' : 'volume'}
        aria-pressed={muted}
        title={muted ? strings.volume.unmute : strings.volume.mute}
        onClick={() => updateSettings({ muted: !muted })}
      >
        {muted ? strings.volume.unmute : strings.volume.mute}
      </Button>
      <label htmlFor={id} className="visually-hidden">
        {strings.volume.label}
      </label>
      <input
        id={id}
        className={s.range}
        type="range"
        min={0}
        max={100}
        step={1}
        value={pct}
        aria-valuetext={effectiveMuted ? strings.volume.mute : `${pct}% (${db.toFixed(0)} dB)`}
        onChange={(e) => updateSettings({ volume: Number(e.target.value) / 100, muted: false })}
        style={{ '--fill': `${pct}%` } as CSSProperties}
        data-muted={effectiveMuted || undefined}
      />
      {showValue && (
        <span className={`${s.value} tnum`} aria-hidden="true">
          {effectiveMuted ? '—' : `${db.toFixed(0)} dB`}
        </span>
      )}
    </div>
  )
}
