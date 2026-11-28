import { NavLink, useParams } from 'react-router-dom'
import { useLangPath, useStrings } from '../../../i18n'
import BasicMode from './BasicMode'
import PolyMode from './PolyMode'
import SequenceMode from './SequenceMode'
import s from './MetronomeTool.module.css'

/** 모드: 주소의 하위 경로. '' = 일반 (/tools/metronome), poly, sequence */
const MODES = [
  { sub: '', key: 'basic' },
  { sub: 'poly', key: 'poly' },
  { sub: 'sequence', key: 'sequence' },
] as const

/**
 * 메트로놈. 모드 전환 버튼은 실제 링크라서 새로고침, 공유, 뒤로 가기가 그대로 동작한다.
 * 등록되지 않은 하위 주소는 ToolPage가 "존재하지 않는 툴"로 처리하므로 여기까지 오지 않는다.
 * 모드를 바꾸면 이전 모드 화면이 사라지면서 재생도 멈춘다.
 */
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
