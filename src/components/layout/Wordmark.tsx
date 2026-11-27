import s from './Wordmark.module.css'

/**
 * 사이트 이름 표기: unluxidTOOLS (상단바, 하단바 공통)
 * "unluxid"는 본문 글자색(라이트: 검정), "TOOLS"는 청록색 박스 안에 넣는다.
 * 화면 낭독기는 조각을 끊지 않고 한 단어로 읽도록 aria-label을 둔다.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`${s.mark} ${className ?? ''}`} role="img" aria-label="unluxidTOOLS">
      <b className={s.name}>unluxid</b>
      <span className={s.box}>TOOLS</span>
    </span>
  )
}
