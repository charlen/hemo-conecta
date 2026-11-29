import type { IsoDate } from '../domain/eligibility'

/**
 * What the registration would send to the blood center (no backend yet; consent and
 * submission are out of scope, Titan 816/857). `availableFrom` tells the blood center from
 * when it can call the person (Titan #936); `availabilityNote` replaces it for pregnancy.
 */
export type Registration = {
  nome: string
  cepCidade: string
  telefone: string
  availableFrom?: IsoDate
  availabilityNote?: string
  notices: string[]
}

type RegistrationInput = {
  nome?: string
  cepCidade?: string
  telefone?: string
  availableFrom?: IsoDate
  availabilityNote?: string
  notices: string[]
}

export function buildRegistration(input: RegistrationInput): Registration {
  const registration: Registration = {
    nome: (input.nome ?? '').trim(),
    cepCidade: (input.cepCidade ?? '').trim(),
    telefone: (input.telefone ?? '').trim(),
    notices: [...input.notices]
  }
  if (input.availableFrom) registration.availableFrom = input.availableFrom
  else if (input.availabilityNote) registration.availabilityNote = input.availabilityNote
  return registration
}
