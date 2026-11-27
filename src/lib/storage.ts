/**
 * localStorage 래퍼.
 * 사파리 비공개 모드, 저장소 차단, 용량 초과, 깨진 JSON 등 어떤 경우에도 앱이 멈추지 않도록
 * 모든 읽기/쓰기를 try/catch로 감싼다. 실패하면 기본값으로 동작한다.
 */
const PREFIX = 'unluxid:'

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    if (raw == null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(PREFIX + key)
  } catch {
    /* 무시 */
  }
}

/** 접두사로 시작하는 키를 모두 지운다 (예: 'records:') */
export function removeByPrefix(prefix: string): void {
  try {
    const full = PREFIX + prefix
    const keys: string[] = []
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (k && k.startsWith(full)) keys.push(k)
    }
    keys.forEach((k) => window.localStorage.removeItem(k))
  } catch {
    /* 무시 */
  }
}
