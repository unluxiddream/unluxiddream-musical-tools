import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { LangRedirect, LangRoot } from './components/layout/LangRoot'
import { Layout } from './components/layout/Layout'
import CategoryPage from './pages/CategoryPage'
import HomePage from './pages/HomePage'
import ToolPage from './pages/ToolPage'

// 자주 안 여는 페이지는 따로 불러온다 (툴 화면은 registry에서 각각 lazy)
const AboutPage = lazy(() => import('./pages/AboutPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

/**
 * 주소 구조: /{언어}/...  (ko, en, ja, zh)
 *   /ko/  /en/train/  /ja/train/frequency/  /zh/about/
 * 언어 접두사가 없는 주소는 LangRedirect가 알맞은 언어로 옮긴다.
 */
export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route index element={<LangRedirect />} />
        <Route path=":lang" element={<LangRoot />}>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="train" element={<CategoryPage key="train" category="train" />} />
            <Route path="train/:toolId/*" element={<ToolPage category="train" />} />
            <Route path="tools" element={<CategoryPage key="tools" category="tools" />} />
            <Route path="tools/:toolId/*" element={<ToolPage category="tools" />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  )
}
