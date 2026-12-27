import { siteSettings, siteSettingKey } from "@/config/site-settings.js";
import { KEY_PORNHUB_VIEWED_RESET } from "@/config/storage-keys.js";
import { readStoredSettings } from "@repositories/settings-repository.js";
import { resolveSiteFromUrl } from "@services/site-from-url.js";

export function registerSiteSettings() {
    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (message?.type !== "site-settings:read" || sender.id !== chrome.runtime.id || sender.frameId !== 0) {
            return;
        }

        const site = resolveSiteFromUrl(sender.url);

        if (!site || site !== message.site) return;

        const entries = Object.entries(siteSettings[site]);
        const keys = entries.map(function ([name]) { return (siteSettingKey(site, name)); });

        if (site === "pornhub") {
            keys.push(KEY_PORNHUB_VIEWED_RESET);
        }

        readStoredSettings(keys)
            .then(function (stored) {
                const values = Object.fromEntries(entries.map(function ([name, { defaultValue }]) {
                    const value = stored[siteSettingKey(site, name)];

                    return [name, typeof value === "boolean" ? value : defaultValue];
                }));

                if (site === "pornhub") {
                    values.viewedHistoryReset = stored[KEY_PORNHUB_VIEWED_RESET];
                }

                respond(values);
            })
            .catch(function () { return (respond(null)); });

        return true;
    });

    chrome.storage.onChanged.addListener(async function (changes, area) {
        if (area !== "local") return;

        const sites = new Set();

        if (Object.hasOwn(changes, KEY_PORNHUB_VIEWED_RESET)) {
            sites.add("pornhub");
        }

        for (const key of Object.keys(changes)) {
            const [site, name] = key.split(".");

            if (Object.hasOwn(siteSettings, site) && Object.hasOwn(siteSettings[site], name)) {
                sites.add(site);
            }
        }

        if (!sites.size) return;

        for (const tab of await chrome.tabs.query({})) {
            if (sites.has(resolveSiteFromUrl(tab.url))) {

                // A tab may be navigating or still running an older content script.
                void chrome.tabs
                    .sendMessage(tab.id, {
                        type: "site-settings:refresh",
                    }, {
                        frameId: 0,
                    })
                    .catch(function () {});
            }
        }
    });
}
