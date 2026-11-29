/** Pre-filled pt-BR messages used to invite other people to donate (Titan #935). */
export const SHARE_MESSAGES = {
  campaign: 'Doar sangue salva vidas! Faça a pré-triagem do Hemo Conecta e descubra em poucos minutos se você pode doar:',
  referral: 'Lembrei de você: uma doação de sangue pode salvar até quatro vidas. Faça a pré-triagem do Hemo Conecta e veja se você pode doar:'
} as const

/**
 * WhatsApp share link (wa.me) with the message and the site URL pre-filled.
 * The person picks the contact or group inside WhatsApp; nothing is stored or sent by us.
 */
export function whatsappShareUrl(message: string, siteUrl: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${message} ${siteUrl}`.trim())}`
}

/** Public URL of the site, from the current origin (e.g. http://192.168.0.15:8051/). */
export function siteUrl(): string {
  return typeof window === 'undefined' ? '' : `${window.location.origin}/`
}
