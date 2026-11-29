import { FlowProvider } from './contexts/FlowContext'
import { WelcomePage } from './pages/WelcomePage'
import { ScreeningPage } from './pages/ScreeningPage'
import { ResultPage } from './pages/ResultPage'
import { useFlow } from './hooks/useFlow'
import { OPT_OUT_HASH, useHashRoute } from './hooks/useHashRoute'
import { OptOutPage } from './pages/OptOutPage'

function FlowRouter() {
  const { step } = useFlow()
  const hash = useHashRoute()
  // Minimal hash route (no router dependency); the flow state is kept while on #/sair.
  if (hash === OPT_OUT_HASH) return <OptOutPage />
  const steps = [
    WelcomePage,
    ScreeningPage,
    ResultPage
  ]
  const Current = steps[step] ?? ResultPage
  return <Current />
}

export function App() {
  return (
    <FlowProvider>
      <FlowRouter />
    </FlowProvider>
  )
}
