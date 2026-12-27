import { withMediaDocument } from "@services/offscreen-media-service.js";

const activeStatuses = new Set(["queued", "in_progress"]);
const finishedStatuses = new Set(["completed", "failed", "canceled", "cancelled"]);
const gridCardSelectors = {
    image: "[data-masonry-index] [data-asset-id]",
    video: "[data-asset-grid-scroll='true'] [data-asset-id]:not([data-masonry-index] [data-asset-id])",
};
export const higgsfieldFinishedMessage = "higgsfield:jobs-finished";

export function getHiggsfieldGenerationTab(value) {
    try {
        const { origin, pathname } = new URL(value);

        if (origin !== "https://higgsfield.ai") return null;
        if (pathname === "/ai/image") return "image";
        if (pathname === "/ai/video") return "video";

        return null;
    } catch {
        return null;
    }
}

export function watchHiggsfieldJobs(tab, onFinished) {
    const pending = new Set();
    const selector = gridCardSelectors[tab];
    let scanTimer;

    function scan() {
        scanTimer = undefined;
        const hadPendingJobs = pending.size > 0;
        const active = new Set();
        const finished = new Set();

        for (const card of document.querySelectorAll(selector)) {
            const { assetId, assetStatus, jobStatus } = card.dataset;

            if (!assetId) continue;

            const status = jobStatus || assetStatus;
            const finishedVideo = tab === "video"
                && (status === "nsfw" || (!status && card.matches("figure[data-cell-id]")));

            if (activeStatuses.has(status)) {
                active.add(assetId);
            }

            if (finishedStatuses.has(status) || finishedVideo) {
                finished.add(assetId);
            }
        }

        for (const id of active) pending.add(id);

        for (const id of finished) {
            if (!active.has(id)) pending.delete(id);
        }

        if (hadPendingJobs && pending.size === 0) {
            onFinished();
        }
    }

    const observer = new MutationObserver(function () {
        if (scanTimer === undefined) {
            scanTimer = setTimeout(scan, 100);
        }
    });

    observer.observe(document, {
        subtree: true,
        childList: true,
        attributeFilter: [
            "data-asset-id",
            "data-asset-status",
            "data-job-status",
            "data-masonry-index",
            "data-asset-grid-scroll",
            "data-cell-id",
        ],
    });
    scan();

    return function stopWatching() {
        observer.disconnect();
        clearTimeout(scanTimer);
    };
}

export function registerHiggsfieldChime() {
    async function injectWatcher(tab) {
        if (!getHiggsfieldGenerationTab(tab.url)) return;

        try {
            await chrome.scripting.executeScript({
                target: {
                    tabId: tab.id,
                },
                files: ["higgsfield-content.js"],
            });
        } catch {

            // The tab may close or navigate away before injection.
        }
    }

    async function watchOpenTabs() {
        const tabs = await chrome.tabs.query({
            url: "https://higgsfield.ai/ai/*",
        });

        await Promise.all(tabs.map(injectWatcher));
    }

    chrome.tabs.onUpdated.addListener(function (tabId, change, tab) {
        if (change.url || change.status === "complete") {
            void injectWatcher(tab);
        }
    });
    chrome.runtime.onInstalled.addListener(watchOpenTabs);
    chrome.runtime.onStartup.addListener(watchOpenTabs);

    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (message?.type !== higgsfieldFinishedMessage || sender.id !== chrome.runtime.id
            || !sender.tab || sender.frameId !== 0) {
            return;
        }

        const tab = getHiggsfieldGenerationTab(sender.url);

        if (!tab) return;

        withMediaDocument(function (send) {
            return send({
                type: "media:play-chime",
                triple: tab === "video",
            });
        })
            .then(respond)
            .catch(function (error) {
                respond({
                    ok: false,
                    error: error.message,
                });
            });

        return true;
    });
}
