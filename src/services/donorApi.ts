import type { Answers, Deferral, IsoDate, QuestionId, Sex } from '../domain/eligibility'

/**
 * Client of the hemo-conecta-backend (Titan #857, #816).
 *
 * Calls are relative (`/api/v1/...`): in production nginx proxies `/api/` to the private
 * backend, so the browser only talks to the landing's own origin. `VITE_API_BASE` (build
 * time) can point to a full backend URL in development; that origin must then be in the
 * backend's ALLOWED_ORIGINS.
 */
export const API_BASE: string = (import.meta.env.VITE_API_BASE ?? '').replace(/\/+$/, '')

/** Version id of the consent text shown on the form; sent as `consent.text_version`. */
export const CONSENT_TEXT_VERSION = '2026-11-29-v2'

/** Consent text shown next to the checkbox (version {@link CONSENT_TEXT_VERSION}). */
export const CONSENT_TEXT =
  'Autorizo o hemocentro a entrar em contato comigo pelo WhatsApp sobre doação de sangue. Posso cancelar quando quiser.'

/**
 * Question ids the backend accepts as `deferrals[].reason_code`. `permanentCondition` is
 * deliberately absent: it is a sensitive health answer and is never sent.
 */
export const DEFERRAL_REASON_CODES: readonly QuestionId[] = [
  'lastDonationDate',
  'pregnant',
  'recentBirth',
  'birthDate',
  'breastfeeding',
  'tattoo',
  'tattooDate',
  'surgery',
  'surgeryDate',
  'transfusion',
  'transfusionDate',
  'malariaTravel'
]

/**
 * ABO/Rh blood types the backend accepts as `blood_type` (Titan #815), in the order shown
 * on the form. Any other value is a 422; "Não sei" is not a value: the field is omitted.
 */
export const BLOOD_TYPES = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'] as const
export type BloodType = (typeof BLOOD_TYPES)[number]

export function isBloodType(value: unknown): value is BloodType {
  return typeof value === 'string' && (BLOOD_TYPES as readonly string[]).includes(value)
}

/** Exact body of `POST /api/v1/donors` (the backend rejects unknown fields at any level). */
export type DonorPayload = {
  name: string
  phone: string
  location: string
  /** Optional; omitted when the person does not know it ("Não sei"). */
  blood_type?: BloodType
  available_from?: IsoDate
  availability_note?: string
  triage: {
    sex?: Sex
    age?: number
    donated_before?: boolean
    deferrals: { reason_code: QuestionId; until?: IsoDate }[]
  }
  consent: {
    whatsapp_contact: boolean
    text_version: string
    accepted_at: string
  }
  /** Honeypot: always empty for people (hidden field). */
  website: string
}

export type DonorPayloadInput = {
  nome: string
  cepCidade: string
  telefone: string
  /** Undefined = "Não sei". */
  bloodType?: BloodType
  answers: Answers
  deferrals: Deferral[]
  availableFrom?: IsoDate
  availabilityNote?: string
  consent: boolean
  /** Moment the person confirmed the consent (defaults to now). */
  acceptedAt?: Date
  website?: string
}

/** Maps the flow state to the backend contract. Never includes the permanent-condition answer. */
export function buildDonorPayload(input: DonorPayloadInput): DonorPayload {
  const { answers } = input
  const payload: DonorPayload = {
    name: input.nome.trim(),
    phone: input.telefone.trim(),
    location: input.cepCidade.trim(),
    ...(isBloodType(input.bloodType) ? { blood_type: input.bloodType } : {}),
    triage: {
      sex: answers.sex,
      age: answers.age === undefined ? undefined : Math.trunc(answers.age),
      donated_before: answers.donatedBefore,
      deferrals: input.deferrals
        .filter((d) => DEFERRAL_REASON_CODES.includes(d.questionId))
        .map((d) => (d.availableFrom ? { reason_code: d.questionId, until: d.availableFrom } : { reason_code: d.questionId }))
    },
    consent: {
      whatsapp_contact: input.consent,
      text_version: CONSENT_TEXT_VERSION,
      accepted_at: (input.acceptedAt ?? new Date()).toISOString()
    },
    website: input.website ?? ''
  }
  if (input.availableFrom) payload.available_from = input.availableFrom
  else if (input.availabilityNote) payload.availability_note = input.availabilityNote
  return payload
}

/** Form fields that can show a server message inline. */
export type FormField = 'nome' | 'telefone' | 'cepCidade' | 'bloodType' | 'consent'

/** Backend field (dot notation) → form field. Anything else is a general error. */
const FIELD_MAP: Record<string, FormField> = {
  name: 'nome',
  phone: 'telefone',
  location: 'cepCidade',
  blood_type: 'bloodType',
  consent: 'consent',
  'consent.whatsapp_contact': 'consent',
  'consent.text_version': 'consent',
  'consent.accepted_at': 'consent'
}

/** Each message says what happened and what to do (Nielsen heuristic 9, Titan #948). */
export const MESSAGES = {
  rateLimited: 'Muitas tentativas seguidas em pouco tempo. Aguarde um minuto e tente de novo: o que você digitou continua aqui.',
  unavailable: 'Não conseguimos enviar agora: a conexão falhou ou o serviço está fora do ar. O que você digitou continua aqui; verifique a internet e tente de novo em alguns instantes.',
  triage: 'Algumas respostas da triagem não puderam ser enviadas. Abra "Suas respostas da triagem", confira e use "Alterar" se precisar; depois tente de novo.',
  fields: 'Alguns dados precisam de correção: veja a mensagem embaixo de cada campo destacado em vermelho.'
} as const

export type ApiFailure =
  | { ok: false; kind: 'validation'; fieldErrors: Partial<Record<FormField, string>>; message: string }
  | { ok: false; kind: 'rate_limited'; retryAfter?: number; message: string }
  | { ok: false; kind: 'unavailable'; message: string }

export type RegisterResult = { ok: true; id: string; created: boolean } | ApiFailure

function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text
}

/** Splits the backend `fields` of a 422 into inline form errors and a general message. */
export function mapFieldErrors(fields: Record<string, string>): { fieldErrors: Partial<Record<FormField, string>>; message: string } {
  const fieldErrors: Partial<Record<FormField, string>> = {}
  let other = false
  for (const [key, message] of Object.entries(fields)) {
    const field = FIELD_MAP[key]
    if (!field) {
      other = true
      continue
    }
    fieldErrors[field] ??= capitalize(String(message))
  }
  return { fieldErrors, message: other ? MESSAGES.triage : MESSAGES.fields }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

async function post(path: string, body: unknown, fetchImpl: FetchLike): Promise<Response | undefined> {
  try {
    return await fetchImpl(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      credentials: 'omit'
    })
  } catch {
    return undefined
  }
}

async function readJson(res: Response): Promise<Record<string, unknown> | undefined> {
  try {
    const data: unknown = await res.json()
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

function rateLimited(res: Response): ApiFailure {
  const seconds = Number(res.headers.get('Retry-After'))
  return {
    ok: false,
    kind: 'rate_limited',
    retryAfter: Number.isFinite(seconds) && seconds > 0 ? seconds : undefined,
    message: MESSAGES.rateLimited
  }
}

const unavailable: ApiFailure = { ok: false, kind: 'unavailable', message: MESSAGES.unavailable }

/** `POST /api/v1/donors`: 201 (new) or 200 (same phone, updated) are success. */
export async function registerDonor(payload: DonorPayload, fetchImpl: FetchLike = fetch): Promise<RegisterResult> {
  const res = await post('/api/v1/donors', payload, fetchImpl)
  if (!res) return unavailable
  if (res.status === 201 || res.status === 200) {
    const data = await readJson(res)
    return { ok: true, id: typeof data?.id === 'string' ? data.id : '', created: res.status === 201 }
  }
  if (res.status === 422) {
    const data = await readJson(res)
    const fields = data?.fields
    if (fields && typeof fields === 'object') {
      return { ok: false, kind: 'validation', ...mapFieldErrors(fields as Record<string, string>) }
    }
    return { ok: false, kind: 'validation', fieldErrors: {}, message: MESSAGES.triage }
  }
  if (res.status === 429) return rateLimited(res)
  // 400/403/413 (should not happen from this form), 5xx and proxy errors: retry later.
  return unavailable
}

export type OptOutResult = { ok: true } | ApiFailure

/**
 * `POST /api/v1/donors/opt-out`. The backend answers 202 whether or not the phone exists,
 * and the page always shows the same neutral confirmation. Only 429 and server/network
 * failures (or any other non-2xx) ask the person to try again: a revocation must not be
 * lost silently.
 */
export async function optOut(phone: string, fetchImpl: FetchLike = fetch): Promise<OptOutResult> {
  const res = await post('/api/v1/donors/opt-out', { phone: phone.trim() }, fetchImpl)
  if (!res) return unavailable
  if (res.status === 429) return rateLimited(res)
  return res.ok ? { ok: true } : unavailable
}
