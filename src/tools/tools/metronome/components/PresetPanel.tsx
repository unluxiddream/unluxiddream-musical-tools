import { useId, useState } from 'react'
import { Button } from '../../../../components/ui/Button'
import { fmt, useStrings } from '../../../../i18n'
import { readJSON, writeJSON } from '../../../../lib/storage'
import { PRESET_MAX, PRESET_NAME_MAX, sanitizePresets, savePreset, type UserPreset } from '../logic/settings'
import s from '../MetronomeTool.module.css'
import { Section } from './Panels'

interface Props<T> {
  /** 저장소 키 (모드마다 따로) */
  storageKey: string
  /** 저장된 설정 검증 */
  sanitize: (v: unknown) => T
  settings: T
  onLoad: (settings: T) => void
  /** 결과 안내 (화면의 안내 줄에 표시) */
  onMessage: (msg: string) => void
}

/** 내 프리셋: 현재 설정에 이름을 붙여 저장, 불러오기, 삭제 (localStorage) */
export function PresetPanel<T>({ storageKey, sanitize, settings, onLoad, onMessage }: Props<T>) {
  const t = useStrings().metronome.presets
  const [presets, setPresets] = useState<UserPreset<T>[]>(() => sanitizePresets(readJSON<unknown>(storageKey, []), sanitize))
  const [name, setName] = useState('')
  const [confirmOverwrite, setConfirmOverwrite] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errId = useId()

  const persist = (next: UserPreset<T>[]): boolean => {
    if (!writeJSON(storageKey, next)) {
      setError(t.storageFail)
      return false
    }
    setPresets(next)
    return true
  }

  const save = (overwrite: boolean) => {
    const r = savePreset(presets, name, settings, overwrite)
    if (!r.ok) {
      if (r.reason === 'exists') {
        setConfirmOverwrite(true)
        setError(null)
      } else {
        setError(r.reason === 'empty' ? t.emptyName : fmt(t.full, { max: PRESET_MAX }))
      }
      return
    }
    setConfirmOverwrite(false)
    if (persist(r.presets)) {
      setError(null)
      onMessage(fmt(t.saved, { name: name.trim() }))
      setName('')
    }
  }

  const remove = (n: string) => {
    if (confirmRemove !== n) {
      setConfirmRemove(n)
      return
    }
    setConfirmRemove(null)
    if (persist(presets.filter((p) => p.name !== n))) onMessage(fmt(t.removed, { name: n }))
  }

  return (
    <Section title={t.title}>
      <form
        className={s.inline}
        onSubmit={(e) => {
          e.preventDefault()
          save(false)
        }}
      >
        <label htmlFor={inputId} className="visually-hidden">
          {t.name}
        </label>
        <input
          id={inputId}
          className={s.text}
          type="text"
          autoComplete="off"
          placeholder={t.name}
          maxLength={PRESET_NAME_MAX}
          value={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          onChange={(e) => {
            setName(e.target.value)
            setConfirmOverwrite(false)
            setError(null)
          }}
        />
        <Button type="submit">{t.save}</Button>
      </form>
      {confirmOverwrite && (
        <div className={s.confirm} role="alert">
          <p>{t.exists}</p>
          <div className={s.inline}>
            <Button variant="primary" onClick={() => save(true)}>
              {t.overwrite}
            </Button>
            <Button onClick={() => setConfirmOverwrite(false)}>{t.cancel}</Button>
          </div>
        </div>
      )}
      {error && (
        <p id={errId} className={s.error} role="alert">
          {error}
        </p>
      )}
      {presets.length === 0 ? (
        <p className={s.small}>{t.empty}</p>
      ) : (
        <ul className={s.presetList}>
          {presets.map((p) => (
            <li key={p.name} className={s.presetRow}>
              <span className={s.presetName}>{p.name}</span>
              <Button
                variant="ghost"
                onClick={() => {
                  onLoad(p.settings)
                  onMessage(fmt(t.loaded, { name: p.name }))
                }}
              >
                {t.load}
              </Button>
              <Button variant="ghost" className={confirmRemove === p.name ? s.danger : ''} onClick={() => remove(p.name)}>
                {confirmRemove === p.name ? t.removeConfirm : t.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
