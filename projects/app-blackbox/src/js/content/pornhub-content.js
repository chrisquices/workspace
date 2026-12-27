import { markViewedVideos } from "@js/content/pornhub-viewed.js";
import { watchSiteSettings } from "@js/content/site-settings.js";
import { setPornhubPlayerOptions } from "@js/content/pornhub-player.js";
import { isPornhubWatchPage } from "@services/pornhub-service.js";

const styles = new CSSStyleSheet();

document.adoptedStyleSheets.push(styles);

let resetViewedVideos;

watchSiteSettings(
    "pornhub",
    function ({
        autoplayVideos,
        focusPlayerOnLoad,
        enlargeSeekPreview,
        showViewedOverlay,
        showComments,
        showCategories,
        showTags,
        showVideoDetails,
        viewedHistoryReset,
    }) {
        const rules = [];
        const videoPage = isPornhubWatchPage(location.href);

        setPornhubPlayerOptions(autoplayVideos && videoPage, focusPlayerOnLoad && videoPage);

        if (!showViewedOverlay) {
            rules.push("a[data-blackbox-viewed] > span[data-blackbox-viewed-overlay] { display: none !important; }");
        }

        if (videoPage) {
            if (enlargeSeekPreview) {
                rules.push(`
                #vpContentContainer #player .mgp_thumbnails > .mgp_rect {
                    scale: 3;
                    transform-origin: center bottom;
                }
            `);
            }

            const about = "#vpContentContainer .about-tab";
            const row = about + " .video-detailed-info > .video-info-row";

            if (!showComments) {
                rules.push("#vpContentContainer #under-player-comments { display: none !important; }");
            }

            rules.push(row + ":has(> .categoriesWrapper) { display: " + (showCategories ? "flex" : "none") + " !important; }");
            rules.push(row + ":has(> .tagsWrapper) { display: " + (showTags ? "flex" : "none") + " !important; }");

            // The switches control these rows directly, including rows inside the site's accordion.
            rules.push(row + ":not(.userRow, .moreActions):not(:has(> .categoriesWrapper, > .tagsWrapper)) { display: " + (showVideoDetails ? "flex" : "none") + " !important; }");
            rules.push(about + " > .show-more-btn { display: none !important; }");
            rules.push(row + ".moreActions:has(a, button) { display: flex !important; }");
        }

        styles.replaceSync(rules.join("\n"));

        if (resetViewedVideos) {
            resetViewedVideos(viewedHistoryReset);
        } else {
            resetViewedVideos = markViewedVideos(viewedHistoryReset);
        }
    },
);
