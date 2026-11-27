import type { ReactNode } from 'react'
import { Icon } from './Icon'
import s from './Notice.module.css'

interface Props {
  /** danger: 아이콘·테두리·글자까지 모두 경고색 (청력 보호처럼 반드시 읽어야 하는 문구) */
  tone?: 'info' | 'caution' | 'danger'
  children: ReactNode
}

export function Notice({ tone = 'info', children }: Props) {
  return (
    <div className={`${s.notice} ${tone !== 'info' ? s.caution : ''} ${tone === 'danger' ? s.danger : ''}`}>
      <Icon name={tone === 'info' ? 'info' : 'alert'} size={18} className={s.icon} />
      <div className={s.body}>{children}</div>
    </div>
  )
}
