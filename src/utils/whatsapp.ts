import { SITE } from '@/constants/site'
import { isMobile } from './format'

/** The café's own WhatsApp number (digits only, with country code), taken from SITE.phone. */
export const CAFE_WA = SITE.phone.replace(/\D/g, '')

/** wa.me link. With a valid 10-digit Indian mobile it opens that chat; without one WhatsApp lets you pick a contact. */
export const waLink = (mobile: string | null | undefined, text: string): string =>
  `https://wa.me/${mobile && isMobile(mobile) ? '91' + mobile : ''}?text=${encodeURIComponent(text)}`

/** Chat with a full number (country code included), e.g. the café's own WhatsApp. */
export const waChat = (number: string, text: string): string => `https://wa.me/${number}?text=${encodeURIComponent(text)}`
