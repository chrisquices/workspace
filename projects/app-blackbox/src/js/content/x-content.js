import { watchDownloadVisibility } from "@js/content/site-settings.js";
import { createXDownloadButtons } from "@services/x-service.js";
import { renderMediaDownloadButton } from "@js/content/media-control.js";

createXDownloadButtons(renderMediaDownloadButton);

watchDownloadVisibility("x", "blackbox-media-download");
