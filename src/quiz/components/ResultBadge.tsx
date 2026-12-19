import { useStrings } from '../../i18n'
import { Icon } from '../../components/ui/Icon'
import s from './ResultBadge.module.css'

/** partial: 틀렸지만 부분 점수를 받음 (주황, 세모) */
export function ResultBadge({ correct, partial = false, size = 'md' }: { correct: boolean; partial?: boolean; size?: 'md' | 'lg' }) {
  const t = useStrings().quiz
  const kind = correct ? 'correct' : partial ? 'partial' : 'wrong'
  return (
    <span className={`${s.badge} ${s[kind]} ${size === 'lg' ? s.lg : ''}`}>
      <Icon name={correct ? 'check' : partial ? 'triangle' : 'cross'} size={size === 'lg' ? 20 : 16} strokeWidth={2.5} />
      {t[kind]}
    </span>
  )
}
