import { useStrings } from '../../i18n'
import { Icon } from '../../components/ui/Icon'
import s from './ResultBadge.module.css'

/** 정답/오답 표시. 색만으로 구분하지 않도록 ✓/✗ 아이콘과 글자를 항상 함께 쓴다. */
export function ResultBadge({ correct, size = 'md' }: { correct: boolean; size?: 'md' | 'lg' }) {
  const strings = useStrings()
  return (
    <span className={`${s.badge} ${correct ? s.correct : s.wrong} ${size === 'lg' ? s.lg : ''}`}>
      <Icon name={correct ? 'check' : 'cross'} size={size === 'lg' ? 20 : 16} strokeWidth={2.5} />
      {correct ? strings.quiz.correct : strings.quiz.wrong}
    </span>
  )
}
