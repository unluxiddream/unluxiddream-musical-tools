import { useStrings } from '../../i18n'
import { Icon } from '../../components/ui/Icon'
import s from './ResultBadge.module.css'

export function ResultBadge({ correct, size = 'md' }: { correct: boolean; size?: 'md' | 'lg' }) {
  const strings = useStrings()
  return (
    <span className={`${s.badge} ${correct ? s.correct : s.wrong} ${size === 'lg' ? s.lg : ''}`}>
      <Icon name={correct ? 'check' : 'cross'} size={size === 'lg' ? 20 : 16} strokeWidth={2.5} />
      {correct ? strings.quiz.correct : strings.quiz.wrong}
    </span>
  )
}
