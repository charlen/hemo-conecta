import { useEffect, useState } from 'react'

/** Opt-out page (Titan #816): minimal hash route, no router dependency. */
export const OPT_OUT_HASH = '#/sair'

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
