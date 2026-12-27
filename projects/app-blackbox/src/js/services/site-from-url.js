import { isChatGPTUrl } from "@services/chatgpt-service.js";
import { isTikTokUrl } from "@services/tiktok-service.js";
import { isXUrl } from "@services/x-service.js";
import { isInstagramUrl } from "@services/instagram-service.js";
import { isFacebookUrl } from "@services/facebook-service.js";
import { isWhatsAppUrl } from "@services/whatsapp-service.js";
import { isYouTubeOrigin } from "@services/youtube-source.js";
import { isPornhubUrl } from "@services/pornhub-service.js";

export function resolveSiteFromUrl(url) {
    if (isChatGPTUrl(url)) return "chatgpt";
    if (isTikTokUrl(url)) return "tiktok";
    if (isXUrl(url)) return "x";
    if (isInstagramUrl(url)) return "instagram";
    if (isFacebookUrl(url)) return "facebook";
    if (isWhatsAppUrl(url)) return "whatsapp";

    let address;

    try {
        address = new URL(url);
    } catch {
        return null;
    }

    if (address.origin === "https://higgsfield.ai") {
        return "higgsfield";
    }

    if (isYouTubeOrigin(address.origin)) return "youtube";
    if (isPornhubUrl(url)) return "pornhub";

    return null;
}
