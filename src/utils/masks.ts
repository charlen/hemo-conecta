/**
 * Input masks and client-side checks for the contact fields (Nielsen heuristic 5, error
 * prevention, Titan #948). Masks never add trailing separators, so Backspace always removes
 * a digit. The backend still validates everything (422).
 */

const onlyDigits = (value: string) => value.replace(/\D/g, '')

/** "81988887777" → "(81) 98888-7777"; landlines "(81) 3333-4444". Keeps at most 11 digits. */
export function formatPhone(value: string): string {
  const d = onlyDigits(value).slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  const ddd = d.slice(0, 2)
  const rest = d.slice(2)
  if (rest.length <= 4) return `(${ddd}) ${rest}`
  const split = rest.length === 9 ? 5 : 4
  return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`
}

/** Message (what happened + how to fix) or null when the phone has DDD + 8 or 9 digits. */
export function phoneError(value: string): string | null {
  const d = onlyDigits(value)
  if (d.length === 0) return 'Telefone em branco: informe o DDD e o número do WhatsApp, por exemplo (81) 98888-7777.'
  if (d.length < 10) return 'Telefone incompleto: informe o DDD (2 números) e o número (8 ou 9 números), por exemplo (81) 98888-7777.'
  if (d.startsWith('0')) return 'O DDD não começa com 0: informe só os 2 números do DDD, por exemplo (81) 98888-7777.'
  return null
}

/** Looks like a CEP when there are digits and no letters. */
export function looksLikeCep(value: string): boolean {
  return /\d/.test(value) && !/[a-zA-ZÀ-ÿ]/.test(value)
}

/** "50030230" → "50030-230" when the field holds a CEP; text (bairro/cidade) is kept. */
export function formatLocation(value: string): string {
  if (!looksLikeCep(value)) return value
  const d = onlyDigits(value).slice(0, 8)
  return d.length <= 5 ? d : `${d.slice(0, 5)}-${d.slice(5)}`
}

/** Message or null for "CEP ou Bairro/Cidade". */
export function locationError(value: string): string | null {
  const text = value.trim()
  if (!text) return 'Local em branco: informe o CEP (8 números) ou o bairro e a cidade, por exemplo Boa Viagem, Recife.'
  if (looksLikeCep(text) && onlyDigits(text).length !== 8) {
    return 'CEP incompleto: o CEP tem 8 números, por exemplo 50030-230. Se não souber, escreva o bairro e a cidade.'
  }
  if (!looksLikeCep(text) && text.length < 3) return 'Local muito curto: escreva o bairro e a cidade, por exemplo Boa Viagem, Recife.'
  return null
}

/** Message or null for "Nome completo". */
export function nameError(value: string): string | null {
  const text = value.trim()
  if (!text) return 'Nome em branco: escreva seu nome completo, como no documento.'
  if (text.length < 3) return 'Nome muito curto: escreva seu nome completo, como no documento.'
  return null
}
