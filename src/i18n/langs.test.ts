import { describe, expect, it } from 'vitest'
import { detectLang, isLang, langPath, pageTitle, switchLangPath } from './langs'

describe('브라우저 언어 감지', () => {
  it('한국어, 일본어, 중국어는 각 언어로', () => {
    expect(detectLang('ko')).toBe('ko')
    expect(detectLang('ko-KR')).toBe('ko')
    expect(detectLang('ja-JP')).toBe('ja')
    expect(detectLang('zh-CN')).toBe('zh')
    expect(detectLang('zh-TW')).toBe('zh')
    expect(detectLang('zh-Hant-HK')).toBe('zh')
  })

  it('그 외의 언어와 값이 없을 때는 영어', () => {
    expect(detectLang('en-US')).toBe('en')
    expect(detectLang('fr-FR')).toBe('en')
    expect(detectLang('de')).toBe('en')
    expect(detectLang('')).toBe('en')
    expect(detectLang(undefined)).toBe('en')
  })
})

describe('언어별 주소', () => {
  it('접두사와 끝 슬래시를 붙인다', () => {
    expect(langPath('en')).toBe('/en/')
    expect(langPath('en', '/')).toBe('/en/')
    expect(langPath('ja', '/train')).toBe('/ja/train/')
    expect(langPath('zh', 'train/frequency/')).toBe('/zh/train/frequency/')
  })

  it('같은 페이지의 다른 언어 주소', () => {
    expect(switchLangPath('/ko/train/frequency/', 'en')).toBe('/en/train/frequency/')
    expect(switchLangPath('/en/train/frequency', 'ja')).toBe('/ja/train/frequency/')
    expect(switchLangPath('/ja/', 'zh')).toBe('/zh/')
    expect(switchLangPath('/zh', 'ko')).toBe('/ko/')
  })

  it('접두사가 없는 옛 주소도 처리', () => {
    expect(switchLangPath('/train/frequency', 'ko')).toBe('/ko/train/frequency/')
    expect(switchLangPath('/', 'en')).toBe('/en/')
  })

  it('언어 코드 판별', () => {
    expect(isLang('ko')).toBe(true)
    expect(isLang('zh')).toBe(true)
    expect(isLang('cn')).toBe(false)
    expect(isLang('train')).toBe(false)
    expect(isLang(undefined)).toBe(false)
  })
})

describe('페이지 제목', () => {
  it('툴 화면과 첫 화면', () => {
    expect(pageTitle('unluxidTOOLS', 'Ear training', 'Pan Position Finder')).toBe('Pan Position Finder | unluxidTOOLS')
    expect(pageTitle('unluxidTOOLS', 'Ear training')).toBe('unluxidTOOLS | Ear training')
  })
})
