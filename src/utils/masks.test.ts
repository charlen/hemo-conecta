import { describe, expect, it } from 'vitest'
import { formatLocation, formatPhone, locationError, looksLikeCep, nameError, phoneError } from './masks'

describe('formatPhone', () => {
  it('formats mobiles and landlines as they are typed', () => {
    expect(formatPhone('')).toBe('')
    expect(formatPhone('8')).toBe('(8')
    expect(formatPhone('81')).toBe('(81')
    expect(formatPhone('819')).toBe('(81) 9')
    expect(formatPhone('8198887')).toBe('(81) 9888-7')
    expect(formatPhone('8133334444')).toBe('(81) 3333-4444')
    expect(formatPhone('81988887777')).toBe('(81) 98888-7777')
  })

  it('ignores letters/symbols and extra digits; is stable on formatted input', () => {
    expect(formatPhone('(81) 98888-7777 ramal 2')).toBe('(81) 98888-7777')
    expect(formatPhone('+55 81 9')).toBe('(55) 819')
    expect(formatPhone(formatPhone('41999990000'))).toBe('(41) 99999-0000')
  })

  it('never ends with a separator, so Backspace always removes a digit', () => {
    for (let n = 1; n <= 11; n++) expect(formatPhone('81988887777'.slice(0, n))).toMatch(/\d$/)
  })
})

describe('phoneError', () => {
  it('says what is wrong and gives an example', () => {
    expect(phoneError('')).toMatch(/em branco.*\(81\) 98888-7777/)
    expect(phoneError('(81) 9888')).toMatch(/^Telefone incompleto: .*por exemplo/)
    expect(phoneError('(01) 98888-7777')).toMatch(/DDD não começa com 0/)
    expect(phoneError('(81) 98888-7777')).toBeNull()
    expect(phoneError('(81) 3333-4444')).toBeNull()
  })
})

describe('location (CEP or bairro/cidade)', () => {
  it('masks a CEP and keeps text', () => {
    expect(looksLikeCep('50030')).toBe(true)
    expect(looksLikeCep('Boa Viagem')).toBe(false)
    expect(formatLocation('50030230')).toBe('50030-230')
    expect(formatLocation('500302301')).toBe('50030-230')
    expect(formatLocation('50030')).toBe('50030')
    expect(formatLocation('Rua 7, Recife')).toBe('Rua 7, Recife')
  })

  it('checks CEP length and short text', () => {
    expect(locationError('')).toMatch(/em branco/)
    expect(locationError('5003')).toMatch(/^CEP incompleto: o CEP tem 8 números/)
    expect(locationError('50030-230')).toBeNull()
    expect(locationError('Re')).toMatch(/muito curto/)
    expect(locationError('Centro, Curitiba')).toBeNull()
  })
})

describe('nameError', () => {
  it('asks for the full name', () => {
    expect(nameError(' ')).toMatch(/em branco/)
    expect(nameError('Al')).toMatch(/muito curto/)
    expect(nameError('Ana Souza')).toBeNull()
  })
})
