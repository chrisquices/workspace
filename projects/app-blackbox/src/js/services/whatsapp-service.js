import { downloadErrorMessage, mediaDownloadProgress, requestMediaDownload, saveMediaFile, tryMediaCandidates } from "@services/media-download-service.js";

const messages = {
    request: "BLACKBOX_WHATSAPP_QUERY",
    response: "BLACKBOX_WHATSAPP_MEDIA",
    release: "BLACKBOX_WHATSAPP_RELEASE",
    download: "whatsapp:download",
};
const blobPattern = /^blob:https:\/\/web\.whatsapp\.com\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;
const formats = {
    'image/jpeg': "jpg",
    'image/png': "png",
    'image/webp': "webp",
    'image/gif': "gif",
    'image/avif': "avif",
    'video/mp4': "mp4",
    'video/webm': "webm",
    'video/quicktime': "mov",
    'video/3gpp': "3gp",
};
const mediaSelector = "[data-testid=\"status-video\"] video, [data-testid=\"status-image\"] img";

// region --- Site Detection -------------------------------------------------------------------------------------------
export function isWhatsAppUrl(value) {
    try {
        const url = new URL(value);

        return url.origin === "https://web.whatsapp.com" && !url.username && !url.password;
    } catch {
        return false;
    }
}
// endregion

// region --- Status Media ---------------------------------------------------------------------------------------------
function getFilename(media) {
    return `whatsapp-status-${media.id}.${media.extension}`;
}

function getMediaId(source, type) {
    if (typeof source !== "string") return null;

    const blobId = source.match(blobPattern)?.[1];

    if (blobId) return blobId;

    try {
        const url = new URL(source);
        const id = url.searchParams
            .get("key")
            ?.split("_")[2];

        if (type === "video" && isWhatsAppUrl(source) && url.pathname === "/stream/video" && /^[a-f0-9]{16,64}$/i.test(id || "")) {
            return id;
        }
    } catch { /* Only loaded, same-origin playback addresses are supported. */ }

    return null;
}

export function describeWhatsAppMedia(source, blob, type) {
    const id = getMediaId(source, type);
    const mime = blob.type
        ?.split(";")[0]
        .trim()
        .toLowerCase();
    const extension = formats[mime];

    if (!id || !["image", "video"].includes(type) || !extension || !mime.startsWith(`${type}/`) || !blob.size) {
        throw new Error("WhatsApp has not supplied a complete image or video for this status.");
    }

    const media = {
        source: source,
        id: id,
        type: type,
        mime: mime,
        extension: extension,
        size: blob.size,
    };

    media.filename = getFilename(media);

    return media;
}

export function getWhatsAppStatusContext(element) {
    if (element.tagName !== "VIDEO" && element.tagName !== "IMG") {
        return null;
    }

    const type = element.tagName === "VIDEO" ? "video" : "image";
    const scope = element.closest(`[data-testid="status-${type}"]`);

    if (!scope || element.closest("[data-testid=\"status-image-thumbnail\"]")) {
        return null;
    }

    const rect = element.getBoundingClientRect();
    const source = element.currentSrc || element.src || "";

    if (!getMediaId(source, type) || (element.src && source !== element.src)) {
        return null;
    }

    if (rect.width < 140 || rect.height < 140 || rect.bottom <= 0 || rect.right <= 0 || rect.top >= innerHeight || rect.left >= innerWidth) {
        return null;
    }

    if (element.checkVisibility && !element.checkVisibility({
        checkVisibilityCSS: true,
        checkOpacity: true,
    })) {
        return null;
    }

    if (type === "image" && (!element.complete || !element.naturalWidth)) {
        return null;
    }

    if (type === "video" && element.readyState < 2) {
        return null;
    }

    let container = element.parentElement;

    // Keep the shared button on the media frame, above WhatsApp's playback surface.
    for (let parent = container.parentElement; parent && parent !== scope; parent = parent.parentElement) {
        const bounds = parent.getBoundingClientRect();

        if (Math.abs(bounds.width - rect.width) > 4 || Math.abs(bounds.height - rect.height) > 4) {
            break;
        }

        container = parent;
    }

    const viewer = element.closest("[data-testid=\"status-player-uie\"]");
    const overlays = viewer?.querySelectorAll("[data-testid=\"status-caption-text\"], [contenteditable=\"true\"]") || [];
    let bottom = 12;

    // Captions and replies live above the media in another stacking context.
    for (const overlay of overlays) {
        const bounds = overlay.getBoundingClientRect();

        if (!bounds.width || !bounds.height || bounds.top >= rect.bottom || bounds.bottom <= rect.top || bounds.right <= rect.left || bounds.left >= rect.right) {
            continue;
        }

        bottom = Math.max(bottom, rect.bottom - bounds.top + 24);
    }

    bottom = Math.min(bottom, Math.max(12, rect.height - 52));

    return {
        source: source,
        type: type,
        container: container,
        bottom: bottom,
        width: element.videoWidth || element.naturalWidth,
        height: element.videoHeight || element.naturalHeight,
    };
}
// endregion

// region --- Page Observation -----------------------------------------------------------------------------------------
export function createWhatsAppPageObserver() {
    const marker = Symbol.for("blackbox.whatsapp.observer");

    if (window[marker]) return;

    window[marker] = true;
    const files = new Map();
    let preparing = false;

    function release(requestId) {
        const file = files.get(requestId);

        if (!file) return;

        clearTimeout(file.timer);
        URL.revokeObjectURL(file.url);
        files.delete(requestId);
    }

    async function prepare({ requestId, source, mediaType }) {
        if (preparing || files.size) {
            throw new Error("Wait for the current WhatsApp download to finish.");
        }

        const context = [...document.querySelectorAll(mediaSelector)]
            .map(getWhatsAppStatusContext)
            .find(function (context) { return (context?.source === source && context.type === mediaType); });

        if (!context) {
            throw new Error("The status changed or has not finished loading. Click its button again.");
        }

        preparing = true;

        try {

            // Read the loaded blob or WhatsApp's local service-worker playback stream.
            // Retain a separate URL so advancing cannot revoke Chrome's download source.
            const response = await fetch(source);

            if (!response.ok) {
                throw new Error("This status media is no longer available. Open it again.");
            }

            const blob = await response.blob();
            const media = describeWhatsAppMedia(source, blob, mediaType);
            const url = URL.createObjectURL(blob);
            const timer = setTimeout(function () { return (release(requestId)); }, 150000);

            files.set(requestId, {
                url: url,
                timer: timer,
            });

            return Object.assign({}, media, {
                url: url,
                width: context.width,
                height: context.height,
            });
        } finally {
            preparing = false;
        }
    }

    window.addEventListener(
        "message",
        function (event) {
            if (event.source !== window || event.origin !== location.origin || typeof event.data?.requestId !== "string" || event.data.requestId.length > 100) {
                return;
            }

            const { requestId, type } = event.data;

            if (type === messages.release) {
                release(requestId);
            }

            if (type !== messages.request || !getMediaId(event.data.source, event.data.mediaType)) {
                return;
            }

            prepare(event.data)
                .then(function (media) {
                    window.postMessage({
                        type: messages.response,
                        requestId: requestId,
                        media: media,
                    }, location.origin);
                })
                .catch(function (error) {
                    window.postMessage({
                        type: messages.response,
                        requestId: requestId,
                        error: error.message,
                    }, location.origin);
                });
        },
    );
    window.addEventListener(
        "pagehide",
        function () {
            for (const requestId of files.keys()) release(requestId);
        },
    );
}
// endregion

// region --- Media Controls -------------------------------------------------------------------------------------------
export function createWhatsAppDownloadButtons(renderControl) {
    const marker = Symbol.for("blackbox.whatsapp.controls");
    const replaceEvent = "blackbox:whatsapp:replace-controls";

    // Extension reloads leave old isolated-world observers alive in existing tabs.
    document.dispatchEvent(new Event(replaceEvent));

    document
        .querySelectorAll("blackbox-media-download[data-site=\"whatsapp\"]")
        .forEach(function (host) { return (host.remove()); });

    const controls = new Map();
    const resizeObserver = new ResizeObserver(scheduleMount);
    const mutationObserver = new MutationObserver(scheduleMount);
    const events = ["loadeddata", "loadedmetadata", "load", "scroll", "fullscreenchange"];
    let timer;
    let disposed = false;
    let processing = false;

    function dispose() {
        if (disposed) return;

        disposed = true;

        clearTimeout(timer);
        mutationObserver.disconnect();
        resizeObserver.disconnect();

        for (const control of controls.values()) control.destroy();

        controls.clear();

        for (const event of events) document.removeEventListener(event, scheduleMount, true);

        document.removeEventListener(replaceEvent, dispose);
        window.removeEventListener("resize", scheduleMount);
        window.removeEventListener("pagehide", dispose);

        if (window[marker] === dispose) {
            delete window[marker];
        }
    }

    function scheduleMount() {
        if (disposed || timer) return;

        timer = setTimeout(
            function () {
                timer = undefined;

                mount();
            },
            180,
        );
    }

    function mount() {
        if (disposed) return;

        for (const [element, control] of controls) {
            if (element.isConnected) continue;

            control.destroy();
            controls.delete(element);
        }

        for (const element of document.querySelectorAll(mediaSelector)) {
            const context = getWhatsAppStatusContext(element);
            const previous = controls.get(element);

            if (context && previous?.source === context.source && previous.host.isConnected && previous.container === context.container) {
                const bottom = `${context.bottom}px`;

                if (previous.host.style.bottom !== bottom) {
                    previous.host.style.bottom = bottom;
                }

                continue;
            }

            previous?.destroy();
            controls.delete(element);

            if (context) {
                controls.set(element, createControl(element, context));
            }
        }
    }

    function createControl(element, context) {
        const { container, source } = context;
        const host = document.createElement("blackbox-media-download");
        const position = container.style.position;
        const needsPosition = getComputedStyle(container).position === "static";

        if (needsPosition) {
            container.style.position = "relative";
        }

        Object.assign(host.dataset, {
            site: "whatsapp",
            mediaType: context.type,
        });

        host.style.bottom = `${context.bottom}px`;

        for (const event of ["mousedown", "mouseup", "touchstart", "touchend"]) {
            host.addEventListener(
                event,
                function (event) {
                    event.stopPropagation();
                },
            );
        }

        container.append(host);
        resizeObserver.observe(element);

        const control = renderControl(
            host.attachShadow({
                mode: "closed",
            }),
            function (event) {
                if (event.isTrusted) {
                    void submit(element, control.state, host);
                }
            },
            `Download status ${context.type} · Original media`,
        );

        return {
            source: source,
            container: container,
            host: host,

            destroy() {
                control.destroy();
                host.remove();
                resizeObserver.unobserve(element);

                if (needsPosition && container.style.position === "relative") {
                    container.style.position = position;
                }
            },
        };
    }

    function requestMedia(context, requestId) {
        return new Promise(function (resolve, reject) {
            const timer = setTimeout(
                function () {
                    window.removeEventListener("message", receive);
                    reject(new Error("Blackbox could not read this status. Open it again and retry."));
                },
                10000,
            );

            function receive(event) {
                if (event.source !== window || event.origin !== location.origin || event.data?.type !== messages.response || event.data.requestId !== requestId) {
                    return;
                }

                clearTimeout(timer);
                window.removeEventListener("message", receive);

                if (event.data.error) {
                    reject(new Error(event.data.error));
                } else {
                    resolve(event.data.media);
                }
            }

            window.addEventListener("message", receive);
            window.postMessage({
                type: messages.request,
                requestId: requestId,
                source: context.source,
                mediaType: context.type,
            }, location.origin);
        });
    }

    async function submit(element, state, host) {
        const context = getWhatsAppStatusContext(element);

        if (!context || state.processing) return;

        if (processing) {
            host.title = "Wait for the current WhatsApp download to finish.";

            return;
        }

        processing = state.processing = true;
        state.outcome = "";
        state.status = "Preparing this status’s original media…";
        const requestId = crypto.randomUUID();

        try {
            const media = await requestMedia(context, requestId);
            const current = getWhatsAppStatusContext(element);

            if (!element.isConnected || current?.source !== context.source) {
                throw new Error("The status changed. Click its button again.");
            }

            const result = await requestMediaDownload({
                type: messages.download,
                media: media,
            }, state, host);

            state.outcome = "success";
            state.status = `Saved ${result.filename} · ${result.quality}`;
        } catch (error) {
            state.outcome = "error";
            state.status = downloadErrorMessage(error);
        } finally {
            window.postMessage({
                type: messages.release,
                requestId: requestId,
            }, location.origin);

            processing = state.processing = false;
            host.dataset.status = state.outcome;
            host.title = state.outcome === "error" ? "" : state.status;
        }
    }

    window[marker] = dispose;

    document.addEventListener(replaceEvent, dispose);
    mutationObserver.observe(document.documentElement, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["src", "srcset", "style", "class", "hidden", "data-testid"],
    });

    for (const event of events) document.addEventListener(event, scheduleMount, true);

    window.addEventListener("resize", scheduleMount);
    window.addEventListener("pagehide", dispose);
    mount();

    return dispose;
}
// endregion

// region --- Downloads ------------------------------------------------------------------------------------------------
let downloading = false;

export async function downloadWhatsAppMedia(media, sender, onProgress) {
    if (sender.frameId !== 0 || !isWhatsAppUrl(sender.url || sender.tab?.url)) {
        throw new Error("Downloads must start from WhatsApp Web.");
    }

    if (!blobPattern.test(media?.url || "")) {
        throw new Error("This is not a WhatsApp status media address.");
    }

    const expected = describeWhatsAppMedia(media.source, {
        type: media.mime,
        size: media.size,
    }, media.type);

    if (media.id !== expected.id || media.filename !== expected.filename || media.extension !== expected.extension) {
        throw new Error("Invalid WhatsApp media filename.");
    }

    if (downloading) {
        throw new Error("Wait for the current WhatsApp download to finish.");
    }

    downloading = true;

    try {
        return await tryMediaCandidates(
            [media],
            async function () {
                const id = await saveMediaFile(media.url, expected.filename);

                return {
                    id: id,
                    filename: expected.filename,
                };
            },
            onProgress,
        );
    } finally {
        downloading = false;
    }
}

export function registerWhatsAppDownloads() {
    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (message?.type !== messages.download) return;

        downloadWhatsAppMedia(message.media, sender, mediaDownloadProgress(sender, message.requestId))
            .then(respond)
            .catch(function (error) {
                respond({
                    ok: false,
                    error: downloadErrorMessage(error),
                });
            });

        return true;
    });
    chrome.runtime.onInstalled.addListener(async function () {
        const tabs = await chrome.tabs.query({
            url: ["https://web.whatsapp.com/*"],
        });

        for (const tab of tabs) {
            try {
                const [page] = await chrome.scripting.executeScript({
                    target: {
                        tabId: tab.id,
                    },
                    world: "MAIN",
                    files: ["whatsapp-main.js"],
                });

                if (page?.documentId) {
                    await chrome.scripting.executeScript({
                        target: {
                            tabId: tab.id,
                            documentIds: [page.documentId],
                        },
                        files: ["whatsapp-content.js"],
                    });
                }
            } catch { /* A tab may close or navigate during an update. */ }
        }
    });
}
// endregion

