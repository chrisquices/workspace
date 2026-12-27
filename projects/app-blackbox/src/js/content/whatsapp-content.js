import { watchDownloadVisibility } from "@js/content/site-settings.js";
import { createWhatsAppDownloadButtons } from "@services/whatsapp-service.js";
import { renderMediaDownloadButton } from "@js/content/media-control.js";

createWhatsAppDownloadButtons(renderMediaDownloadButton);

watchDownloadVisibility("whatsapp", "blackbox-media-download");
