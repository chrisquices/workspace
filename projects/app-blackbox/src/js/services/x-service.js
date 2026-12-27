import { downloadErrorMessage, mediaDownloadProgress, orderMediaCandidates, requestMediaDownload, saveMediaFile, savePreparedMediaFile, tryMediaCandidates } from "@services/media-download-service.js";
import { withMediaDocument } from "@services/offscreen-media-service.js";

// region --- Site and Media -------------------------------------------------------------------------------------------
const messages = {
    request: "BLACKBOX_X_QUERY",
    response: "BLACKBOX_X_MEDIA",
    download: "x:download",
};
const idPattern = /^\d{10,25}$/;
const usernamePattern = /^[A-Za-z0-9_]{1,15}$/;

export function isXUrl(value) {
    try {
        const { protocol, hostname } = new URL(value);

        return protocol === "https:" && ["x.com", "twitter.com"].some(function (domain) { return (hostname === domain || hostname.endsWith(`.${domain}`)); });
    } catch {
        return false;
    }
}

export function getOriginalXImage(value) {
    try {
        const url = new URL(value);
        const match = url.pathname.match(/^\/media\/([\w-]+)(?:\.(jpg|jpeg|png|webp|gif|avif))?$/);
        const extension = url.searchParams.get("format") || match?.[2] || "jpg";

        if (url.protocol !== "https:" || url.hostname !== "pbs.twimg.com" || url.username || url.password || !match || !/^(jpg|jpeg|png|webp|gif|avif)$/.test(extension)) {
            return null;
        }

        return {
            url: `https://pbs.twimg.com/media/${match[1]}?format=${extension}&name=orig`,
            extension: extension,
        };
    } catch {
        return null;
    }
}

export function isXVideoUrl(value) {
    try {
        const url = new URL(value);

        return url.protocol === "https:" && url.hostname === "video.twimg.com" && !url.username && !url.password && url.pathname.endsWith(".mp4");
    } catch {
        return false;
    }
}

export function getXVideoStreamRoot(value) {
    try {
        const url = new URL(value);

        if (url.origin !== "https://video.twimg.com" || url.username || url.password || !/\.(m3u8|mp4|m4s)$/.test(url.pathname)) {
            return "";
        }

        return url.pathname.match(/^\/(amplify_video|ext_tw_video)\/\d+\//)?.[0] || "";
    } catch {
        return "";
    }
}

function getXPosterStreamRoot(key) {
    const match = /^pbs\.twimg\.com\/(amplify_video|ext_tw_video)_thumb\/(\d+)\//.exec(key);

    return match ? `/${match[1]}/${match[2]}/` : "";
}

export function isXVideoMasterPlaylist(value, root) {
    return Boolean(root) && getXVideoStreamRoot(value) === root
        && /^(?:pu\/)?pl\/[^/]+\.m3u8$/.test(new URL(value).pathname.slice(root.length));
}

function mediaKey(value) {
    try {
        const url = new URL(value);

        return url.hostname + url.pathname.replace(/\.[a-z]+$/i, "");
    } catch {
        return "";
    }
}

function getPostRoute(value) {
    try {
        const url = new URL(value, location.href);
        const match = url.pathname.match(/^\/([\w]{1,15})\/status\/(\d{10,25})(?:\/(?:photo|video)\/(\d+))?\/?$/);

        return match ? { id: match[2], username: match[1], index: Number(match[3] || 1) } : null;
    } catch {
        return null;
    }
}

function getFilename({ date, username, id, index, extension }) {
    return `${date}-${username}-${id}${index > 1 ? `-${index}` : ""}.${extension}`;
}

function findLoadedXPlaylist(key) {
    const root = getXPosterStreamRoot(key);

    if (!root) return undefined;

    return performance
        .getEntriesByType("resource")
        .findLast(function (entry) {
            return isXVideoMasterPlaylist(entry.name, root);
        })?.name;
}

function describeLoadedXVideo({ id, username, index, key }, playbackUrl) {
    const gifId = /^pbs\.twimg\.com\/tweet_video_thumb\/([\w-]+)$/.exec(key)?.[1];
    const direct = gifId && isXVideoUrl(playbackUrl)
        && playbackUrl.split(/[?#]/, 1)[0] === `https://video.twimg.com/tweet_video/${gifId}.mp4`;
    const url = direct ? playbackUrl : findLoadedXPlaylist(key);

    if (!url) return null;

    // The original post's Snowflake ID encodes its creation time.
    const createdAt = new Date(Number(BigInt(id) >> 22n) + 1288834974657);

    if (!Number.isFinite(createdAt.getTime())) return null;

    const file = {
        id: id,
        username: username,
        index: index,
        key: key,
        url: url,
        date: createdAt
            .toISOString()
            .slice(0, 10),
        type: "video",
        extension: "mp4",
        kind: direct ? undefined : "hls",
    };

    file.filename = getFilename(file);

    return file;
}

export function describeXPost(item) {
    const post = item?.legacy ?? item;
    const id = String(item?.rest_id ?? post?.id_str ?? "");
    const user = item?.core?.user_results?.result;
    const username = user?.core?.screen_name ?? user?.legacy?.screen_name ?? item?.user?.screen_name;
    const createdAt = new Date(item?.details?.created_at_ms ?? Date.parse(post?.created_at));
    const attachments = post?.extended_entities?.media ?? item?.media_entities2 ?? post?.entities?.media;

    if (!idPattern.test(id) || !usernamePattern.test(username ?? "")
        || !Number.isFinite(createdAt.getTime()) || !Array.isArray(attachments)) {
        return null;
    }

    const date = createdAt
        .toISOString()
        .slice(0, 10);
    const media = attachments
        .map(function (attachment, offset) {
            const base = {
                id: id,
                username: username,
                date: date,
                index: offset + 1,
                key: mediaKey(attachment.media_url_https),
            };

            if (attachment.type === "photo") {
                const image = getOriginalXImage(attachment.media_url_https);

                if (!image) return null;

                const candidates = [
                    {
                        url: image.url,
                        extension: image.extension,
                        original: true,
                    },
                    ...Object
                        .entries(attachment.sizes || {})
                        .filter(function ([name]) { return (["large", "medium", "small", "thumb"].includes(name)); })
                        .map(function ([name, size]) {
                            return (({
                                url: image.url.replace("name=orig", `name=${name}`),
                                extension: image.extension,
                                width: Number(size.w || 0),
                                height: Number(size.h || 0),
                            }));
                        }),
                ];
                const file = {
                    id: base.id,
                    username: base.username,
                    date: base.date,
                    index: base.index,
                    key: base.key,
                    url: image.url,
                    extension: image.extension,
                    type: "image",
                    candidates: orderMediaCandidates(candidates),
                };

                file.filename = getFilename(file);

                return file;
            }

            if (!["video", "animated_gif"].includes(attachment.type)) {
                return null;
            }

            const variants = (attachment.video_info?.variants ?? [])
                .filter(function (variant) { return (variant.content_type === "video/mp4" && isXVideoUrl(variant.url)); })
                .map(function (variant) {
                    const dimensions = new URL(variant.url).pathname.match(/\/(\d{2,5})x(\d{2,5})\//);
                    const width = Number(dimensions?.[1] || 0);
                    const height = Number(dimensions?.[2] || 0);

                    return {
                        url: variant.url,
                        bitrate: Number(variant.bitrate || 0),
                        width: width,
                        height: height,
                        resolution: Math.min(width, height),
                    };
                })
                .sort(function (first, second) { return (second.resolution - first.resolution || second.bitrate - first.bitrate); });

            if (!variants.length) return null;

            const file = {
                id: base.id,
                username: base.username,
                date: base.date,
                index: base.index,
                key: base.key,
                url: variants[0].url,
                bitrate: variants[0].bitrate,
                width: variants[0].width,
                height: variants[0].height,
                resolution: variants[0].resolution,
                extension: "mp4",
                type: "video",
                candidates: variants,
            };

            file.filename = getFilename(file);

            return file;
        })
        .filter(Boolean);

    return media.length ? { id: id, media: media } : null;
}

export function selectXMedia(posts, { id, key }) {
    const own = posts
        .get(id)?.media
        .find(function (media) { return (media.key === key); });

    if (own) return own;

    // Quoted posts can belong to a different author than the surrounding timeline card.
    for (const post of posts.values()) {
        const media = post.media.find(function (media) { return (media.key === key); });

        if (media) return media;
    }

    return null;
}
// endregion

// region --- Page Observer --------------------------------------------------------------------------------------------
export function createXPageObserver() {
    const posts = new Map();
    const originalFetch = window.fetch;
    const originalOpen = XMLHttpRequest.prototype.open;

    function remember(data) {
        const queue = [data];
        let count = 0;

        while (queue.length && count++ < 50000) {
            const item = queue.pop();

            if (!item || typeof item !== "object") continue;

            const post = describeXPost(item);

            if (post) posts.set(post.id, post);

            queue.push(...Object.values(item));
        }

        while (posts.size > 200) posts.delete(posts
            .keys()
            .next().value);
    }

    function readEmbeddedScript(script) {
        if (script.nodeName !== "SCRIPT" || script.src) {
            return;
        }

        if (script.type === "application/json") {
            try {
                remember(JSON.parse(script.textContent));
            } catch {

                // Most scripts are unrelated to post media.
            }

            return;
        }

        for (const [, payload] of script.textContent.matchAll(/kind:(?:0|"Result\.Ok"),value:("(?:[^"\\]|\\.)*")/g)) {
            try {
                remember(JSON.parse(JSON.parse(payload)));
            } catch {

                // Ignore values that are not serialized Relay responses.
            }
        }
    }

    // X removes its inline Relay response scripts as they execute.
    const embeddedObserver = new MutationObserver(function (mutations) {
        for (const mutation of mutations) {
            for (const node of mutation.removedNodes) readEmbeddedScript(node);
        }
    });

    embeddedObserver.observe(document, {
        childList: true,
        subtree: true,
    });
    document.addEventListener(
        "DOMContentLoaded",
        function () {
            embeddedObserver.disconnect();
        },
        {
            once: true,
        },
    );

    // Only observe responses requested by X itself; no private API calls or credentials.
    window.fetch = function (...args) {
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
                    .then(remember)
                    .catch(function () {});
            })
            .catch(function () {});

        return request;
    };
    XMLHttpRequest.prototype.open = function (...args) {
        this.addEventListener(
            "load",
            function () {
                try {
                    if (this.responseType === "json") {
                        remember(this.response);
                    } else if (!this.responseType || this.responseType === "text") {
                        remember(JSON.parse(this.responseText));
                    }
                } catch {

                // Non-JSON responses do not contain post metadata.
                }
            },
            {
                once: true,
            },
        );

        return originalOpen.apply(this, args);
    };

    window.addEventListener(
        "message",
        function (event) {
            if (event.source !== window || event.origin !== location.origin || event.data?.type !== messages.request) {
                return;
            }

            const { requestId, id, key } = event.data;

            if (typeof requestId !== "string" || !idPattern.test(id) || typeof key !== "string") {
                return;
            }

            for (const script of document.scripts) readEmbeddedScript(script);

            window.postMessage({
                type: messages.response,
                requestId: requestId,
                media: selectXMedia(posts, {
                    id: id,
                    key: key,
                }),
            }, location.origin);
        },
    );
}
// endregion

// region --- Media Controls -------------------------------------------------------------------------------------------
const videoPlayerSelector = "[data-testid=\"videoPlayer\"]";
const postLinkSelector = "a[href*=\"/status/\"]";

function isXVideoPoster(value) {

    // Some X videos use a regular media image as their poster.
    if (getOriginalXImage(value)) return true;

    try {
        const url = new URL(value);

        return url.protocol === "https:" && url.hostname === "pbs.twimg.com"
            && /^\/(?:amplify_video_thumb|ext_tw_video_thumb|tweet_video_thumb)\//.test(url.pathname);
    } catch {
        return false;
    }
}

function findLinkedPost(container) {
    if (!container) return null;

    for (const link of container.querySelectorAll(postLinkSelector)) {
        const post = getPostRoute(link.href);

        if (post) return post;
    }

    return null;
}

export function createXDownloadButtons(renderControl) {
    const controls = new Map();
    let scheduled = false;
    const resizeObserver = new ResizeObserver(scheduleMount);
    const observer = new MutationObserver(scheduleMount);

    function getContext(element) {
        const video = element.tagName === "VIDEO";
        const source = video ? element.poster : element.currentSrc || element.src;
        let container;

        if (video) {
            container = element.closest(videoPlayerSelector) || (isXVideoPoster(source) ? element.parentElement : null);
        } else {
            container = element.closest("[data-testid=\"tweetPhoto\"]") || (element.closest("[data-testid=\"swipe-to-dismiss\"]") ? element.parentElement : null);
        }

        const article = element.closest("article");
        const mediaLink = element.closest(postLinkSelector);
        const time = article?.querySelector(postLinkSelector + " time");
        const playerPost = video ? findLinkedPost(container) : null;
        const post = playerPost || getPostRoute(mediaLink?.href || time?.closest("a")?.href)
            || (video && findLinkedPost(article)) || getPostRoute(location.href);
        const key = mediaKey(source);

        if (!container || !post || !key || (!video && !getOriginalXImage(source))) {
            return null;
        }

        const ownTime = mediaLink && getPostRoute(time?.closest("a")?.href)?.id === post.id ? time?.dateTime : null;

        return {
            id: post.id,
            username: post.username,
            index: post.index,
            container: container,
            source: source,
            key: key,
            type: video ? "video" : "image",
            timestamp: ownTime,
        };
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
        for (const [element, control] of controls) {
            if (element.isConnected) continue;

            control.destroy();
            controls.delete(element);
        }

        const media = document.querySelectorAll(`${videoPlayerSelector} video, video[poster], [data-testid="tweetPhoto"] img, [data-testid="swipe-to-dismiss"] img`);

        for (const element of media) {
            const context = getContext(element);
            const previous = controls.get(element);
            const signature = context ? `${context.id}:${context.key}` : "";

            if (previous?.signature === signature && previous?.host.isConnected && previous?.container === context?.container) {
                continue;
            }

            previous?.destroy();
            controls.delete(element);

            if (context) {
                controls.set(element, createControl(element, context, signature));
            }
        }
    }

    function createControl(element, context, signature) {
        const { container } = context;
        const host = document.createElement("blackbox-media-download");
        const position = container.style.position;
        const needsPosition = getComputedStyle(container).position === "static";

        if (needsPosition) {
            container.style.position = "relative";
        }

        host.dataset.postId = context.id;
        host.dataset.mediaType = context.type;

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
            `Download ${context.type} · Highest quality`,
        );

        return {
            signature: signature,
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

    function requestMedia(context) {
        return new Promise(function (resolve, reject) {
            const requestId = crypto.randomUUID();
            const timer = setTimeout(
                function () {
                    window.removeEventListener("message", receive);
                    reject(new Error("Reload this X tab, then try again."));
                },
                5000,
            );

            function receive(event) {
                if (event.source !== window || event.origin !== location.origin || event.data?.type !== messages.response || event.data.requestId !== requestId) {
                    return;
                }

                clearTimeout(timer);
                window.removeEventListener("message", receive);
                resolve(event.data.media);
            }

            window.addEventListener("message", receive);
            window.postMessage({
                type: messages.request,
                requestId: requestId,
                id: context.id,
                key: context.key,
            }, location.origin);
        });
    }

    async function submit(element, state, host) {
        const context = getContext(element);

        if (!context || state.processing) return;

        state.processing = true;
        state.outcome = "";
        state.status = "Finding original media…";

        try {
            let media = await requestMedia(context);

            if (!media && context.type === "video") {
                media = describeLoadedXVideo(context, element.currentSrc || element.src);
            }

            // Photos expose their original URL directly; still require the matching post date.
            if (!media && context.type === "image" && context.timestamp) {
                const image = getOriginalXImage(context.source);

                if (image) {
                    media = {
                        id: context.id,
                        username: context.username,
                        date: new Date(context.timestamp)
                            .toISOString()
                            .slice(0, 10),
                        index: context.index,
                        key: context.key,
                        type: "image",
                        url: image.url,
                        extension: image.extension,
                    };
                    media.filename = getFilename(media);
                }
            }

            if (!media || media.key !== context.key || media.type !== context.type) {
                throw new Error(context.type === "video"
                    ? "X has not loaded a downloadable video stream. Play the video and try again."
                    : "Media metadata is not loaded yet. Reload X and try again.");
            }

            if (!element.isConnected || getContext(element)?.key !== context.key) {
                throw new Error("This post changed. Try again.");
            }

            if (media.type === "image") {
                state.status = "Downloading original image…";
            } else {
                state.status = `Downloading${media.resolution ? ` ${media.resolution}p` : ""} video…`;
            }

            host.dataset.quality = media.type === "image" ? "original" : String(media.resolution || media.bitrate);

            const result = await requestMediaDownload({
                type: messages.download,
                media: media,
            }, state, host);

            state.outcome = "success";
            host.dataset.quality = result.quality;
            state.status = `Saved ${media.filename} · ${result.quality}`;
        } catch (error) {
            state.outcome = "error";
            state.status = downloadErrorMessage(error);
        } finally {
            state.processing = false;
            host.dataset.status = state.outcome;
            host.title = state.outcome === "error" ? "" : state.status;
        }
    }

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["src", "poster", "href", "datetime", "data-testid"],
    });
    document.addEventListener("loadedmetadata", scheduleMount, true);
    window.addEventListener("popstate", scheduleMount);
    mount();
}
// endregion

// region --- Downloads ------------------------------------------------------------------------------------------------
export async function downloadXMedia(media, sender, onProgress) {
    if (sender.frameId !== 0 || !isXUrl(sender.url || sender.tab?.url)) {
        throw new Error("Downloads must start from X or Twitter.");
    }

    if (!idPattern.test(media?.id ?? "") || !usernamePattern.test(media.username) || !/^\d{4}-\d{2}-\d{2}$/.test(media.date) || !Number.isInteger(media.index) || media.index < 1 || media.index > 4 || media.filename !== getFilename(media)) {
        throw new Error("Invalid media filename.");
    }

    if (media.kind === "hls") {
        if (media.type !== "video" || media.extension !== "mp4" || !isXVideoMasterPlaylist(media.url, getXPosterStreamRoot(media.key))) {
            throw new Error("Invalid X video stream address.");
        }

        onProgress?.({
            status: "Combining X video and audio…",
        });

        const id = await withMediaDocument(function (send) {
            return savePreparedMediaFile({
                type: "media:prepare-x-stream",
                url: media.url,
            }, media.filename, send);
        });

        return {
            ok: true,
            id: id,
            quality: "original stream",
        };
    }

    const image = media.type === "image" ? getOriginalXImage(media.url) : null;
    const validImage = image && image.url === media.url && image.extension === media.extension;
    const validVideo = media.type === "video" && media.extension === "mp4" && isXVideoUrl(media.url);

    if (!validImage && !validVideo) {
        throw new Error("This is not an original X media address.");
    }

    const candidates = media.candidates || [media];

    if (!Array.isArray(candidates) || !candidates.length || candidates.length > 100 || candidates.some(function (candidate) {
        if (validVideo) return !isXVideoUrl(candidate.url);

        const original = getOriginalXImage(candidate.url);
        const size = new URL(candidate.url).searchParams.get("name");

        return original?.url !== image.url || !["orig", "large", "medium", "small", "thumb"].includes(size);
    })) {
        throw new Error("Invalid X media variants.");
    }

    return tryMediaCandidates(
        orderMediaCandidates(candidates),
        async function (candidate) {
            return (({
                id: await saveMediaFile(candidate.url, media.filename),
            }));
        },
        onProgress,
    );
}

export function registerXDownloads() {
    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (message?.type !== messages.download) return;

        downloadXMedia(message.media, sender, mediaDownloadProgress(sender, message.requestId))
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

