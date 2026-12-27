import { siteSettings, siteSettingKey } from "@/config/site-settings.js";
import { readStoredSettings } from "@repositories/settings-repository.js";

const muteSetting = siteSettingKey("pornhub", "muteBackgroundTabs");
const mutedTabsKey = "pornhub.backgroundMutedTabs";

function getPornhubUrl(value) {
    try {
        const url = new URL(value);

        return url.protocol === "https:" && /(^|\.)pornhub\.com$/.test(url.hostname) ? url : null;
    } catch {
        return null;
    }
}

export function isPornhubUrl(value) {
    return Boolean(getPornhubUrl(value));
}

export function isPornhubWatchPage(value) {
    const url = getPornhubUrl(value);

    return url?.pathname === "/view_video.php" && Boolean(url.searchParams.get("viewkey"));
}

export function registerPornhubTabAudio() {
    let requested = false;
    let syncing = false;

    async function sync() {
        const [settings, session, tabs, lastFocused] = await Promise.all([
            readStoredSettings([muteSetting]),
            chrome.storage.session.get(mutedTabsKey),
            chrome.tabs.query({}),
            chrome.windows
                .getLastFocused()
                .catch(function () {
                    return null;
                }),
        ]);
        const saved = settings[muteSetting];
        const enabled = typeof saved === "boolean" ? saved : siteSettings.pornhub.muteBackgroundTabs.defaultValue;
        const tracked = new Set(session[mutedTabsKey] ?? []);
        const owned = new Set();
        const updates = new Map();

        for (const tab of tabs) {
            const watchPage = isPornhubWatchPage(tab.url);
            const mutedByBlackbox = tab.mutedInfo?.muted && tab.mutedInfo.reason === "extension"
                && tab.mutedInfo.extensionId === chrome.runtime.id;
            const ownsMute = mutedByBlackbox && tracked.has(tab.id);
            const active = tab.active && (!lastFocused || tab.windowId === lastFocused.id);
            const shouldMute = enabled && watchPage && !active;

            if (ownsMute) owned.add(tab.id);

            if (shouldMute && !tab.mutedInfo?.muted) {
                owned.add(tab.id);
                updates.set(tab.id, true);
            } else if (!shouldMute && ownsMute) {
                updates.set(tab.id, false);
            }
        }

        // Record ownership before muting so navigation can release it after a worker restart.
        const changed = owned.size !== tracked.size || [...owned].some(function (id) {
            return !tracked.has(id);
        });

        if (changed) {
            await chrome.storage.session.set({
                [mutedTabsKey]: [...owned],
            });
        }

        const changes = Array.from(
            updates,
            async function ([id, muted]) {
                try {
                    await chrome.tabs.update(id, {
                        muted: muted,
                    });
                } catch {

                    // A tab may have closed since the query.
                }
            },
        );

        await Promise.all(changes);
    }

    async function requestSync() {
        requested = true;

        if (syncing) return;

        syncing = true;

        try {
            while (requested) {
                requested = false;

                await sync();
            }
        } catch (error) {
            console.warn("Blackbox could not update Pornhub tab audio.", error);
        } finally {
            syncing = false;
        }
    }

    chrome.tabs.onActivated.addListener(requestSync);
    chrome.tabs.onAttached.addListener(requestSync);
    chrome.tabs.onRemoved.addListener(requestSync);
    chrome.windows.onFocusChanged.addListener(requestSync);
    chrome.tabs.onUpdated.addListener(function (_id, change) {
        if (change.url || change.status === "complete") {
            void requestSync();
        }
    });
    chrome.storage.onChanged.addListener(function (changes, area) {
        if (area === "local" && Object.hasOwn(changes, muteSetting)) {
            void requestSync();
        }
    });

    void requestSync();
}
