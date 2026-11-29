import { describe, expect, it } from 'vitest'
import { buildRegistration } from './registration'

const contact = { nome: ' Maria da Silva ', cepCidade: 'Centro, Curitiba', telefone: '(41) 99999-0000', notices: [] }

describe('buildRegistration', () => {
  it('eligible now: no availability fields', () => {
    const r = buildRegistration(contact)
    expect(r).toEqual({ nome: 'Maria da Silva', cepCidade: 'Centro, Curitiba', telefone: '(41) 99999-0000', notices: [] })
    expect('availableFrom' in r).toBe(false)
  })

  it('deferred: stores the date from which the person is available', () => {
    expect(buildRegistration({ ...contact, availableFrom: '2027-06-15' }).availableFrom).toBe('2027-06-15')
  })

  it('pregnancy: stores the note instead of a date', () => {
    const r = buildRegistration({ ...contact, availabilityNote: 'Disponível para doar após a gestação' })
    expect(r.availableFrom).toBeUndefined()
    expect(r.availabilityNote).toMatch(/gestação/)
  })
})
