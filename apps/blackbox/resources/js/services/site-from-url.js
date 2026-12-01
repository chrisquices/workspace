import {isChatGPTUrl} from './chatgpt-service.js'
import {isTikTokUrl} from './tiktok-service.js'
import {isXUrl} from './x-service.js'
import {isInstagramUrl} from './instagram-service.js'
import {isFacebookUrl} from './facebook-service.js'
import {isWhatsAppUrl} from './whatsapp-service.js'
import {isYouTubeOrigin} from './youtube-source.js'
import { isPornhubUrl } from "@services/pornhub-service.js";

export function resolveSiteFromUrl(url) {
  if (isChatGPTUrl(url)) return 'chatgpt'
  if (isTikTokUrl(url)) return 'tiktok'
  if (isXUrl(url)) return 'x'
  if (isInstagramUrl(url)) return 'instagram'
  if (isFacebookUrl(url)) return 'facebook'
  if (isWhatsAppUrl(url)) return 'whatsapp'
  let address
  try {
    address = new URL(url)
  } catch {
    return null
  }
  if (address.origin === 'https://higgsfield.ai') return 'higgsfield'
  if (isYouTubeOrigin(address.origin)) return 'youtube'
  if (isPornhubUrl(url)) return 'pornhub'

  return null
}
