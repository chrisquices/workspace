import { watchSiteSettings } from "@js/content/site-settings.js";
import { getHiggsfieldGenerationTab, higgsfieldFinishedMessage, watchHiggsfieldJobs } from "@services/higgsfield-service.js";
import { watchHiggsfieldSelectionToolbar } from "@js/content/higgsfield-selection.js";

const installed = Symbol.for("blackbox.higgsfield-watcher");

async function notifyFinished() {
    if (!getHiggsfieldGenerationTab(location.href) || !chrome.runtime?.id) {
        return;
    }

    try {
        const result = await chrome.runtime.sendMessage({
            type: higgsfieldFinishedMessage,
        });

        if (!result?.ok) {
            throw new Error(result?.error || "The chime did not play.");
        }
    } catch (error) {
        console.warn("Blackbox could not play the Higgsfield chime:", error);
    }
}

if (getHiggsfieldGenerationTab(location.href) && !globalThis[installed]) {
    globalThis[installed] = true;
    const composerStyles = new CSSStyleSheet();

    // Override the inline cap while keeping the viewport and sidebar limits.
    composerStyles.replaceSync(`
        [data-tour-anchor="tour-image-form"][data-slot="composer-frame"] {
            max-width: min(calc(100vw - 32px - var(--cinematic-right-sidebar-width, 0px)), 1200px) !important;
        }
    `);

    let settings;
    let alertTab = null;
    let stopJobs;
    let stopToolbar;

    function syncGenerationPage() {
        if (!settings) return;

        const tab = getHiggsfieldGenerationTab(location.href);
        const imagePage = tab === "image";
        const showWideComposer = imagePage && settings.showWideComposer;
        const nextAlertTab = settings.showCompletionAlert ? tab : null;

        if (showWideComposer !== document.adoptedStyleSheets.includes(composerStyles)) {
            if (showWideComposer) {
                document.adoptedStyleSheets.push(composerStyles);
            } else {
                document.adoptedStyleSheets = document.adoptedStyleSheets.filter(function (sheet) { return (sheet !== composerStyles); });
            }
        }

        if (alertTab !== nextAlertTab) {
            stopJobs?.();

            alertTab = nextAlertTab;
            stopJobs = alertTab ? watchHiggsfieldJobs(alertTab, notifyFinished) : undefined;
        }

        if (imagePage && settings.showSelectAll) {
            stopToolbar ??= watchHiggsfieldSelectionToolbar();
        } else {
            stopToolbar?.();

            stopToolbar = undefined;
        }
    }

    navigation.addEventListener("currententrychange", syncGenerationPage);
    watchSiteSettings(
        "higgsfield",
        function (values) {
            settings = values;

            syncGenerationPage();
        },
    );
}
