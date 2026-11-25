import {markViewedVideos} from './pornhub-viewed.js';
import {watchSiteSettings} from './site-settings.js';

const styles = new CSSStyleSheet();
document.adoptedStyleSheets.push(styles);
let resetViewedVideos;

watchSiteSettings('pornhub', ({showViewedOverlay, showComments, showCategories, showTags, showVideoDetails, viewedHistoryReset}) => {
    const rules = [];
    if (!showViewedOverlay) rules.push('a[data-blackbox-viewed] > span[data-blackbox-viewed-overlay] { display: none !important; }');
    if (location.pathname === '/view_video.php' && new URLSearchParams(location.search).get('viewkey')) {
        const about = '#vpContentContainer .about-tab';
        const row = about + ' .video-detailed-info > .video-info-row';
        if (!showComments) rules.push('#vpContentContainer #under-player-comments { display: none !important; }');
        rules.push(row + ':has(> .categoriesWrapper) { display: ' + (showCategories ? 'flex' : 'none') + ' !important; }');
        rules.push(row + ':has(> .tagsWrapper) { display: ' + (showTags ? 'flex' : 'none') + ' !important; }');
        // The switches control these rows directly, including rows inside the site's accordion.
        rules.push(row + ':not(.userRow, .moreActions):not(:has(> .categoriesWrapper, > .tagsWrapper)) { display: ' + (showVideoDetails ? 'flex' : 'none') + ' !important; }');
        rules.push(about + ' > .show-more-btn { display: none !important; }');
        rules.push(row + '.moreActions:has(a, button) { display: flex !important; }');
    }
    styles.replaceSync(rules.join('\n'));
    if (resetViewedVideos) resetViewedVideos(viewedHistoryReset);
    else resetViewedVideos = markViewedVideos(viewedHistoryReset);
});
