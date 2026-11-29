/**
 * Privacy-friendly conversion counter (Titan #817): no third-party tracker, no cookies, no
 * ids, no personal data. Each call sends only `{ event, step?, ts }` to
 * `POST /api/v1/metrics/events` (same origin, nginx proxy), so the backend can count the
 * funnel without knowing who did what. The endpoint may not exist yet: every failure
 * (404, 5xx, network, missing APIs) is ignored and never reaches the person.
 * Contract: FLOW.md, "Métricas de conversão".
 */

import { API_BASE } from './donorApi'
import { isPresentationActive } from '../presentation/session'

/** Funnel steps. `triage_question` carries the question number in `step`. */
export const METRIC_EVENTS = [
  'page_view',
  'start_triage',
  'triage_question',
  'deferred',
  'temporary',
  'permanent',
  'registration_submitted',
  'registration_success',
  'share_click',
  'opt_out'
] as const
export type MetricEvent = (typeof METRIC_EVENTS)[number]

/** Exact body of `POST /api/v1/metrics/events`. Nothing else is ever sent. */
export type MetricPayload = {
  event: MetricEvent
  /** Only for `triage_question`: question number (1, 2, 3...). */
  step?: number
  /** Client time, ISO 8601 UTC truncated to the minute (coarse on purpose). */
  ts: string
}

export const METRICS_PATH = '/api/v1/metrics/events'

/** `VITE_METRICS_ENABLED` (build time): on unless set to "false", "0" or "off". */
export function metricsEnabled(flag: string | undefined = import.meta.env.VITE_METRICS_ENABLED): boolean {
  return !['false', '0', 'off', 'no'].includes((flag ?? '').trim().toLowerCase())
}

/** Builds the payload; `step` is kept only when it is a positive integer. */
export function buildMetricPayload(event: MetricEvent, step?: number, now: Date = new Date()): MetricPayload {
  const minute = new Date(now.getTime())
  minute.setUTCSeconds(0, 0)
  const payload: MetricPayload = { event, ts: minute.toISOString() }
  if (typeof step === 'number' && Number.isInteger(step) && step > 0) payload.step = step
  return payload
}

type Transport = {
  sendBeacon?: (url: string, data: BodyInit) => boolean
  fetch?: typeof fetch
}

function defaultTransport(): Transport {
  const nav = typeof navigator === 'undefined' ? undefined : navigator
  return {
    sendBeacon: nav && typeof nav.sendBeacon === 'function' ? nav.sendBeacon.bind(nav) : undefined,
    fetch: typeof fetch === 'function' ? fetch.bind(globalThis) : undefined
  }
}

/**
 * Counts one funnel event. Prefers `navigator.sendBeacon` (survives page unload, does not
 * block the UI), falls back to `fetch` with `keepalive` and `credentials: 'omit'`.
 * Never throws and never rejects. Nothing is sent while the presentation mode is on.
 */
export function track(
  event: MetricEvent,
  step?: number,
  options: { enabled?: boolean; transport?: Transport; now?: Date } = {}
): void {
  try {
    // Presentation mode (Titan #948) demonstrates the flow: it must not inflate the funnel.
    if (!(options.enabled ?? (metricsEnabled() && !isPresentationActive()))) return
    const url = `${API_BASE}${METRICS_PATH}`
    const body = JSON.stringify(buildMetricPayload(event, step, options.now))
    const transport = options.transport ?? defaultTransport()
    if (transport.sendBeacon) {
      try {
        if (transport.sendBeacon(url, new Blob([body], { type: 'application/json' }))) return
      } catch {
        // Some browsers refuse a JSON Blob in sendBeacon: fall back to fetch.
      }
    }
    if (!transport.fetch) return
    transport
      .fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer'
      })
      .catch(() => {})
  } catch {
    // Metrics must never break the journey.
  }
}
