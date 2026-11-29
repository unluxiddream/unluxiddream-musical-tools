import { useState } from 'react'

export interface ToastMessage {
  text: string
  /** 같은 문구를 다시 띄울 때도 애니메이션을 처음부터 시작하기 위한 번호 */
  n: number
  /** 실패 알림이면 경고 아이콘과 색으로 표시 */
  error?: boolean
}

/** 화면 아래쪽에 잠깐 나타났다가 사라지는 가벼운 알림의 상태 */
export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const show = (text: string, error = false) => setToast((m) => ({ text, error, n: (m?.n ?? 0) + 1 }))
  const clear = () => setToast(null)
  return { toast, show, clear }
}
