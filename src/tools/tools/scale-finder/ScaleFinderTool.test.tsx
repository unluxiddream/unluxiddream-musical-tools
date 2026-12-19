import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it } from 'vitest'
import ScaleFinderTool from './ScaleFinderTool'

const render = (url: string) =>
  renderToString(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/ko/tools/scale-finder/*" element={<ScaleFinderTool />} />
      </Routes>
    </MemoryRouter>,
  )

it('찾기 모드 렌더', () => {
  const html = render('/ko/tools/scale-finder')
  expect(html).toContain('스케일·모드 찾기')
  expect(html).toContain('음을 입력하십시오')
})
it('사전 모드 렌더 (주소 반영)', () => {
  const html = render('/ko/tools/scale-finder/dictionary?tonic=Fs&scale=dorian')
  expect(html).toContain('F# 도리안')
  expect(html).toContain('E 장음계의 2번째 선법')
  expect(html).toContain('다이아토닉 코드')
  const kor = render('/ko/tools/scale-finder/dictionary?tonic=G&scale=pyeongjo')
  expect(kor).toContain('시김새')
  expect(kor).toContain('7음 음계에서만 표시됩니다')
  expect(kor).toContain('리쓰 음계')
})
