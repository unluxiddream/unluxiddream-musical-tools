import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { Icon, type IconName } from './Icon'
import s from './Button.module.css'

type Variant = 'primary' | 'secondary' | 'ghost' | 'ctrl'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  icon?: IconName
  iconOnly?: boolean
  size?: 'md' | 'lg'
  children?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

export function Button({
  variant = 'secondary',
  icon,
  iconOnly,
  size = 'md',
  className,
  children,
  type = 'button',
  ...rest
}: Props) {
  const cls = [s.btn, s[variant], s[size], iconOnly ? s.iconOnly : '', className ?? ''].join(' ')
  return (
    <button type={type} className={cls} {...rest}>
      {icon && <Icon name={icon} size={size === 'lg' ? 22 : 18} />}
      {iconOnly ? <span className="visually-hidden">{children}</span> : children}
    </button>
  )
}
