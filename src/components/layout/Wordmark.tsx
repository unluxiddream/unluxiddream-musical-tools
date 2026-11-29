import s from './Wordmark.module.css'

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`${s.mark} ${className ?? ''}`} role="img" aria-label="unluxidTOOLS">
      <b className={s.name}>unluxid</b>
      <span className={s.box}>TOOLS</span>
    </span>
  )
}
