import { Component, type ReactNode } from 'react'
import { useStrings } from '../i18n'
import { Button } from './ui/Button'

interface State {
  error: Error | null
}

/** 툴 청크를 내려받지 못했을 때(배포 직후 옛 파일 요청, 오프라인 등) 안내를 보여 준다 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    if (this.state.error) {
      return <LoadError />
    }
    return this.props.children
  }
}

function LoadError() {
  const strings = useStrings()
  return (
    <div className="container" style={{ paddingBlock: 48, display: 'grid', gap: 16, justifyItems: 'start' }}>
      <p>{strings.common.loadError}</p>
      <Button variant="primary" icon="replay" onClick={() => window.location.reload()}>
        {strings.common.reload}
      </Button>
    </div>
  )
}
