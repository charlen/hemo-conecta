import { SHARE_MESSAGES, siteUrl, whatsappShareUrl } from '../../utils/share'
import { track } from '../../services/metrics'

const linkBase =
  'inline-flex items-center justify-center gap-3 px-6 py-4 min-h-[56px] text-xl font-semibold rounded-2xl text-center focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2'

function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" />
    </svg>
  )
}

/**
 * "Compartilhar no WhatsApp" (campaign) and "Indicar alguém" (referral) links: wa.me with a
 * pt-BR message and the site URL (Titan #935). Nothing is stored or sent by us.
 */
export function ShareLinks() {
  const url = siteUrl()
  return (
    <div className="flex flex-col sm:flex-row gap-4">
      <a
        href={whatsappShareUrl(SHARE_MESSAGES.campaign, url)}
        onClick={() => track('share_click')}
        target="_blank"
        rel="noopener noreferrer"
        className={`${linkBase} bg-[#15803d] text-white hover:bg-[#166534]`}
      >
        <WhatsAppIcon />
        Compartilhar no WhatsApp
        <span className="sr-only"> (abre em nova aba)</span>
      </a>
      <a
        href={whatsappShareUrl(SHARE_MESSAGES.referral, url)}
        onClick={() => track('share_click')}
        target="_blank"
        rel="noopener noreferrer"
        className={`${linkBase} bg-white border-[3px] border-[#15803d] text-[#14532d] hover:bg-green-50`}
      >
        Indicar alguém
        <span className="sr-only"> pelo WhatsApp (abre em nova aba)</span>
      </a>
    </div>
  )
}
