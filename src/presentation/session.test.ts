import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_SESSION_MS,
  endPresentation,
  isPresentationActive,
  isPresentationHash,
  parsePresentationToken,
  PRESENTATION_STORAGE_KEY,
  readPresentation,
  startPresentation,
  verifyPresentationToken
} from './session'

function memoryStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data
  }
}

const NOW = Date.parse('2026-12-01T13:00:00Z')

describe('presentation hash', () => {
  it('recognizes only the presentation route', () => {
    expect(isPresentationHash('#/apresentacao?t=abc')).toBe(true)
    expect(isPresentationHash('#/apresentacao')).toBe(true)
    expect(isPresentationHash('#/apresentacaox')).toBe(false)
    expect(isPresentationHash('#/sair')).toBe(false)
    expect(isPresentationHash('')).toBe(false)
  })

  it('extracts the token', () => {
    expect(parsePresentationToken('#/apresentacao?t=abc123')).toBe('abc123')
    expect(parsePresentationToken('#/apresentacao?x=1&t=a%2Bb')).toBe('a+b')
    expect(parsePresentationToken('#/apresentacao')).toBeNull()
    expect(parsePresentationToken('#/apresentacao?t=')).toBeNull()
    expect(parsePresentationToken(`#/apresentacao?t=${'a'.repeat(600)}`)).toBeNull()
    expect(parsePresentationToken('#/?t=abc')).toBeNull()
  })
})

describe('verifyPresentationToken', () => {
  const respond = (status: number) => vi.fn(async () => new Response(null, { status: status === 204 ? 204 : status }))

  it('204 is valid, 401 invalid, anything else an error', async () => {
    expect(await verifyPresentationToken('tok', respond(204))).toBe('valid')
    expect(await verifyPresentationToken('tok', respond(401))).toBe('invalid')
    expect(await verifyPresentationToken('tok', respond(500))).toBe('error')
    expect(await verifyPresentationToken('tok', vi.fn(async () => Promise.reject(new Error('offline'))))).toBe('error')
  })

  it('GETs the same-origin endpoint with the encoded token and no credentials', async () => {
    const fetchImpl = respond(204)
    await verifyPresentationToken('a b&c', fetchImpl)
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/v1/apresentacao/verificar?t=a%20b%26c')
    expect(init).toMatchObject({ method: 'GET', credentials: 'omit', cache: 'no-store' })
  })
})

describe('presentation session storage', () => {
  it('stores only {exp}, 12 h from now when unknown', () => {
    const storage = memoryStorage()
    const session = startPresentation(NOW, undefined, storage)
    expect(session).toEqual({ exp: NOW + DEFAULT_SESSION_MS })
    expect(JSON.parse(storage.data.get(PRESENTATION_STORAGE_KEY) ?? '')).toEqual({ exp: NOW + DEFAULT_SESSION_MS })
    expect(isPresentationActive(NOW + 1000, storage)).toBe(true)
  })

  it('keeps a future exp given by the backend', () => {
    const storage = memoryStorage()
    expect(startPresentation(NOW, NOW + 60_000, storage)).toEqual({ exp: NOW + 60_000 })
    expect(startPresentation(NOW, NOW - 1, storage)).toEqual({ exp: NOW + DEFAULT_SESSION_MS })
  })

  it('expires and cleans up', () => {
    const storage = memoryStorage()
    startPresentation(NOW, NOW + 1000, storage)
    expect(readPresentation(NOW + 1001, storage)).toBeNull()
    expect(storage.data.has(PRESENTATION_STORAGE_KEY)).toBe(false)
  })

  it('ignores malformed entries and ends on demand', () => {
    const storage = memoryStorage()
    storage.setItem(PRESENTATION_STORAGE_KEY, '{"exp":"tomorrow"}')
    expect(isPresentationActive(NOW, storage)).toBe(false)
    storage.setItem(PRESENTATION_STORAGE_KEY, 'not json')
    expect(isPresentationActive(NOW, storage)).toBe(false)
    startPresentation(NOW, undefined, storage)
    endPresentation(storage)
    expect(isPresentationActive(NOW, storage)).toBe(false)
  })

  it('is off without storage', () => {
    expect(isPresentationActive(NOW, undefined)).toBe(false)
  })
})
