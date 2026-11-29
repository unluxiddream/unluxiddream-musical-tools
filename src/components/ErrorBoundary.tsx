import { Component, type ReactNode } from 'react'
import { useStrings } from '../i18n'
import { Button } from './ui/Button'

interface State {
  error: Error | null
}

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
