import { FlowProvider } from './contexts/FlowContext'
import { WelcomePage } from './pages/WelcomePage'
import { ScreeningPage } from './pages/ScreeningPage'
import { ResultPage } from './pages/ResultPage'
import { HelpPage } from './pages/HelpPage'
import { useFlow } from './hooks/useFlow'
import { HELP_HASH, OPT_OUT_HASH, useHashRoute } from './hooks/useHashRoute'
import { OptOutPage } from './pages/OptOutPage'
import { PresentationProvider } from './presentation/PresentationContext'
import { PresentationGatePage } from './presentation/PresentationGatePage'
import { PresentationLayer } from './presentation/PresentationLayer'
import { isPresentationHash } from './presentation/session'

function FlowRouter() {
  const { step, mountKey } = useFlow()
  const hash = useHashRoute()
  // Minimal hash routes (no router dependency); the flow state is kept on #/sair and #/ajuda.
  if (hash === OPT_OUT_HASH) return <OptOutPage />
  if (hash === HELP_HASH) return <HelpPage />
  if (isPresentationHash(hash)) return <PresentationGatePage hash={hash} />
  const steps = [
    WelcomePage,
    ScreeningPage,
    ResultPage
  ]
  const Current = steps[step] ?? ResultPage
  // mountKey changes on "Recomeçar" and tour jumps: the page starts over with fresh local state.
  return <Current key={mountKey} />
}

export function App() {
  return (
    <FlowProvider>
      <PresentationProvider>
        <FlowRouter />
        <PresentationLayer />
      </PresentationProvider>
    </FlowProvider>
  )
}
