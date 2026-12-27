import { watchDownloadVisibility } from "@js/content/site-settings.js";
import { createTikTokDownloadButtons } from "@services/tiktok-service.js";
import { renderMediaDownloadButton } from "@js/content/media-control.js";

createTikTokDownloadButtons(renderMediaDownloadButton);

watchDownloadVisibility("tiktok", "blackbox-video-download");
