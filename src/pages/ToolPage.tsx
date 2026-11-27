import { Suspense } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { Icon } from '../components/ui/Icon'
import { fmt, useLangPath, useStrings } from '../i18n'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { findTool, toolText, type ToolCategory } from '../tools/registry'
import s from './Page.module.css'

/** /train/:toolId, /tools/:toolId — 레지스트리에서 툴을 찾아 lazy 컴포넌트를 띄운다 */
export default function ToolPage({ category }: { category: ToolCategory }) {
  const strings = useStrings()
  const t = strings.toolPage
  const lp = useLangPath()
  const { toolId } = useParams()
  const tool = findTool(category, toolId)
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
