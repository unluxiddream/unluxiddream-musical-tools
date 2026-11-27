/** 문구 안의 **굵게** 표시를 <strong>으로 바꿔서 그린다. (그 외 마크다운은 지원하지 않는다) */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g)
  return (
    <>
      {parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}
    </>
  )
}
