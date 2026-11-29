import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { LangRedirect, LangRoot } from './components/layout/LangRoot'
import { Layout } from './components/layout/Layout'
import CategoryPage from './pages/CategoryPage'
import HomePage from './pages/HomePage'
import ToolPage from './pages/ToolPage'

const AboutPage = lazy(() => import('./pages/AboutPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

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
