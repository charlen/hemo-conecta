import { describe, expect, it, vi } from 'vitest'
import {
  BLOOD_TYPES,
  buildDonorPayload,
  CONSENT_TEXT_VERSION,
  DEFERRAL_REASON_CODES,
  mapFieldErrors,
  MESSAGES,
  optOut,
  registerDonor,
  type DonorPayloadInput
} from './donorApi'

const base: DonorPayloadInput = {
  nome: ' Maria da Silva ',
  cepCidade: ' Centro, Curitiba ',
  telefone: '(41) 99999-0000',
  answers: { sex: 'Feminino', age: 34, weight: 62, donatedBefore: true, lastDonationDate: '2026-11-01', permanentCondition: false },
  deferrals: [],
  consent: true,
  acceptedAt: new Date('2026-11-29T14:00:00Z')
}

function response(status: number, body?: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers }
  })
}

describe('buildDonorPayload', () => {
  it('eligible now: exact contract, trimmed, no availability fields', () => {
    expect(buildDonorPayload(base)).toEqual({
      name: 'Maria da Silva',
      phone: '(41) 99999-0000',
      location: 'Centro, Curitiba',
      triage: { sex: 'Feminino', age: 34, donated_before: true, deferrals: [] },
      consent: { whatsapp_contact: true, text_version: CONSENT_TEXT_VERSION, accepted_at: '2026-11-29T14:00:00.000Z' },
      website: ''
    })
  })

  it('never sends the permanent-condition answer, weight or raw dates', () => {
    const json = JSON.stringify(buildDonorPayload({ ...base, answers: { ...base.answers, permanentCondition: true } }))
    expect(json).not.toMatch(/permanent/i)
    expect(json).not.toMatch(/weight|lastDonationDate/)
  })

  it('deferrals: question id as reason_code and the return date as until (YYYY-MM-DD)', () => {
    const payload = buildDonorPayload({
      ...base,
      availableFrom: '2027-03-10',
      deferrals: [
        { questionId: 'lastDonationDate', title: 'Intervalo', reason: 'r', availableFrom: '2027-01-30' },
        { questionId: 'tattooDate', title: 'Tatuagem', reason: 'r', availableFrom: '2027-03-10' },
        { questionId: 'permanentCondition', title: 'x', reason: 'x' }
      ]
    })
    expect(payload.available_from).toBe('2027-03-10')
    expect(payload.availability_note).toBeUndefined()
    expect(payload.triage.deferrals).toEqual([
      { reason_code: 'lastDonationDate', until: '2027-01-30' },
      { reason_code: 'tattooDate', until: '2027-03-10' }
    ])
  })

  it('pregnancy: note instead of a date, deferral without until', () => {
    const payload = buildDonorPayload({
      ...base,
      availabilityNote: 'Disponível para doar após a gestação',
      deferrals: [{ questionId: 'pregnant', title: 'Gestação', reason: 'r', availabilityNote: 'Disponível para doar após a gestação' }]
    })
    expect(payload.available_from).toBeUndefined()
    expect(payload.availability_note).toMatch(/gestação/)
    expect(payload.triage.deferrals).toEqual([{ reason_code: 'pregnant' }])
  })

  it('blood type informed: sent as blood_type with the exact value', () => {
    for (const type of BLOOD_TYPES) {
      const payload = buildDonorPayload({ ...base, bloodType: type })
      expect(payload.blood_type).toBe(type)
      expect(JSON.parse(JSON.stringify(payload)).blood_type).toBe(type)
    }
    expect(BLOOD_TYPES).toEqual(['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'])
  })

  it('"Não sei" (no blood type): the field is omitted, not null or empty', () => {
    const payload = buildDonorPayload({ ...base, bloodType: undefined })
    expect('blood_type' in payload).toBe(false)
    expect(JSON.stringify(payload)).not.toMatch(/blood_type/)
  })

  it('never sends a blood type outside the allowlist', () => {
    // Defensive: a stale or tampered value (e.g. "Não sei", "o+") is dropped instead of causing a 422.
    for (const value of ['Não sei', 'o+', 'AB', '', 'A+ ']) {
      const payload = buildDonorPayload({ ...base, bloodType: value as never })
      expect('blood_type' in payload).toBe(false)
    }
  })

  it('keeps the honeypot value (the backend fakes success and stores nothing)', () => {
    expect(buildDonorPayload({ ...base, website: 'spam' }).website).toBe('spam')
  })

  it('reason codes match the backend allowlist and exclude permanentCondition', () => {
    expect(DEFERRAL_REASON_CODES).toHaveLength(12)
    expect(DEFERRAL_REASON_CODES).not.toContain('permanentCondition')
  })
})

describe('registerDonor', () => {
  const payload = buildDonorPayload(base)

  it('POSTs JSON to the relative endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(201, { id: 'abc', status: 'registered' }))
    await registerDonor(payload, fetchMock)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/donors')
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(init.body)).toEqual(payload)
  })

  it('201 and 200 are success', async () => {
    expect(await registerDonor(payload, vi.fn().mockResolvedValue(response(201, { id: 'a' })))).toEqual({ ok: true, id: 'a', created: true })
    expect(await registerDonor(payload, vi.fn().mockResolvedValue(response(200, { id: 'b' })))).toEqual({ ok: true, id: 'b', created: false })
  })

  it('422 maps backend fields to the form fields', async () => {
    const res = response(422, {
      error: 'validation_failed',
      fields: { phone: 'telefone brasileiro inválido: informe DDD + número (10 ou 11 dígitos)', name: 'deve ter entre 3 e 120 caracteres' }
    })
    const result = await registerDonor(payload, vi.fn().mockResolvedValue(res))
    expect(result).toEqual({
      ok: false,
      kind: 'validation',
      fieldErrors: {
        telefone: 'Telefone brasileiro inválido: informe DDD + número (10 ou 11 dígitos)',
        nome: 'Deve ter entre 3 e 120 caracteres'
      },
      message: MESSAGES.fields
    })
  })

  it('422 on triage fields becomes a general message', async () => {
    const res = response(422, { error: 'validation_failed', fields: { 'triage.age': 'deve estar entre 16 e 69 anos' } })
    const result = await registerDonor(payload, vi.fn().mockResolvedValue(res))
    expect(result).toMatchObject({ ok: false, kind: 'validation', fieldErrors: {}, message: MESSAGES.triage })
  })

  it('429 is a friendly "try again soon" with Retry-After', async () => {
    const result = await registerDonor(payload, vi.fn().mockResolvedValue(response(429, { error: 'rate_limited' }, { 'Retry-After': '42' })))
    expect(result).toEqual({ ok: false, kind: 'rate_limited', retryAfter: 42, message: MESSAGES.rateLimited })
  })

  it.each([500, 502, 503, 403, 400])('%i asks to try again later', async (status) => {
    const result = await registerDonor(payload, vi.fn().mockResolvedValue(new Response('<html>', { status })))
    expect(result).toEqual({ ok: false, kind: 'unavailable', message: MESSAGES.unavailable })
  })

  it('network error asks to try again later', async () => {
    const result = await registerDonor(payload, vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    expect(result).toMatchObject({ ok: false, kind: 'unavailable' })
  })
})

describe('mapFieldErrors', () => {
  it('blood_type errors go to the blood type field', () => {
    expect(mapFieldErrors({ blood_type: 'tipo sanguíneo inválido' })).toEqual({
      fieldErrors: { bloodType: 'Tipo sanguíneo inválido' },
      message: MESSAGES.fields
    })
  })

  it('consent errors go to the consent checkbox', () => {
    expect(mapFieldErrors({ 'consent.whatsapp_contact': 'é preciso autorizar o contato pelo WhatsApp' })).toEqual({
      fieldErrors: { consent: 'É preciso autorizar o contato pelo WhatsApp' },
      message: MESSAGES.fields
    })
  })
})

describe('optOut', () => {
  it('POSTs only the phone and accepts 202', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(202, { status: 'accepted' }))
    expect(await optOut(' (41) 99999-0000 ', fetchMock)).toEqual({ ok: true })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/donors/opt-out')
    expect(JSON.parse(init.body)).toEqual({ phone: '(41) 99999-0000' })
  })

  it('429, 5xx and network errors ask to try again', async () => {
    expect(await optOut('1', vi.fn().mockResolvedValue(response(429, {})))).toMatchObject({ kind: 'rate_limited' })
    expect(await optOut('1', vi.fn().mockResolvedValue(response(500, {})))).toMatchObject({ kind: 'unavailable' })
    expect(await optOut('1', vi.fn().mockRejectedValue(new Error('x')))).toMatchObject({ kind: 'unavailable' })
  })
})
