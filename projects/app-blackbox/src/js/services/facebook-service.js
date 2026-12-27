import { getMetaDashCandidates, getMetaMediaKey, getMetaMediaUrl, parseMetaResponse } from "@services/meta-media-service.js";
import { rememberFeedData } from "@services/feed-page-service.js";
import { downloadErrorMessage, mediaDownloadProgress, orderMediaCandidates, requestMediaDownload, saveDashMediaFile, saveMediaFile, tryMediaCandidates } from "@services/media-download-service.js";
import { withMediaDocument } from "@services/offscreen-media-service.js";

// region --- Site and Metadata ----------------------------------------------------------------------------------------
const messages = {
    request: "BLACKBOX_FACEBOOK_QUERY",
    response: "BLACKBOX_FACEBOOK_MEDIA",
    download: "facebook:download",
};
const idPattern = /^\d{5,30}$/;
const usernamePattern = /^[A-Za-z0-9_.-]{1,100}$/;

export function isFacebookUrl(value) {
    try {
        const url = new URL(value);

        return url.protocol === "https:" && (url.hostname === "facebook.com" || url.hostname.endsWith(".facebook.com"));
    } catch {
        return false;
    }
}

export function getFacebookMediaId(value) {
    try {
        const url = new URL(value, "https://www.facebook.com");

        if (!isFacebookUrl(url.href)) return "";

        let id = url.pathname.match(/\/(?:reel|videos)\/(?:[^/]+\/)?(\d+)\/?$/)?.[1];

        if (!id && /^\/watch\/?$/.test(url.pathname)) {
            id = url.searchParams.get("v");
        }

        if (!id && /^\/photo(?:\.php|s)?\/?$/.test(url.pathname)) {
            id = url.searchParams.get("fbid");
        }

        return idPattern.test(id || "") ? id : "";
    } catch {
        return "";
    }
}

function getUsername(owner) {
    let name = owner?.username;

    if (!name && isFacebookUrl(owner?.url)) {
        const url = new URL(owner.url);

        name = url.pathname === "/profile.php"
            ? url.searchParams.get("id")
            : url.pathname
                .split("/")
                .filter(Boolean)[0];
    }

    if (usernamePattern.test(name || "")) return name;

    return idPattern.test(owner?.id || "") ? owner.id : "";
}

function getFilename(media) {
    return `${media.date}-${media.username}-${media.id}.${media.extension}`;
}

function getImages(item) {
    const images = [];

    for (const [name, value] of Object.entries(item)) {
        if (!/image|thumbnail|photo/.test(name)) continue;

        const candidates = Array.isArray(value) ? value : [value, value?.image];

        for (const candidate of candidates) {
            const source = getMetaMediaUrl(typeof candidate === "string" ? candidate : candidate?.uri || candidate?.url, "image");

            if (source) {
                images.push({
                    url: source.url,
                    extension: source.extension,
                    width: Number(candidate?.width || 0),
                    height: Number(candidate?.height || 0),
                });
            }
        }
    }

    return orderMediaCandidates(images);
}

export function describeFacebookMedia(item, context = {}) {
    if (!idPattern.test(item?.id || "") || !["Video", "Photo"].includes(item.__typename)) {
        return null;
    }

    if (item.is_live_streaming) return null;

    const type = item.__typename === "Video" ? "video" : "image";
    const sameOwner = !item.owner?.id || !context.actor?.id || item.owner.id === context.actor.id;
    const owner = sameOwner ? Object.assign(Object.create(null), context.actor, item.owner) : item.owner;
    const seconds = Number(item.publish_time || item.creation_time || item.created_time || (sameOwner && context.seconds));
    const date = Number.isFinite(seconds) && seconds > 0 && seconds < 8640000000000
        ? new Date(seconds * 1000)
                .toISOString()
                .slice(0, 10)
        : "";
    const images = getImages(item);
    let candidates = images;

    if (type === "video") {
        const delivery = item.videoDeliveryResponseFragment?.videoDeliveryResponseResult || item.videoDeliveryResponseResult || {};
        const legacy = item.videoDeliveryLegacyFields || item;
        const progressive = [
            ...(delivery.progressive_urls || []),
            {
                progressive_url: legacy.browser_native_hd_url || legacy.playable_url_quality_hd,
                metadata: {
                    quality: "HD",
                },
            },
            {
                progressive_url: legacy.browser_native_sd_url || legacy.playable_url,
                metadata: {
                    quality: "SD",
                },
            },
        ];

        candidates = progressive.flatMap(function (variant) {
            const source = getMetaMediaUrl(variant.progressive_url, "video");

            if (!source || variant.failure_reason) {
                return [];
            }

            // Facebook's complete playback files are capped independently of the original dimensions.
            const resolution = variant.metadata?.quality === "HD" ? 720 : 360;
            const scale = Math.min(1, resolution / Math.min(item.width || resolution, item.height || resolution));

            return [
                {
                    url: source.url,
                    extension: source.extension,
                    width: Math.round((item.width || 0) * scale),
                    height: Math.round((item.height || 0) * scale),
                    resolution: resolution,
                },
            ];
        });

        for (const manifest of [legacy.dash_manifest, ...(delivery.dash_manifests || []).map(function (value) { return (value.manifest_xml); })]) {
            candidates.push(...getMetaDashCandidates(manifest));
        }
    }

    candidates = orderMediaCandidates(candidates);
    const keys = [
        ...new Set([...images, ...candidates]
            .map(function (candidate) { return (getMetaMediaKey(candidate.url)); })
            .filter(Boolean)),
    ];

    return {
        id: item.id,
        type: type,
        date: date,
        username: getUsername(owner),
        ownerId: owner?.id,
        candidates: candidates,
        keys: keys,
    };
}

export function collectFacebookMedia(data, records = new Map(), owners = new Map()) {
    const queue = [
        {
            item: data,
            context: {},
        },
    ];
    let count = 0;

    while (queue.length && count++ < 100000) {
        const { item, context } = queue.pop();

        if (!item || typeof item !== "object") continue;

        if (["User", "Page"].includes(item.__typename) && idPattern.test(item.id || "") && (item.username || isFacebookUrl(item.url))) {
            owners.set(item.id, {
                id: item.id,
                username: item.username,
                url: item.url,
            });
        }

        const actor = item.actors?.[0];
        let nextActor = context.actor;

        if (actor) {
            nextActor = actor.id === context.actor?.id ? Object.assign(Object.create(null), context.actor, actor) : actor;
        }

        const next = {
            actor: nextActor,
            seconds: item.creation_time || item.comet_sections?.timestamp?.story?.creation_time || context.seconds,
        };
        const media = describeFacebookMedia(item, next);

        if (media) {
            const previous = records.get(media.id);

            if (previous) {
                const keepUsername = (!media.username || media.username === media.ownerId) && previous.username;

                records.set(media.id, Object.assign({}, previous, media, {
                    date: media.date || previous.date,
                    ownerId: media.ownerId || previous.ownerId,
                    username: keepUsername ? previous.username : media.username,
                    candidates: orderMediaCandidates([...previous.candidates, ...media.candidates]),
                    keys: [...new Set([...previous.keys, ...media.keys])],
                }));
            } else {
                records.set(media.id, media);
            }
        }

        for (const value of Object.values(item)) {
            if (value && typeof value === "object") {
                queue.push({
                    item: value,
                    context: next,
                });
            } else if (typeof value === "string" && value.startsWith("{") && /"(?:videoDeliveryResponseFragment|browser_native_hd_url)"/.test(value)) {
                for (const parsed of parseMetaResponse(value)) queue.push({
                    item: parsed,
                    context: next,
                });
            }
        }
    }

    // Photo viewers place the author's complete profile in a separate JSON branch.
    for (const media of records.values()) {
        const username = getUsername(owners.get(media.ownerId));

        if (username) media.username = username;
    }

    while (records.size > 300) records.delete(records
        .keys()
        .next().value);

    while (owners.size > 600) owners.delete(owners
        .keys()
        .next().value);

    return records;
}

export function selectFacebookMedia(records, { id, key, type }) {
    const matching = key ? [...records.values()].filter(function (media) { return (media.type === type && media.keys.includes(key)); }) : [];

    if (matching.length > 1) return null;

    const media = matching[0] || (id && records.get(id));

    if (!media || media.type !== type || !media.date || !media.username || !media.candidates.length) {
        return null;
    }

    if (id && matching.length && media.id !== id) {
        return null;
    }

    const file = Object.assign({}, media, media.candidates[0]);

    file.filename = getFilename(file);

    return file;
}

// endregion

// region --- Page Observer --------------------------------------------------------------------------------------------
export function createFacebookPageObserver() {
    const marker = Symbol.for("blackbox.facebook.observer");

    if (window[marker]) return;

    window[marker] = true;
    const records = new Map();
    const owners = new Map();
    const scripts = new WeakSet();
    const originalFetch = window.fetch;
    const originalOpen = XMLHttpRequest.prototype.open;

    function collect(data) {
        rememberFeedData(data, "facebook");
        collectFacebookMedia(data, records, owners);
    }

    function remember(text) {
        parseMetaResponse(text).forEach(collect);
    }

    function readEmbeddedData() {
        for (const script of document.querySelectorAll("script[type=\"application/json\"]")) {
            if (scripts.has(script) || !script.textContent) {
                continue;
            }

            // Facebook streams large JSON script bodies in chunks. Retry until parsing succeeds.
            const data = parseMetaResponse(script.textContent);

            if (!data.length) continue;

            scripts.add(script);
            data.forEach(collect);
        }
    }

    function isMediaResponse(value) {
        try {
            const url = new URL(value, location.href);

            return isFacebookUrl(url.href) && /\/(?:api\/)?graphql\/?$/.test(url.pathname);
        } catch {
            return false;
        }
    }

    window.fetch = function (...args) {
        const request = originalFetch.apply(this, args);

        request
            .then(function (response) {
                if (!response.ok || !isMediaResponse(response.url)) {
                    return;
                }

                response
                    .clone()
                    .text()
                    .then(remember)
                    .catch(function () {});
            })
            .catch(function () {});

        return request;
    };
    XMLHttpRequest.prototype.open = function (...args) {
        if (isMediaResponse(args[1])) {
            this.addEventListener(
                "load",
                function () {
                    if (this.status < 200 || this.status >= 300) {
                        return;
                    }

                    try {
                        if (this.responseType === "json") {
                            collect(this.response);
                        } else if (!this.responseType || this.responseType === "text") {
                            remember(this.responseText);
                        }
                    } catch { /* Ignore non-JSON responses. */ }
                },
                {
                    once: true,
                },
            );
        }

        return originalOpen.apply(this, args);
    };

    window.addEventListener(
        "message",
        function (event) {
            if (event.source !== window || event.origin !== location.origin || event.data?.type !== messages.request) {
                return;
            }

            const { requestId, id, key, mediaType: type } = event.data;

            if (typeof requestId !== "string" || typeof key !== "string" || !["image", "video"].includes(type)) {
                return;
            }

            readEmbeddedData();

            const media = selectFacebookMedia(records, {
                id: id,
                key: key,
                type: type,
            });

            window.postMessage({
                type: messages.response,
                requestId: requestId,
                media: media,
            }, location.origin);
        },
    );
    new MutationObserver(readEmbeddedData).observe(document.documentElement, {
        childList: true,
        subtree: true,
    });
    readEmbeddedData();
}

// endregion

// region --- Media Controls -------------------------------------------------------------------------------------------
export function createFacebookDownloadButtons(renderControl) {
    const marker = Symbol.for("blackbox.facebook.controls");

    if (window[marker]) return;

    window[marker] = true;
    const controls = new Map();
    const resizeObserver = new ResizeObserver(scheduleMount);
    let scheduled = false;
    let processing = false;

    function getContext(element) {
        const video = element.tagName === "VIDEO";
        const rect = element.getBoundingClientRect();

        if (rect.width < 140 || rect.height < 140 || element.closest("nav, [role=\"navigation\"], [role=\"banner\"]")) {
            return null;
        }

        let container = element.parentElement;

        for (let parent = container.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
            const bounds = parent.getBoundingClientRect();

            if (Math.abs(bounds.width - rect.width) > 4 || Math.abs(bounds.height - rect.height) > 4) {
                break;
            }

            container = parent;
        }

        if (!video && container.querySelector("video")) {
            return null;
        }

        const link = element.closest("a[href]");
        let id = getFacebookMediaId(link?.href);

        if (!id && (!video || !element.poster)) {
            const scope = element.closest("[role=\"dialog\"]") || document;
            const players = [...scope.querySelectorAll(video ? "video" : "img")]
                .filter(function (player) {
                    const bounds = player.getBoundingClientRect();

                    return bounds.width >= 140 && bounds.height >= 140 && bounds.bottom > 0 && bounds.top < innerHeight
                        && (video || getMetaMediaUrl(player.currentSrc || player.src, "image"));
                })
                .sort(function (first, second) {
                    const a = first.getBoundingClientRect();
                    const b = second.getBoundingClientRect();

                    return b.width * b.height - a.width * a.height;
                });

            // Viewer comments may contain large GIFs or photos; the opened media occupies the main canvas.
            if (players[0] === element) {
                id = getFacebookMediaId(location.href);
            }
        }

        const source = video ? element.poster || element.currentSrc || element.src : element.currentSrc || element.src;
        const key = getMetaMediaKey(source.startsWith("blob:") ? "" : source);

        if (!video && (!id || !getMetaMediaUrl(source, "image"))) {
            return null;
        }

        if (!id && !key) return null;

        return {
            id: id,
            key: key,
            type: video ? "video" : "image",
            container: container,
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
            180,
        );
    }

    function mount() {
        for (const [element, control] of controls) {
            if (element.isConnected) continue;

            control.destroy();
            controls.delete(element);
        }

        for (const element of document.querySelectorAll("video, img")) {
            const context = getContext(element);
            const previous = controls.get(element);
            const signature = context ? `${context.id}:${context.type}:${context.key}` : "";

            if (previous?.signature === signature && previous.host.isConnected && previous.container === context?.container) {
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

        Object.assign(host.dataset, {
            site: "facebook",
            postId: context.id,
            mediaType: context.type,
        });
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
            host: host,
            container: container,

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
                    reject(new Error("Refresh this Facebook tab once to connect Blackbox."));
                },
                4000,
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
                mediaType: context.type,
            }, location.origin);
        });
    }

    async function submit(element, state, host) {
        const context = getContext(element);

        if (!context || state.processing || processing) {
            return;
        }

        processing = state.processing = true;
        state.outcome = "";
        state.status = "Finding this media’s upload date and best available quality…";

        try {
            const media = await requestMedia(context);

            if (!media) {
                throw new Error("Facebook has not supplied this media’s download details and upload date. Open the post and try again.");
            }

            const current = getContext(element);

            if (!element.isConnected || !current || current.id !== context.id || current.key !== context.key) {
                throw new Error("The media changed. Click its button again.");
            }

            host.dataset.postId = media.id;
            const result = await requestMediaDownload({
                type: messages.download,
                media: media,
            }, state, host);

            state.outcome = "success";
            host.dataset.quality = result.quality;
            state.status = `Saved ${result.filename || media.filename} · ${result.quality}`;
        } catch (error) {
            state.outcome = "error";
            state.status = downloadErrorMessage(error);
        } finally {
            processing = state.processing = false;
            host.dataset.status = state.outcome;
            host.title = state.outcome === "error" ? "" : state.status;
        }
    }

    new MutationObserver(scheduleMount).observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["src", "srcset", "poster", "href", "style"],
    });
    document.addEventListener("loadedmetadata", scheduleMount, true);
    document.addEventListener("load", scheduleMount, true);
    document.addEventListener("scroll", scheduleMount, true);
    document.addEventListener("fullscreenchange", scheduleMount);
    window.addEventListener("popstate", scheduleMount);
    mount();
}

// endregion

// region --- Downloads ------------------------------------------------------------------------------------------------
let downloading = false;

export async function downloadFacebookMedia(media, sender, onProgress) {
    if (sender.frameId !== 0 || !isFacebookUrl(sender.url || sender.tab?.url)) {
        throw new Error("Downloads must start from Facebook.");
    }

    if (!idPattern.test(media?.id || "") || !usernamePattern.test(media.username || "") || !/^\d{4}-\d{2}-\d{2}$/.test(media.date) || media.filename !== getFilename(media)) {
        throw new Error("Invalid Facebook media filename.");
    }

    if (!["image", "video"].includes(media.type)) {
        throw new Error("Invalid Facebook media type.");
    }

    const candidates = media.candidates;

    if (!Array.isArray(candidates) || !candidates.length || candidates.length > 200 || candidates.some(function (candidate) {
        if (getMetaMediaUrl(candidate.url, media.type)?.extension !== candidate.extension) {
            return true;
        }

        if (candidate.kind !== undefined && candidate.kind !== "dash") {
            return true;
        }

        return candidate.kind === "dash" && (media.type !== "video" || !Array.isArray(candidate.audio) || candidate.audio.length > 20
            || candidate.audio.some(function (track) { return (!getMetaMediaUrl(track.url, "video")); }));
    })) {
        throw new Error("Invalid Facebook media variants.");
    }

    if (downloading) {
        throw new Error("Wait for the current Facebook download to finish.");
    }

    downloading = true;

    try {
        return await withMediaDocument(function (send) {
            return (tryMediaCandidates(
                orderMediaCandidates(candidates),
                async function (candidate) {
                    const filename = getFilename(Object.assign({}, media, {
                        extension: candidate.extension,
                    }));
                    const id = candidate.kind === "dash" ? await saveDashMediaFile(candidate, filename, send) : await saveMediaFile(candidate.url, filename);

                    return {
                        id: id,
                        filename: filename,
                    };
                },
                onProgress,
            ));
        });
    } finally {
        downloading = false;
    }
}

export function registerFacebookDownloads() {
    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (message?.type !== messages.download) return;

        downloadFacebookMedia(message.media, sender, mediaDownloadProgress(sender, message.requestId))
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

