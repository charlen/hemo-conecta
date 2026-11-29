/**
 * Presentation mode (Titan #948): a private tour of Nielsen's heuristics for the usability
 * course. It is only turned on by `#/apresentacao?t=<token>` after the backend accepts the
 * token (`GET /api/v1/apresentacao/verificar?t=<token>`, same origin via the nginx proxy:
 * 204 valid, 401 invalid). Only the expiry is kept, in sessionStorage (this tab only); the
 * token itself is never stored and is dropped from the address bar and the history.
 */

import { API_BASE } from '../services/donorApi'

export const PRESENTATION_HASH = '#/apresentacao'
export const PRESENTATION_STORAGE_KEY = 'hemo-conecta:apresentacao'
export const VERIFY_PATH = '/api/v1/apresentacao/verificar'
/** Used when the backend does not say when the token expires. */
export const DEFAULT_SESSION_MS = 12 * 60 * 60 * 1000

export type PresentationSession = { exp: number }
export type VerifyResult = 'valid' | 'invalid' | 'error'

/** Whether the hash is the presentation entry route (with or without a token). */
export function isPresentationHash(hash: string): boolean {
  return hash === PRESENTATION_HASH || hash.startsWith(`${PRESENTATION_HASH}?`) || hash.startsWith(`${PRESENTATION_HASH}/`)
}

/** `#/apresentacao?t=abc` → "abc"; null without a usable token. */
export function parsePresentationToken(hash: string): string | null {
  if (!isPresentationHash(hash)) return null
  const query = hash.split('?')[1] ?? ''
  const token = new URLSearchParams(query).get('t')?.trim() ?? ''
  // Tokens are opaque; refuse absurd values before calling the backend.
  if (!token || token.length > 512) return null
  return token
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/** Asks the backend whether the token is valid: 204 → valid, 401/403 → invalid, else error. */
export async function verifyPresentationToken(token: string, fetchImpl: FetchLike = fetch): Promise<VerifyResult> {
  try {
    const res = await fetchImpl(`${API_BASE}${VERIFY_PATH}?t=${encodeURIComponent(token)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer'
    })
    if (res.status === 204 || res.status === 200) return 'valid'
    if (res.status === 401 || res.status === 403) return 'invalid'
    return 'error'
  } catch {
    return 'error'
  }
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function defaultStorage(): StorageLike | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.sessionStorage
  } catch {
    return undefined
  }
}

/** Stores `{exp}` (epoch ms; 12 h from now when unknown). */
export function startPresentation(now = Date.now(), exp?: number, storage = defaultStorage()): PresentationSession {
  const session = { exp: exp && exp > now ? exp : now + DEFAULT_SESSION_MS }
  try {
    storage?.setItem(PRESENTATION_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // Storage blocked (private mode): the mode lasts until the page is reloaded.
  }
  return session
}

/** Valid, unexpired session or null; an expired or malformed entry is removed. */
export function readPresentation(now = Date.now(), storage = defaultStorage()): PresentationSession | null {
  try {
    const raw = storage?.getItem(PRESENTATION_STORAGE_KEY)
    if (!raw) return null
    const data: unknown = JSON.parse(raw)
    const exp = data && typeof data === 'object' ? (data as Record<string, unknown>).exp : undefined
    if (typeof exp === 'number' && Number.isFinite(exp) && exp > now) return { exp }
    storage?.removeItem(PRESENTATION_STORAGE_KEY)
    return null
  } catch {
    return null
  }
}

export function isPresentationActive(now = Date.now(), storage = defaultStorage()): boolean {
  return readPresentation(now, storage) !== null
}

export function endPresentation(storage = defaultStorage()): void {
  try {
    storage?.removeItem(PRESENTATION_STORAGE_KEY)
  } catch {
    // nothing to clean
  }
}
