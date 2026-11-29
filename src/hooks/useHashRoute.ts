import { useEffect, useState } from 'react'

/** Opt-out page (Titan #816): minimal hash route, no router dependency. */
export const OPT_OUT_HASH = '#/sair'
/** Help and FAQ (Nielsen heuristic 10, Titan #948). */
export const HELP_HASH = '#/ajuda'

/** Current `location.hash`, updated on `hashchange`. */
export function useHashRoute(): string {
  const [hash, setHash] = useState(() => (typeof window === 'undefined' ? '' : window.location.hash))
  useEffect(() => {
    const onChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return hash
}
