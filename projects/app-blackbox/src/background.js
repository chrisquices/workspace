import { registerComfyVideoExpiry } from "@services/comfyui-retention-service.js";
import { registerTikTokDownloads } from "@services/tiktok-service.js";
import { registerXDownloads } from "@services/x-service.js";
import { registerInstagramDownloads } from "@services/instagram-service.js";
import { registerFacebookDownloads } from "@services/facebook-service.js";
import { registerWhatsAppDownloads } from "@services/whatsapp-service.js";
import { startDevelopmentReload } from "@services/development-service.js";
import { registerFeedScheduler } from "@services/feed-scheduler-service.js";
import { registerHiggsfieldChime } from "@services/higgsfield-service.js";
import { registerYouTubeDownloads } from "@services/youtube-download-service.js";
import { registerPornhubTabAudio } from "@services/pornhub-service.js";

import { registerSiteSettings } from "@services/site-settings-service.js";

registerSiteSettings();
registerPornhubTabAudio();

if (__BLACKBOX_DEVELOPMENT__) {
    startDevelopmentReload(__BLACKBOX_DEVELOPMENT__);
}

registerComfyVideoExpiry();
registerTikTokDownloads();
registerXDownloads();
registerInstagramDownloads();
registerFacebookDownloads();
registerWhatsAppDownloads();
registerFeedScheduler();
registerHiggsfieldChime();
registerYouTubeDownloads();

chrome.sidePanel
    .setPanelBehavior({
        openPanelOnActionClick: true,
    })
    .catch(function (error) {
        console.error("Blackbox could not enable the side panel:", error);
    });

chrome.runtime.onInstalled.addListener(function () {
    console.info("Blackbox installed");
});

async function toggleSidepanel(tab) {
    const windowId = tab?.windowId ?? (await chrome.windows.getLastFocused()).id;

    if (!Number.isInteger(windowId) || windowId < 0) return;

    // Read live contexts so the toggle also works after the service worker restarts.
    const panels = await chrome.runtime.getContexts({
        contextTypes: ["SIDE_PANEL"],
        windowIds: [windowId],
    });

    if (panels.length > 0) {
        await chrome.sidePanel.close({
            windowId: windowId,
        });
    } else {
        await chrome.sidePanel.open({
            windowId: windowId,
        });
    }
}

chrome.commands.onCommand.addListener(function (command, tab) {
    if (command !== "toggle-sidepanel") return;

    toggleSidepanel(tab).catch(function (error) {
        console.error("Blackbox could not toggle the side panel:", error);
    });
});
