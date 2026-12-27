
// Only these site preferences may be read by a site's content script.
const downloads = {
    showDownloadButton: {
        label: "Show download button",
        defaultValue: true,
    },
};

export const siteSettings = {
    pornhub: {
        autoplayVideos: {
            label: "Autoplay Videos",
            defaultValue: true,
        },
        muteBackgroundTabs: {
            label: "Mute Background Tabs",
            defaultValue: true,
        },
        focusPlayerOnLoad: {
            label: "Focus Player on Load",
            defaultValue: true,
        },
        enlargeSeekPreview: {
            label: "Enlarge Seek Preview",
            defaultValue: true,
        },
        showComments: {
            label: "Show comments",
            defaultValue: false,
        },
        showCategories: {
            label: "Show categories",
            defaultValue: false,
        },
        showTags: {
            label: "Show tags",
            defaultValue: false,
        },
        showVideoDetails: {
            label: "Show video details",
            defaultValue: false,
        },
        showViewedOverlay: {
            label: "Show Viewed overlay",
            defaultValue: true,
        },
    },
    facebook: downloads,
    instagram: {
        showDownloadButton: downloads.showDownloadButton,
        showHomeSidebar: {
            label: "Show Home Sidebar",
            defaultValue: true,
        },
        showMessagesFloatingButton: {
            label: "Show Messages Floating Button",
            defaultValue: true,
        },
        enablePostArrowKeys: {
            label: "Enable Left/Right Arrow Keys on Posts",
            defaultValue: false,
        },
        startVideosWithSound: {
            label: "Start Videos with Sound",
            defaultValue: false,
        },
    },
    tiktok: downloads,
    whatsapp: downloads,
    x: downloads,
    youtube: downloads,
    higgsfield: {
        showWideComposer: {
            label: "Show wide composer",
            defaultValue: true,
        },
        showSelectAll: {
            label: "Show Select all button",
            defaultValue: true,
        },
        showCompletionAlert: {
            label: "Show completion alert (sound)",
            defaultValue: true,
        },
    },
    chatgpt: {
        showFiles: {
            label: "Show file library",
            defaultValue: true,
        },
        showPrompt: {
            label: "Show prompt editor",
            defaultValue: true,
        },
    },
    feed: {
        showPostDetails: {
            label: "Show post details",
            defaultValue: true,
        },
        showCheckStatus: {
            label: "Show feed check status",
            defaultValue: true,
        },
    },
    comfyui: {
        showHistory: {
            label: "Show generation history",
            defaultValue: true,
        },
        showReferences: {
            label: "Show reference thumbnails in history",
            defaultValue: true,
        },
    },
};

export function siteSettingKey(site, name) {
    return site + "." + name;
}
