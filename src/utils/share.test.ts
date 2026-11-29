import { describe, expect, it } from 'vitest'
import { SHARE_MESSAGES, siteUrl, whatsappShareUrl } from './share'

describe('whatsappShareUrl', () => {
  it('builds a wa.me link with the encoded message and site URL', () => {
    const url = whatsappShareUrl('Doe sangue: é rápido!', 'https://hemo.example/')
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    const text = decodeURIComponent(url.slice('https://wa.me/?text='.length))
    expect(text).toBe('Doe sangue: é rápido! https://hemo.example/')
    expect(url).not.toMatch(/ /)
  })

  it('has pt-BR messages for the campaign and the referral', () => {
    expect(SHARE_MESSAGES.campaign).toMatch(/Hemo Conecta/)
    expect(SHARE_MESSAGES.referral).toMatch(/Lembrei de você/)
  })
})

describe('siteUrl', () => {
  it('uses the current origin', () => {
    expect(siteUrl()).toBe(`${window.location.origin}/`)
  })
})
