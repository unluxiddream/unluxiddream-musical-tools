import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { LANG_META, LANGS, useLang, useLangPath, useStrings } from '../../i18n'
import { LINKS } from '../../lib/links'
import { updateSettings, useSettings, type Theme } from '../../lib/settings'
import { removeByPrefix } from '../../lib/storage'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { SegmentedControl } from '../ui/SegmentedControl'
import { useSwitchLang } from './useSwitchLang'
import { VolumeControl } from './VolumeControl'
import s from './MenuPanel.module.css'

interface Props {
  id: string
  onClose: () => void
}

/**
 * ☰ 메뉴 내용. 별도 설정 페이지 없이 모든 설정을 여기서 바로 바꾼다.
 *   오디오(마스터 볼륨) / 화면(테마, 좁은 화면에선 언어) / 훈련(패닝 보정) / 데이터(기록 삭제, 안내 다시 보기)
 *   ─ 구분선 ─
 *   소개 페이지 / 개발자 홈페이지, 개발자 GitHub
 */
export function MenuPanel({ id, onClose }: Props) {
  const strings = useStrings()
  const t = strings.settings
  const lang = useLang()
  const lp = useLangPath()
  const switchLang = useSwitchLang()
  const settings = useSettings()
  const [message, setMessage] = useState('')

  const themeOptions: { value: Theme; label: string }[] = [
    { value: 'light', label: strings.theme.light },
    { value: 'dark', label: strings.theme.dark },
  ]

  const resetRecords = () => {
    if (!window.confirm(t.resetConfirm)) return
    removeByPrefix('records:')
    setMessage(t.resetDone)
  }

  return (
    <div id={id} className={s.panel} role="region" aria-label={t.title}>
      <section className={s.group} aria-labelledby={`${id}-audio`}>
        <h2 id={`${id}-audio`} className={s.heading}>
          {t.audio}
        </h2>
        <div className={s.row}>
          <span className={s.label}>{strings.volume.label}</span>
          <VolumeControl showValue />
        </div>
        <p className={s.help}>{t.volumeHelp}</p>
      </section>

      <section className={s.group} aria-labelledby={`${id}-display`}>
        <h2 id={`${id}-display`} className={s.heading}>
          {t.appearance}
        </h2>
        <div className={s.row}>
          <span className={s.label}>{t.themeLabel}</span>
          <SegmentedControl
            label={t.themeLabel}
            options={themeOptions}
            value={settings.theme}
            onChange={(theme) => updateSettings({ theme })}
          />
        </div>
        {/* 언어: 넓은 화면에선 상단바 드롭다운으로 충분하므로 좁은 화면에서만 */}
        <div className={`${s.row} ${s.langRow}`}>
          <span className={s.label}>{strings.langMenu.label}</span>
          <SegmentedControl
            label={strings.langMenu.label}
            options={LANGS.map((l) => ({ value: l, label: LANG_META[l].code }))}
            value={lang}
            onChange={(l) => {
              onClose()
              switchLang(l)
            }}
          />
        </div>
      </section>

      <section className={s.group} aria-labelledby={`${id}-training`}>
        <h2 id={`${id}-training`} className={s.heading}>
          {t.training}
        </h2>
        <label className={s.check}>
          <span className={s.checkText}>
            <span className={s.label}>{t.panEdgeBonus}</span>
            <span className={s.help}>{t.panEdgeBonusHelp}</span>
          </span>
          <input
            type="checkbox"
            checked={settings.panEdgeBonus}
            onChange={(e) => updateSettings({ panEdgeBonus: e.target.checked })}
          />
        </label>
      </section>

      <section className={s.group} aria-labelledby={`${id}-data`}>
        <h2 id={`${id}-data`} className={s.heading}>
          {t.data}
        </h2>
        <p className={s.help}>{t.storageNote}</p>
        <div className={s.buttons}>
          <Button onClick={resetRecords}>{t.resetRecords}</Button>
          <Button
            onClick={() => {
              updateSettings({ safetyNoticeSeen: false })
              setMessage(t.resetSafetyDone)
            }}
          >
            {t.resetSafety}
          </Button>
        </div>
        <p className={s.message} role="status">
          {message}
        </p>
      </section>

      <hr className={s.divider} />

      <nav className={s.links} aria-label={strings.nav.menu}>
        <NavLink
          to={lp('/about')}
          className={({ isActive }) => `${s.about} ${isActive ? s.aboutActive : ''}`}
          onClick={onClose}
        >
          {strings.nav.about}
          <Icon name="arrowRight" size={18} />
        </NavLink>
        <div className={s.dev}>
          <a
            className={s.devLink}
            href={LINKS.site}
            target="_blank"
            rel="noopener"
            aria-label={`${strings.nav.devSite} ${strings.footer.newWindow}`}
          >
            <span>{strings.nav.devSite}</span>
            <Icon name="external" size={16} />
          </a>
          <a
            className={s.devLink}
            href={LINKS.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${strings.nav.devGithub} ${strings.footer.newWindow}`}
          >
            <span>{strings.nav.devGithub}</span>
            <Icon name="external" size={16} />
          </a>
        </div>
      </nav>
    </div>
  )
}
