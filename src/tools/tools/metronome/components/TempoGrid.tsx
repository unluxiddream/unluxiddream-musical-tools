import { useId } from 'react'
import { Icon } from '../../../../components/ui/Icon'
import { useStrings } from '../../../../i18n'
import { TEMPO_GRID } from '../logic/tempo'
import s from '../MetronomeTool.module.css'

interface Props {
  open: boolean
  onToggle: () => void
  shown: number
  onPick: (v: number) => void
}

/** 전통 템포 용어별 접이식 그리드. 숫자를 누르면 바로 설정 */
export function TempoGrid({ open, onToggle, shown, onPick }: Props) {
  const t = useStrings().metronome.grid
  const id = useId()
  return (
    <div className={s.grid}>
      <button type="button" className={s.gridToggle} aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <Icon name="chevronDown" size={18} className={open ? s.chevOpen : s.chev} />
        {t.toggle}
      </button>
      <div id={id} hidden={!open}>
        <table className={s.gridTable} aria-label={t.label}>
          <tbody>
            {TEMPO_GRID.map((row) => (
              <tr key={row.term}>
                <th scope="row">{row.term}</th>
                <td>
                  <div className={s.gridValues}>
                    {row.values.map((v) => (
                      <button
                        key={v}
                        type="button"
                        className={s.gridValue}
                        aria-pressed={shown === v}
                        onClick={() => onPick(v)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={s.small}>{t.note}</p>
      </div>
    </div>
  )
}
