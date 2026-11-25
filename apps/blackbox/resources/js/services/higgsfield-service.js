import {withMediaDocument} from './offscreen-media-service.js';

const activeStatuses = new Set(['queued', 'in_progress']);
const finishedStatuses = new Set(['completed', 'failed', 'canceled', 'cancelled']);
const gridCardSelector = '[data-masonry-index] [data-asset-id]';
export const higgsfieldFinishedMessage = 'higgsfield:jobs-finished';

export function isHiggsfieldUrl(value) {
    try {
        const { origin, pathname } = new URL(value);

        return origin === 'https://higgsfield.ai' && pathname === '/ai/image';
    } catch {
        return false;
    }
}

export function watchHiggsfieldImageJobs(onFinished) {
    const pending = new Set();
    let scanTimer;

    function scan() {
        scanTimer = undefined;
        const hadPendingJobs = pending.size > 0;
        const active = new Set();
        const finished = new Set();

        for (const card of document.querySelectorAll(gridCardSelector)) {
            const { assetId, assetStatus, jobStatus } = card.dataset;
            if (!assetId) continue;

            const status = jobStatus || assetStatus;
            if (activeStatuses.has(status)) active.add(assetId);
            if (finishedStatuses.has(status)) finished.add(assetId);
        }

        for (const id of active) pending.add(id);
        for (const id of finished) {
            if (!active.has(id)) pending.delete(id);
        }

        if (hadPendingJobs && pending.size === 0) onFinished();
    }

    const observer = new MutationObserver(function () {
        if (scanTimer === undefined) scanTimer = setTimeout(scan, 100);
    });

    observer.observe(document, {
        subtree: true,
        childList: true,
        attributeFilter: ['data-asset-id', 'data-asset-status', 'data-job-status', 'data-masonry-index'],
    });
    scan();

    return function stopWatching() {
        observer.disconnect();
        clearTimeout(scanTimer);
    };
}

export function registerHiggsfieldChime() {
    async function injectWatcher(tab) {
        if (!isHiggsfieldUrl(tab.url)) return;

        try {
            await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['higgsfield-content.js']});
        } catch {
            // The tab may close or navigate away before injection.
        }
    }

    async function watchOpenTabs() {
        const tabs = await chrome.tabs.query({url: 'https://higgsfield.ai/ai/image*'});
        await Promise.all(tabs.map(injectWatcher));
    }

    chrome.tabs.onUpdated.addListener(function (tabId, change, tab) {
        if (change.url || change.status === 'complete') void injectWatcher(tab);
    });
    chrome.runtime.onInstalled.addListener(watchOpenTabs);
    chrome.runtime.onStartup.addListener(watchOpenTabs);

    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (message?.type !== higgsfieldFinishedMessage || sender.id !== chrome.runtime.id
            || !sender.tab || sender.frameId !== 0 || !isHiggsfieldUrl(sender.url)) return;

        withMediaDocument(send => send({type: 'media:play-chime'})).then(respond).catch(error => {
            respond({ok: false, error: error.message});
        });

        return true;
    });
}
