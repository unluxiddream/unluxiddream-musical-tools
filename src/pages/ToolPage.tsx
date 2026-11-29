import { Suspense } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { Icon } from '../components/ui/Icon'
import { fmt, useLangPath, useStrings } from '../i18n'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { findTool, toolSubpath, toolText, type ToolCategory } from '../tools/registry'
import s from './Page.module.css'

export default function ToolPage({ category }: { category: ToolCategory }) {
  const strings = useStrings()
  const t = strings.toolPage
  const lp = useLangPath()
  const params = useParams()
  const found = findTool(category, params.toolId)
  const tool = found && toolSubpath(found, params['*']) !== null ? found : undefined
  const name = tool ? toolText(strings, tool.id).name : undefined
  useDocumentTitle(name ?? t.notFoundTitle)

  const backLabel = fmt(t.backToList, { category: strings.category[category].title })
  const back = (
    <Link to={lp(`/${category}`)} className={s.back}>
      <Icon name="arrowLeft" size={16} /> {backLabel}
    </Link>
  )

  if (!tool || !tool.Component || tool.status !== 'ready') {
    return (
      <div className={`container ${s.page}`}>
        {back}
        <header className={s.head}>
          <h1 className={s.title}>{tool ? name : t.notFoundTitle}</h1>
        </header>
        <div className={s.empty}>
          <strong>{tool ? t.soonTitle : t.notFoundTitle}</strong>
          <p>{tool ? t.soonBody : t.notFoundBody}</p>
        </div>
      </div>
    )
  }

  const Tool = tool.Component
  return (
    <div className="container">
      <div style={{ paddingTop: 'var(--space-4)' }}>{back}</div>
      <ErrorBoundary>
        <Suspense fallback={<p className={s.loading}>{strings.common.loading}</p>}>
          <Tool />
        </Suspense>
      </ErrorBoundary>
    </div>
  )
}
