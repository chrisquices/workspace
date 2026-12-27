import { watchDownloadVisibility } from "@js/content/site-settings.js";
import { createFacebookDownloadButtons } from "@services/facebook-service.js";
import { renderMediaDownloadButton } from "@js/content/media-control.js";

createFacebookDownloadButtons(renderMediaDownloadButton);

watchDownloadVisibility("facebook", "blackbox-media-download");
