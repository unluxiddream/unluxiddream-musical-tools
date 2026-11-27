import { acknowledgeSafety, useSafetyModalOpen } from '../../audio/safetyGate'
import { useStrings } from '../../i18n'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import s from './SafetyModal.module.css'

const ICONS = ['volume', 'headphones', 'alert'] as const

/** 처음 소리를 낼 때 한 번만 보이는 안내 */
export function SafetyModal() {
  const strings = useStrings()
  const open = useSafetyModalOpen()
  return (
    <Modal
      open={open}
      title={strings.safety.title}
      onClose={acknowledgeSafety}
      footer={
        <Button variant="primary" onClick={acknowledgeSafety} autoFocus>
          {strings.safety.confirm}
        </Button>
      }
    >
      <ul className={s.list}>
        {strings.safety.items.map((item, i) => (
          <li key={item}>
            <Icon name={ICONS[i] ?? 'info'} size={20} className={s.icon} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
