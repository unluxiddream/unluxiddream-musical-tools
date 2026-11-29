import type { ReactNode } from 'react'
import { Icon } from './Icon'
import s from './Notice.module.css'

interface Props {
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
