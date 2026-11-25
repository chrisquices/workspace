import {watchSiteSettings} from './site-settings.js';
import {higgsfieldFinishedMessage, isHiggsfieldUrl, watchHiggsfieldImageJobs} from '../services/higgsfield-service.js';
import {watchHiggsfieldSelectionToolbar} from './higgsfield-selection.js';

const installed = Symbol.for('blackbox.higgsfield-watcher');

async function notifyFinished() {
    if (!isHiggsfieldUrl(location.href) || !chrome.runtime?.id) return;

    try {
        const result = await chrome.runtime.sendMessage({type: higgsfieldFinishedMessage});
        if (!result?.ok) throw new Error(result?.error || 'The chime did not play.');
    } catch (error) {
        console.warn('Blackbox could not play the Higgsfield chime:', error);
    }
}

if (isHiggsfieldUrl(location.href) && !globalThis[installed]) {
    globalThis[installed] = true;
    const composerStyles = new CSSStyleSheet();
    // Override the inline cap while keeping the viewport and sidebar limits.
    composerStyles.replaceSync(`
        [data-tour-anchor="tour-image-form"][data-slot="composer-frame"] {
            max-width: min(calc(100vw - 32px - var(--cinematic-right-sidebar-width, 0px)), 1200px) !important;
        }
    `);
    let settings;
    let stopJobs;
    let stopToolbar;

    function syncImagePage() {
        if (!settings) return;
        const active = isHiggsfieldUrl(location.href);
        const showWideComposer = active && settings.showWideComposer;
        if (showWideComposer !== document.adoptedStyleSheets.includes(composerStyles)) {
            if (showWideComposer) document.adoptedStyleSheets.push(composerStyles);
            else document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => sheet !== composerStyles);
        }
        if (active && settings.showCompletionAlert) {
            stopJobs ??= watchHiggsfieldImageJobs(notifyFinished);
        } else {
            stopJobs?.();
            stopJobs = undefined;
        }
        if (active && settings.showSelectAll) {
            stopToolbar ??= watchHiggsfieldSelectionToolbar();
        } else {
            stopToolbar?.();
            stopToolbar = undefined;
        }
    }

    navigation.addEventListener('currententrychange', syncImagePage);
    watchSiteSettings('higgsfield', values => {
        settings = values;
        syncImagePage();
    });
}
