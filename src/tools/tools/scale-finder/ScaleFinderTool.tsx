import { useCallback, useEffect, useState } from 'react'
import { NavLink, useParams } from 'react-router-dom'
import { NotationFields } from '../../../components/notation/NotationFields'
import { IconMenu } from '../../../components/ui/IconMenu'
import { useLangPath, useStrings } from '../../../i18n'
import { readJSON, writeJSON } from '../../../lib/storage'
import { DictionaryMode } from './DictionaryMode'
import { FindMode } from './FindMode'
import { useScalePlayer } from './components/useScalePlayer'
import { sanitizeScaleSettings, type ScaleFinderSettings } from './logic/settings'
import s from './ScaleFinderTool.module.css'

const SETTINGS_KEY = 'scale-finder:settings'
const UI_KEY = 'scale-finder:ui'
const BASE = '/tools/scale-finder'

export default function ScaleFinderTool() {
  const strings = useStrings()
  const t = strings.scaleFinder
  const lp = useLangPath()
  const sub = (useParams()['*'] ?? '').replace(/^\/+|\/+$/g, '')
  const mode = sub === 'dictionary' ? 'dictionary' : 'find'
  const [settings, setSettings] = useState<ScaleFinderSettings>(() => sanitizeScaleSettings(readJSON<unknown>(SETTINGS_KEY, null)))
  const [ui, setUi] = useState(() => {
    const r = readJSON<{ keySound?: unknown; keyboard?: unknown }>(UI_KEY, {})
    return { keySound: r.keySound !== false, keyboard: r.keyboard !== false }
  })
  const keySound = ui.keySound
  const player = useScalePlayer(settings.bpm, settings.repeat)

  const patch = useCallback((p: Partial<ScaleFinderSettings>) => setSettings((prev) => ({ ...prev, ...p })), [])

  // 마지막 모드는 저장만 한다. 자동 이동은 하지 않는다 (주소가 모드를 정함)
  useEffect(() => {
    writeJSON(SETTINGS_KEY, { ...settings, mode })
  }, [settings, mode])
  useEffect(() => {
    writeJSON(UI_KEY, ui)
  }, [ui])
  const { stop } = player
  useEffect(() => stop, [mode, stop])

  const settingsPanel = (
    <section className={s.settings} aria-label={t.settings.title}>
      <h2 className={s.sectionTitle}>{t.settings.title}</h2>
      <NotationFields movableEnabled={mode === 'find' && settings.findTonic !== null} />
      <div className={s.checks}>
        <label className={s.check}>
          <input type="checkbox" checked={ui.keyboard} onChange={(e) => setUi((u) => ({ ...u, keyboard: e.target.checked }))} />
          {t.settings.keyboard}
        </label>
        <label className={s.check}>
          <input type="checkbox" checked={keySound} onChange={(e) => setUi((u) => ({ ...u, keySound: e.target.checked }))} />
          {t.settings.keySound}
        </label>
      </div>
    </section>
  )

  return (
    <div className={s.page}>
      <nav aria-label={t.modes.label} className={s.modes}>
        <ul>
          <li>
            <NavLink to={lp(BASE)} end className={s.modeLink}>
              {t.modes.find}
            </NavLink>
          </li>
          <li>
            <NavLink to={lp(`${BASE}/dictionary`)} className={s.modeLink}>
              {t.modes.dictionary}
            </NavLink>
          </li>
        </ul>
      </nav>

      <header className={s.head}>
        <h1 className={s.title}>{strings.tools['scale-finder'].name}</h1>
        <p className={s.intro}>{t.intro}</p>
      </header>

      <IconMenu
        className={s.toolbar}
        label={t.settings.title}
        items={[{ id: 'settings', icon: 'settings', label: t.settings.title, content: () => settingsPanel }]}
      />

      {mode === 'dictionary' ? (
        <DictionaryMode settings={settings} patch={patch} player={player} keySound={keySound} showKeyboard={ui.keyboard} />
      ) : (
        <FindMode settings={settings} patch={patch} player={player} keySound={keySound} showKeyboard={ui.keyboard} />
      )}
    </div>
  )
}
