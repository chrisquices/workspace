import { watchSiteSettings } from "@js/content/site-settings.js";
import { createInstagramDownloadButtons } from "@services/instagram-service.js";
import { navigatePostCarousel } from "@js/content/instagram-carousel.js";
import { setStartVideosWithSound } from "@js/content/instagram-video-sound.js";
import { renderMediaDownloadButton } from "@js/content/media-control.js";

createInstagramDownloadButtons(renderMediaDownloadButton);

const visibilityStyles = new CSSStyleSheet();
let showDownloadButton = true;
let showHomeSidebar = true;
let showMessagesFloatingButton = true;

function syncVisibility() {
    const rules = [];

    if (!showDownloadButton) {
        rules.push("blackbox-media-download[data-site=\"instagram\"] { display: none !important; }");
    }

    if (!showHomeSidebar && location.pathname === "/") {
        rules.push("main div.x1dr59a3.x13vifvy.x7vhb2i.x6bx242 { display: none !important; }");
    }

    if (!showMessagesFloatingButton) {
        rules.push("div[role=\"button\"]:has(> div[aria-label=\"Messages\"] svg[aria-label=\"Messages\"]) { display: none !important; }");
    }

    visibilityStyles.replaceSync(rules.join("\n"));
}

watchSiteSettings(
    "instagram",
    function (settings) {
        if (!document.adoptedStyleSheets.includes(visibilityStyles)) {
            document.adoptedStyleSheets.push(visibilityStyles);
            navigation.addEventListener("currententrychange", syncVisibility);
        }

        showDownloadButton = settings.showDownloadButton;
        showHomeSidebar = settings.showHomeSidebar;
        showMessagesFloatingButton = settings.showMessagesFloatingButton;

        syncVisibility();

        if (settings.enablePostArrowKeys) {
            window.addEventListener("keydown", navigatePostCarousel, true);
        } else {
            window.removeEventListener("keydown", navigatePostCarousel, true);
        }

        setStartVideosWithSound(settings.startVideosWithSound);
    },
);
