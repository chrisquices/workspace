import { downloadErrorMessage, mediaDownloadProgress, requestMediaDownload, saveMediaFile, tryMediaCandidates } from "@services/media-download-service.js";
import { rememberFeedData } from "@services/feed-page-service.js";

// region --- Config ---------------------------------------------------------------------------------------------------
const messages = {
    request: "BLACKBOX_TIKTOK_QUERY",
    metadata: "BLACKBOX_TIKTOK_METADATA",
    download: "tiktok:download",
};

const mediaDomains = [
    "tiktok.com",
    "tiktokv.com",
    "tiktokv.us",
    "tiktokcdn.com",
    "tiktokcdn-us.com",
    "tiktokcdn-eu.com",
    "byteoversea.com",
    "ibytedtos.com",
];

const videoIdPattern = /^\d{10,25}$/;
const videoPathPattern = /^\/@([\w.-]+)\/video\/(\d{10,25})\/?$/;
// endregion

// region --- Site -----------------------------------------------------------------------------------------------------
export function isTikTokUrl(value) {
    try {
        const { protocol, hostname } = new URL(value);

        return protocol === "https:" && (hostname === "tiktok.com" || hostname.endsWith(".tiktok.com"));
    } catch {
        return false;
    }
}

export function isTikTokMediaUrl(value) {
    try {
        const { protocol, hostname, username, password } = new URL(value);
        const allowedHost = mediaDomains.some(function (domain) {
            return hostname === domain || hostname.endsWith(`.${domain}`);
        });

        return protocol === "https:" && !username && !password && allowedHost;
    } catch {
        return false;
    }
}

function getVideoRoute(pathname) {
    const match = pathname.match(videoPathPattern);

    return match ? { username: match[1], id: match[2] } : null;
}

function getVideoFilename({ date, username, id }) {
    return `${date}-${username}-${id}.mp4`;
}
// endregion

// region --- Video Metadata -------------------------------------------------------------------------------------------
export function describeTikTokVideo(item) {
    if (!videoIdPattern.test(String(item?.id)) || !item.video || !item.author) {
        return null;
    }

    const username = typeof item.author === "string" ? item.author : item.author.uniqueId;
    const timestamp = Number(item.createTime);
    const validUsername = /^[\w.-]{1,64}$/.test(username ?? "");
    const validTimestamp = Number.isFinite(timestamp) && timestamp >= 1104537600 && timestamp <= Date.now() / 1000 + 86400;

    if (!validUsername || !validTimestamp) return null;

    const video = item.video;
    const candidates = [];

    function addStream(address, bitrate, width, height, gear = "") {
        const addresses = typeof address === "string" ? [address] : address?.UrlList ?? address?.urlList ?? [];
        const urls = addresses.filter(isTikTokMediaUrl);

        if (!urls.length) return;

        width = Number(address?.Width || width || 0);
        height = Number(address?.Height || height || 0);
        const resolution = Number(gear.match(/(?:^|_)(\d{3,4})(?:p|_)/)?.[1]) || Math.min(width, height);

        candidates.push({
            urls: [...new Set(urls)],
            bitrate: Number(bitrate || 0),
            width: width,
            height: height,
            resolution: resolution,
            codec: gear,
        });
    }

    for (const variant of video.bitrateInfo ?? []) {
        if (variant.isWatermark || variant.IsWatermark) {
            continue;
        }

        addStream(
            variant.PlayAddr ?? variant.playAddr,
            variant.Bitrate ?? variant.bitrate,
            variant.PlayAddr?.Width,
            variant.PlayAddr?.Height,
            variant.GearName ?? variant.gearName ?? "",
        );
    }

    // Playback streams have no added watermark. Never fall back to downloadAddr.
    if (!video.playAddr?.isWatermark) {
        addStream(video.playAddr, video.bitrate, video.width, video.height);
    }

    candidates.sort(function (first, second) {
        return second.resolution - first.resolution
            || second.bitrate - first.bitrate
            || second.width * second.height - first.width * first.height;
    });

    if (!candidates.length) return null;

    const metadata = {
        id: String(item.id),
        username: username,
        date: new Date(timestamp * 1000)
            .toISOString()
            .slice(0, 10),
    };

    return {
        id: metadata.id,
        username: metadata.username,
        date: metadata.date,
        filename: getVideoFilename(metadata),
        candidates: candidates,
    };
}
// endregion

// region --- Page Observer --------------------------------------------------------------------------------------------
export function createTikTokPageObserver() {
    const videos = new Map();
    const originalFetch = window.fetch;
    const originalOpen = XMLHttpRequest.prototype.open;

    function init() {
        window.fetch = observeFetch;
        XMLHttpRequest.prototype.open = observeRequest;

        window.addEventListener("message", handleMetadataRequest);
        document.addEventListener("DOMContentLoaded", readEmbeddedData, {
            once: true,
        });
    }

    function rememberVideos(data) {
        rememberFeedData(data, "tiktok");

        const queue = [data];
        let count = 0;

        while (queue.length && count++ < 50000) {
            const item = queue.pop();

            if (!item || typeof item !== "object") continue;

            if (item.video && item.author && item.id) {
                const video = describeTikTokVideo(item);

                if (video) videos.set(video.id, video);

                continue;
            }

            queue.push(...Object.values(item));
        }

        while (videos.size > 100) videos.delete(videos
            .keys()
            .next().value);
    }

    function readEmbeddedData() {
        const scripts = document.querySelectorAll("script[type=\"application/json\"], script#__UNIVERSAL_DATA_FOR_REHYDRATION__, script#SIGI_STATE");

        for (const script of scripts) {
            try {
                rememberVideos(JSON.parse(script.textContent));
            } catch {

                // Unrelated or incomplete scripts do not contain usable video metadata.
            }
        }
    }

    // Observe TikTok's existing requests without issuing any API calls of our own.
    function observeFetch(...args) {
        const request = originalFetch.apply(this, args);

        request
            .then(function (response) {
                if (!response.headers
                    .get("content-type")
                    ?.includes("json")) {
                    return;
                }

                response
                    .clone()
                    .json()
                    .then(rememberVideos)
                    .catch(function () {});
            })
            .catch(function () {});

        return request;
    }

    function observeRequest(...args) {
        this.addEventListener("load", readResponse, {
            once: true,
        });

        return originalOpen.apply(this, args);
    }

    function readResponse() {
        try {
            if (this.responseType === "json") {
                rememberVideos(this.response);
            } else if (!this.responseType || this.responseType === "text") {
                rememberVideos(JSON.parse(this.responseText));
            }
        } catch {

            // Media and other non-JSON responses are irrelevant to metadata collection.
        }
    }

    function handleMetadataRequest(event) {
        if (event.source !== window || event.origin !== location.origin || event.data?.type !== messages.request) {
            return;
        }

        const { requestId, id } = event.data;

        if (typeof requestId !== "string" || !videoIdPattern.test(id)) {
            return;
        }

        readEmbeddedData();
        window.postMessage({
            type: messages.metadata,
            requestId: requestId,
            video: videos.get(id) ?? null,
        }, location.origin);
    }

    init();
}
// endregion

// region --- Players --------------------------------------------------------------------------------------------------
function getPlayerVideo(element) {

    // Player IDs remain available on feeds, where the page URL has no video ID.
    const wrapper = element.closest("[id^=\"xgwrapper-\"]");
    const id = wrapper?.id.match(/^xgwrapper-\d+-(\d{10,25})$/)?.[1];

    if (id) {
        return {
            id: id,
        };
    }

    for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        if (parent.querySelectorAll("video").length > 1) {
            break;
        }

        const id = parent.getAttribute("data-video-id") || parent.getAttribute("data-item-id");

        if (videoIdPattern.test(id ?? "")) {
            return {
                id: id,
            };
        }

        const routes = new Map();

        for (const link of parent.querySelectorAll("a[href*=\"/video/\"]")) {
            const url = new URL(link.href, location.href);
            const route = getVideoRoute(url.pathname);

            if (route && (url.origin === location.origin || isTikTokUrl(url.href))) {
                routes.set(route.id, route);
            }
        }

        if (routes.size === 1) {
            return routes
                .values()
                .next().value;
        }
    }

    // A direct URL is only unambiguous when there is a single player.
    return document.querySelectorAll("video").length === 1 ? getVideoRoute(location.pathname) : null;
}

function getPlayerContainer(video) {
    const bounds = video.getBoundingClientRect();
    let container = null;

    if (!bounds.width || !bounds.height) return null;

    // Use the outer video-sized frame so the button sits above sibling player controls.
    // Empty wrappers around absolutely positioned videos are deliberately skipped.
    for (let parent = video.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        if (parent.querySelectorAll("video").length > 1) {
            break;
        }

        const rect = parent.getBoundingClientRect();
        const matches = ["x", "y", "width", "height"].every(function (key) {
            return Math.abs(rect[key] - bounds[key]) < 2;
        });

        if (matches) {
            container = parent;
        } else if (container && rect.width && rect.height) {
            break;
        }
    }

    return container;
}
// endregion

// region --- Download Controls ----------------------------------------------------------------------------------------
export function createTikTokDownloadButtons(renderControl) {
    const controls = new Map();
    const observed = new Set();
    let scheduled = false;
    const observer = new MutationObserver(scheduleMount);
    const resizeObserver = new ResizeObserver(scheduleMount);

    function init() {
        observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["id", "src", "href", "data-video-id", "data-item-id"],
        });
        window.addEventListener("popstate", scheduleMount);
        window.addEventListener("resize", scheduleMount);
        document.addEventListener("loadedmetadata", scheduleMount, true);
        mount();
    }

    function scheduleMount() {
        if (scheduled) return;

        scheduled = true;

        setTimeout(
            function () {
                scheduled = false;

                mount();
            },
            150,
        );
    }

    function mount() {
        for (const element of observed) {
            if (element.isConnected) continue;

            controls
                .get(element)
                ?.destroy();
            controls.delete(element);
            resizeObserver.unobserve(element);
            observed.delete(element);
        }

        for (const element of document.querySelectorAll("video")) {
            if (!observed.has(element)) {
                observed.add(element);
                resizeObserver.observe(element);
            }

            const video = getPlayerVideo(element);
            const container = getPlayerContainer(element);
            const previous = controls.get(element);

            if (previous?.id === video?.id && previous?.container === container && previous?.host.isConnected) {
                continue;
            }

            previous?.destroy();
            controls.delete(element);

            if (video && container) {
                controls.set(element, createControl(element, video, container));
            }
        }
    }

    function createControl(element, video, container) {
        const host = document.createElement("blackbox-video-download");
        const position = container.style.position;
        const needsPosition = getComputedStyle(container).position === "static";

        if (needsPosition) {
            container.style.position = "relative";
        }

        host.dataset.videoId = video.id;

        container.append(host);

        // Keep TikTok and page theme extensions from rewriting the control's appearance.
        const control = renderControl(
            host.attachShadow({
                mode: "closed",
            }),
            function (event) {
                if (event.isTrusted) {
                    void submit(element, control.state);
                }
            },
        );

        return {
            id: video.id,
            container: container,
            host: host,

            destroy() {
                control.destroy();
                host.remove();

                if (needsPosition && container.style.position === "relative") {
                    container.style.position = position;
                }
            },
        };
    }

    function requestVideo(id) {
        return new Promise(function (resolve, reject) {
            const requestId = crypto.randomUUID();
            const timer = setTimeout(
                function () {
                    window.removeEventListener("message", handleResponse);
                    reject(new Error("Reload this TikTok tab, then try again."));
                },
                5000,
            );

            function handleResponse(event) {
                if (event.source !== window || event.origin !== location.origin || event.data?.type !== messages.metadata || event.data.requestId !== requestId) {
                    return;
                }

                clearTimeout(timer);
                window.removeEventListener("message", handleResponse);
                resolve(event.data.video);
            }

            window.addEventListener("message", handleResponse);
            window.postMessage({
                type: messages.request,
                requestId: requestId,
                id: id,
            }, location.origin);
        });
    }

    async function submit(element, state) {
        const current = getPlayerVideo(element);

        if (!current || state.processing) return;

        state.processing = true;
        state.outcome = "";
        state.status = "Finding best quality…";

        try {
            const video = await requestVideo(current.id);

            if (!video || video.id !== current.id || (current.username && video.username.toLowerCase() !== current.username.toLowerCase())) {
                throw new Error("Video metadata is not loaded yet. Reload this tab and open the video again.");
            }

            if (!element.isConnected || getPlayerVideo(element)?.id !== current.id) {
                throw new Error("The TikTok player changed videos. Try again.");
            }

            const best = video.candidates[0];

            state.status = `Downloading${best.resolution ? ` ${best.resolution}p` : ""}…`;

            const result = await requestMediaDownload({
                type: messages.download,
                video: video,
            }, state);

            state.outcome = "success";
            state.status = `Saved ${video.filename} · ${result.quality}`;
        } catch (error) {
            state.outcome = "error";
            state.status = downloadErrorMessage(error);
        } finally {
            state.processing = false;
        }
    }

    init();
}
// endregion

// region --- Downloads ------------------------------------------------------------------------------------------------
function validateDownload(video, sender) {
    const pageUrl = sender.url || sender.tab?.url;

    // Feeds contain multiple posts, so the clicked player supplies the ID, not the tab URL.
    if (sender.frameId !== 0 || !isTikTokUrl(pageUrl)) {
        throw new Error("Downloads must start from a TikTok player.");
    }

    if (!videoIdPattern.test(video?.id ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(video.date) || !/^[\w.-]{1,64}$/.test(video.username) || video.filename !== getVideoFilename(video)) {
        throw new Error("The video filename is invalid.");
    }

    const candidates = video.candidates;

    if (!Array.isArray(candidates) || !candidates.length || candidates.length > 100 || candidates.some(function (candidate) { return (!Array.isArray(candidate.urls) || !candidate.urls.length || candidate.urls.length > 10); })) {
        throw new Error("No playback stream is available.");
    }

    if (!candidates.every(function (candidate) { return (candidate.urls.every(isTikTokMediaUrl)); })) {
        throw new Error("This is not a TikTok playback address.");
    }

    return [...candidates]
        .sort(function (a, b) { return (b.resolution - a.resolution || b.bitrate - a.bitrate || b.width * b.height - a.width * a.height); })
        .flatMap(function (candidate) {
            return (candidate.urls.map(function (url) {
                return ((Object.assign({}, candidate, {
                    url: url,
                })));
            }));
        });
}


export async function downloadTikTokVideo(video, sender, onProgress) {
    const candidates = validateDownload(video, sender);

    return tryMediaCandidates(
        candidates,
        async function (candidate) {
            return (({
                id: await saveMediaFile(candidate.url, video.filename),
            }));
        },
        onProgress,
    );
}

export function registerTikTokDownloads() {
    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (message?.type !== messages.download) return;

        downloadTikTokVideo(message.video, sender, mediaDownloadProgress(sender, message.requestId))
            .then(respond)
            .catch(function (error) {
                respond({
                    ok: false,
                    error: downloadErrorMessage(error),
                });
            });

        return true;
    });
}
// endregion

