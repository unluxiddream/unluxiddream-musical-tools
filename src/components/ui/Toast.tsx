import { Icon } from './Icon'
import s from './Toast.module.css'
import type { ToastMessage } from './useToast'

/** 화면 아래쪽에 잠깐 나타났다가 사라지는 가벼운 알림 */
export function Toast({ toast, onDone }: { toast: ToastMessage | null; onDone: () => void }) {
  return (
    <div className={s.region} role="status" aria-live="polite">
      {toast && (
        <div key={toast.n} className={`${s.toast} ${toast.error ? s.error : ''}`} onAnimationEnd={onDone}>
          <Icon name={toast.error ? 'alert' : 'check'} size={16} className={s.icon} />
          {toast.text}
        </div>
      )}
    </div>
  )
}
