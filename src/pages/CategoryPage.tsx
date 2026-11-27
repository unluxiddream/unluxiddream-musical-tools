import { ToolGrid } from '../components/ToolCard'
import { useStrings } from '../i18n'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { toolsIn, type ToolCategory } from '../tools/registry'
import s from './Page.module.css'

export default function CategoryPage({ category }: { category: ToolCategory }) {
  const t = useStrings().category[category]
  useDocumentTitle(t.title)
  return (
    <div className={`container ${s.page}`}>
      <header className={s.head}>
        <h1 className={s.title}>{t.title}</h1>
      </header>
      <ToolGrid tools={toolsIn(category)} />
    </div>
  )
}
