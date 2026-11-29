import { NavLink, useParams } from 'react-router-dom'
import { useLangPath, useStrings } from '../../../i18n'
import BasicMode from './BasicMode'
import PolyMode from './PolyMode'
import SequenceMode from './SequenceMode'
import s from './MetronomeTool.module.css'

const MODES = [
  { sub: '', key: 'basic' },
  { sub: 'poly', key: 'poly' },
  { sub: 'sequence', key: 'sequence' },
] as const

export default function MetronomeTool() {
  const strings = useStrings()
  const t = strings.metronome
  const lp = useLangPath()
  const sub = (useParams()['*'] ?? '').replace(/^\/+|\/+$/g, '')
  const base = '/tools/metronome'

  return (
    <div className={s.page}>
      <nav aria-label={t.modes.label} className={s.modes}>
        <ul>
          {MODES.map((m) => (
            <li key={m.key}>
              <NavLink to={lp(m.sub ? `${base}/${m.sub}` : base)} end className={s.mode}>
                {t.modes[m.key]}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <header className={s.head}>
        <h1 className={s.title}>{strings.tools.metronome.name}</h1>
        <p className={s.intro}>{t.intro}</p>
      </header>

      {sub === 'poly' ? <PolyMode /> : sub === 'sequence' ? <SequenceMode /> : <BasicMode />}
    </div>
  )
}
