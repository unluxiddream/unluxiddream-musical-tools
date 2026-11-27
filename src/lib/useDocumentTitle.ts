import { useEffect } from 'react'
import { pageTitle, useStrings } from '../i18n'

/** 페이지 제목: "툴 이름 | unluxidTOOLS" (현재 언어로) */
export function useDocumentTitle(title?: string) {
  const strings = useStrings()
  const site = strings.meta.siteName
  const subtitle = strings.home.eyebrow
  useEffect(() => {
    document.title = pageTitle(site, subtitle, title)
  }, [site, subtitle, title])
}
