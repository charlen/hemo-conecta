import { describe, expect, it, vi } from 'vitest'
import { buildMetricPayload, METRIC_EVENTS, METRICS_PATH, metricsEnabled, track } from './metrics'

const NOW = new Date('2026-12-01T13:07:42.123Z')

/** Reads the JSON body given to sendBeacon (a Blob) or fetch (a string). */
async function bodyOf(data: unknown): Promise<Record<string, unknown>> {
  const text =
    data instanceof Blob
      ? await new Promise<string>((resolve) => {
          // jsdom's Blob has no text(); FileReader works everywhere.
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.readAsText(data)
        })
      : String(data)
  return JSON.parse(text)
}

describe('buildMetricPayload', () => {
  it('only event and a minute-truncated timestamp', () => {
    expect(buildMetricPayload('page_view', undefined, NOW)).toEqual({ event: 'page_view', ts: '2026-12-01T13:07:00.000Z' })
  })

  it('keeps step only as a positive integer', () => {
    expect(buildMetricPayload('triage_question', 3, NOW)).toEqual({ event: 'triage_question', step: 3, ts: '2026-12-01T13:07:00.000Z' })
    expect(buildMetricPayload('triage_question', 0, NOW)).not.toHaveProperty('step')
    expect(buildMetricPayload('triage_question', 2.5, NOW)).not.toHaveProperty('step')
    expect(buildMetricPayload('triage_question', Number.NaN, NOW)).not.toHaveProperty('step')
  })

  it('never carries personal data or identifiers, for every event', () => {
    for (const event of METRIC_EVENTS) {
      const payload = buildMetricPayload(event, 4, NOW)
      expect(Object.keys(payload).sort()).toEqual(event === 'triage_question' || payload.step ? ['event', 'step', 'ts'] : ['event', 'ts'])
      expect(JSON.stringify(payload)).not.toMatch(/name|phone|telefone|location|id"|session|user|ip|cookie|blood/i)
    }
  })
})

describe('metricsEnabled', () => {
  it('defaults to on and is turned off by false/0/off', () => {
    expect(metricsEnabled(undefined)).toBe(true)
    expect(metricsEnabled('')).toBe(true)
    expect(metricsEnabled('true')).toBe(true)
    expect(metricsEnabled('false')).toBe(false)
    expect(metricsEnabled(' FALSE ')).toBe(false)
    expect(metricsEnabled('0')).toBe(false)
    expect(metricsEnabled('off')).toBe(false)
  })
})

describe('track', () => {
  it('uses sendBeacon with a JSON blob to the metrics endpoint', async () => {
    const sendBeacon = vi.fn().mockReturnValue(true)
    const fetchMock = vi.fn()
    track('triage_question', 2, { enabled: true, now: NOW, transport: { sendBeacon, fetch: fetchMock } })
    expect(sendBeacon).toHaveBeenCalledTimes(1)
    expect(fetchMock).not.toHaveBeenCalled()
    const [url, data] = sendBeacon.mock.calls[0]
    expect(url).toBe(METRICS_PATH)
    expect((data as Blob).type).toBe('application/json')
    expect(await bodyOf(data)).toEqual({ event: 'triage_question', step: 2, ts: '2026-12-01T13:07:00.000Z' })
  })

  it('falls back to fetch without credentials when the beacon is refused or throws', async () => {
    for (const sendBeacon of [vi.fn().mockReturnValue(false), vi.fn().mockImplementation(() => { throw new TypeError('blob type') })]) {
      const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
      track('share_click', undefined, { enabled: true, now: NOW, transport: { sendBeacon, fetch: fetchMock } })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      const [url, init] = fetchMock.mock.calls[0]
      expect(url).toBe(METRICS_PATH)
      expect(init).toMatchObject({ method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'application/json' } })
      expect(await bodyOf(init.body)).toEqual({ event: 'share_click', ts: '2026-12-01T13:07:00.000Z' })
    }
  })

  it('uses fetch when sendBeacon is not available', () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    track('opt_out', undefined, { enabled: true, transport: { fetch: fetchMock } })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('swallows 404, network errors and synchronous throws', async () => {
    const notFound = vi.fn().mockResolvedValue(new Response('not found', { status: 404 }))
    const offline = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const broken = vi.fn().mockImplementation(() => { throw new Error('boom') })
    for (const fetchMock of [notFound, offline, broken]) {
      expect(() => track('page_view', undefined, { enabled: true, transport: { fetch: fetchMock } })).not.toThrow()
    }
    // Let rejected promises settle: an unhandled rejection would fail the run.
    await new Promise((r) => setTimeout(r, 0))
    expect(() => track('page_view', undefined, { enabled: true, transport: {} })).not.toThrow()
  })

  it('sends nothing when disabled by the feature flag', () => {
    const sendBeacon = vi.fn().mockReturnValue(true)
    const fetchMock = vi.fn()
    track('page_view', undefined, { enabled: false, transport: { sendBeacon, fetch: fetchMock } })
    expect(sendBeacon).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
