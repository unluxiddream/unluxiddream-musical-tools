/** dB 값을 "+3 dB", "−2.5 dB", "0 dB"처럼 쓴다. 음수는 유니코드 마이너스(−) */
export function formatDb(db: number): string {
  if (db === 0) return '0 dB'
  const abs = Math.abs(db)
  const num = Number.isInteger(abs) ? String(abs) : abs.toFixed(1)
  return `${db > 0 ? '+' : '−'}${num} dB`
}

/** 선택지 표시. 0 dB는 zeroLabel("0 dB (차이 없음)")로 */
export function choiceLabel(db: number, zeroLabel: string): string {
  return db === 0 ? zeroLabel : formatDb(db)
}

/** 평균 전환 횟수. 소수 첫째 자리까지 */
export function formatSwitches(n: number): string {
  return (Math.round(n * 10) / 10).toFixed(1)
}
