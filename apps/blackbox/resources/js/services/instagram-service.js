import {getMetaMediaUrl as getInstagramMediaUrl, getMetaMediaKey as getInstagramMediaKey, getMetaDashCandidates as getInstagramDashCandidates, parseMetaResponse as parseInstagramResponse} from './meta-media-service.js';
import {rememberFeedData} from './feed-page-service.js';
export {getInstagramMediaUrl, getInstagramMediaKey, getInstagramDashCandidates, parseInstagramResponse};
import {closeMediaDocument, mediaDownloadProgress, orderMediaCandidates, requestMediaDownload, saveDashMediaFile, saveMediaFile, tryMediaCandidates} from './media-download-service.js';

// region --- Site and Media ------------------------------------------------------------------------------------------
const messages = {request: 'BLACKBOX_INSTAGRAM_QUERY_V2', response: 'BLACKBOX_INSTAGRAM_MEDIA_V2', download: 'instagram:download'};
const codePattern = /^[A-Za-z0-9_-]{5,30}$/;
const usernamePattern = /^[A-Za-z0-9_.]{1,30}$/;

export function isInstagramUrl(value) {
    try {
        const url = new URL(value);

        return url.protocol === 'https:' && (url.hostname === 'instagram.com' || url.hostname.endsWith('.instagram.com'));
    } catch {
        return false;
    }
}

function sharesMediaFrame(first, second) {
    const a = first.getBoundingClientRect();
    const b = second.getBoundingClientRect();

    return Math.abs(a.x - b.x) < 4 && Math.abs(a.y - b.y) < 4 && Math.abs(a.width - b.width) < 4 && Math.abs(a.height - b.height) < 4;
}

export function getInstagramVideoSource(video, container) {
    if (video.poster) return video.poster;

    // Home players include an author avatar; only a full-frame image can identify the video.
    const preview = [...container.querySelectorAll('img')].find(image => sharesMediaFrame(video, image));

    return preview?.currentSrc || preview?.src || video.currentSrc || video.src;
}

export function getInstagramPostCode(value) {
    try {
        return new URL(value, 'https://www.instagram.com').pathname.match(/^\/(?:[A-Za-z0-9_.]{1,30}\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,30})\/?$/)?.[1] || '';
    } catch {
        return '';
    }
}

function getFilename({date, username, id, index, extension}) {
    return `${date}-${username}-${id}${index > 1 ? `-${index}` : ''}.${extension}`;
}

function getCandidates(item, type) {
    const values = type === 'video'
        ? [...(item.video_versions || []), ...(item.video_resources || []), {url: item.video_url, width: item.dimensions?.width, height: item.dimensions?.height}]
        : [...(item.image_versions2?.candidates || []), ...(item.display_resources || []), {url: item.display_url || item.thumbnail_src, width: item.dimensions?.width, height: item.dimensions?.height}];

    const candidates = values.map(function (value) {
        const source = getInstagramMediaUrl(value.url || value.src, type);
        const width = Number(value.width || value.config_width || 0);
        const height = Number(value.height || value.config_height || 0);

        return source ? {...source, width, height, resolution: Math.min(width, height), bitrate: Number(value.bitrate || 0)} : null;
    }).filter(Boolean);

    if (type === 'video') candidates.push(...getInstagramDashCandidates(item.video_dash_manifest || item.dash_info?.video_dash_manifest));

    return orderMediaCandidates(candidates);
}

export function describeInstagramPost(item) {
    const id = item?.code || item?.shortcode;
    const username = item?.user?.username || item?.owner?.username;
    const seconds = Number(item?.taken_at || item?.taken_at_timestamp);

    if (!codePattern.test(id || '') || !usernamePattern.test(username || '') || !Number.isFinite(seconds) || seconds <= 0 || seconds > 8640000000000) return null;

    const date = new Date(seconds * 1000).toISOString().slice(0, 10);
    const children = item.carousel_media || item.edge_sidecar_to_children?.edges?.map(edge => edge.node) || [item];

    if (!Array.isArray(children)) return null;

    const media = children.map(function (child, offset) {
        if (!child || typeof child !== 'object') return null;

        const type = Number(child.media_type) === 2 || child.is_video || child.__typename === 'GraphVideo' || child.video_versions?.length || child.video_url || child.video_resources?.length ? 'video' : 'image';
        const candidates = getCandidates(child, type);
        const previews = getCandidates(child, 'image');

        if (!candidates.length) return null;

        const keys = [...new Set([...candidates, ...previews].map(candidate => getInstagramMediaKey(candidate.url)))];
        const file = {id, username, date, index: offset + 1, type, keys, ...candidates[0], candidates};

        return {...file, filename: getFilename(file)};
    }).filter(Boolean);

    return media.length ? {id, count: children.length, media} : null;
}

export function selectInstagramMedia(posts, {id, key, index, type}) {
    const post = posts.get(id);

    if (!post) return null;
    if (key) return post.media.find(media => media.type === type && media.keys.includes(key)) || null;
    // Blob-backed videos often have no poster. Only use an explicit slide index or a single attachment.
    if (Number.isInteger(index)) return post.media.find(media => media.type === type && media.index === index) || null;

    return post.count === 1 && post.media[0]?.type === type ? post.media[0] : null;
}

export function mergeInstagramPosts(previous, incoming) {
    if (!previous) return incoming;

    const attachments = new Map(previous.media.map(media => [media.index, media]));

    for (const media of incoming.media) {
        const old = attachments.get(media.index);
        const same = old?.keys.some(key => media.keys.includes(key));
        const preserve = same && (old.type === 'video' && media.type === 'image' || old.type === media.type && old.width * old.height > media.width * media.height);
        const selected = preserve ? old : media;
        const candidates = same && old.type === media.type ? orderMediaCandidates([...(old.candidates || [old]), ...(media.candidates || [media])]) : selected.candidates;
        attachments.set(media.index, same ? {...selected, ...candidates?.[0], candidates, keys: [...new Set([...old.keys, ...media.keys])]} : selected);
    }

    return {...incoming, count: Math.max(previous.count, incoming.count), media: [...attachments.values()].sort((a, b) => a.index - b.index)};
}

// endregion

// region --- Page Observer -------------------------------------------------------------------------------------------
export function createInstagramPageObserver() {
    const marker = Symbol.for('blackbox.instagram.observer.v2');

    if (window[marker]) return;

    window[marker] = true;
    const posts = new Map();
    const scripts = new WeakSet();
    const originalFetch = window.fetch;
    const originalOpen = XMLHttpRequest.prototype.open;

    function remember(data) {
        rememberFeedData(data, 'instagram');
        const queue = [data];
        let count = 0;

        while (queue.length && count++ < 50000) {
            const item = queue.pop();

            if (!item || typeof item !== 'object') continue;

            const post = describeInstagramPost(item);

            if (post) posts.set(post.id, mergeInstagramPosts(posts.get(post.id), post));

            for (const value of Object.values(item)) {
                if (value && typeof value === 'object') queue.push(value);
                else if (typeof value === 'string' && value.startsWith('{') && /"(?:video_versions|image_versions2|shortcode)"/.test(value)) {
                    queue.push(...parseInstagramResponse(value));
                }
            }
        }

        while (posts.size > 150) posts.delete(posts.keys().next().value);
    }

    function readEmbeddedData(postId) {
        for (const script of document.querySelectorAll('script[type="application/json"]')) {
            if (!script.textContent || scripts.has(script) && !(typeof postId === 'string' && script.textContent.includes(postId))) continue;

            const data = parseInstagramResponse(script.textContent);

            if (data.length) scripts.add(script);

            data.forEach(remember);
        }
    }

    function isMediaResponse(value) {
        try {
            const url = new URL(value, location.href);

            return isInstagramUrl(url.href) && /\/(graphql|api\/v1\/(feed|media|clips|users))\//.test(url.pathname);
        } catch {
            return false;
        }
    }

    // Observe requests Instagram already makes. Never request endpoints or retry failed responses.
    window.fetch = function (...args) {
        const request = originalFetch.apply(this, args);
        request.then(function (response) {
            if (!response.ok || !isMediaResponse(response.url) || !/json|javascript/.test(response.headers.get('content-type') || '')) return;

            response.clone().text().then(text => parseInstagramResponse(text).forEach(remember)).catch(function () {});
        }).catch(function () {});

        return request;
    };
    XMLHttpRequest.prototype.open = function (...args) {
        if (isMediaResponse(args[1])) {
            this.addEventListener('load', function () {
                if (this.status < 200 || this.status >= 300) return;

                try {
                    if (this.responseType === 'json') remember(this.response);
                    else if (!this.responseType || this.responseType === 'text') parseInstagramResponse(this.responseText).forEach(remember);
                } catch { /* Non-JSON responses do not contain media metadata. */ }
            }, {once: true});
        }

        return originalOpen.apply(this, args);
    };
    window.addEventListener('message', function (event) {
        if (event.source !== window || event.origin !== location.origin || event.data?.type !== messages.request) return;

        const {requestId, id, key, index, mediaType: type} = event.data;

        if (typeof requestId !== 'string' || !codePattern.test(id || '') || typeof key !== 'string' || !['image', 'video'].includes(type)) return;

        readEmbeddedData(id);
        const media = selectInstagramMedia(posts, {id, key, index, type});
        const post = posts.get(id);
        const available = post?.media.filter(file => file.type === type).map(file => file.index).join(', ');
        const error = !post ? 'Instagram has not loaded this post’s media details.' : available
            ? `This slide does not match the loaded ${type} details (slides ${available}).`
            : `Instagram has not supplied a complete ${type} download address for this post.`;
        window.postMessage({type: messages.response, requestId, media, error: media ? '' : error}, location.origin);
    });
    new MutationObserver(readEmbeddedData).observe(document.documentElement, {childList: true, subtree: true});
    readEmbeddedData();
}
// endregion

// region --- Media Controls ------------------------------------------------------------------------------------------
export function createInstagramDownloadButtons(renderControl) {
    const marker = Symbol.for('blackbox.instagram.controls');

    if (window[marker]) return;

    window[marker] = true;
    document.querySelectorAll('blackbox-media-download[data-site="instagram"]').forEach(host => host.remove());
    const controls = new Map();
    const resizeObserver = new ResizeObserver(scheduleMount);
    let scheduled = false;
    let processing = false;

    function getContext(element) {
        const video = element.tagName === 'VIDEO';
        const rect = element.getBoundingClientRect();

        if (rect.width < 140 || rect.height < 140) return null;

        const article = element.closest('article');
        let scope = element.closest('article, [role="dialog"], [aria-modal="true"]');
        const pageCode = getInstagramPostCode(location.href);

        if (!scope && pageCode) scope = element.closest('main, [role="main"], [role="presentation"]') || document.body;
        if (!scope) return null;

        // Reel viewers preload adjacent players without individual permalinks. Only the
        // player currently occupying the viewport can use the address bar's shortcode.
        if (!article && video && !element.closest('li')) {
            const visibleArea = function (player) {
                const bounds = player.getBoundingClientRect();

                return Math.max(0, Math.min(innerWidth, bounds.right) - Math.max(0, bounds.left))
                    * Math.max(0, Math.min(innerHeight, bounds.bottom) - Math.max(0, bounds.top));
            };
            const players = [...scope.querySelectorAll('video')];
            const active = players.sort((a, b) => visibleArea(b) - visibleArea(a))[0];

            if (players.length > 1 && (active !== element || !visibleArea(element))) return null;
        }

        // A video's poster can live in a separate overlay with a zero-height wrapper.
        if (!video && [...scope.querySelectorAll('video')].some(player => sharesMediaFrame(element, player))) return null;

        // Suggested-post tiles are links to other posts, not attachments of the opened post.
        if (!video && !element.closest('article') && getInstagramPostCode(element.closest('a[href]')?.href)) return null;

        const link = [...scope.querySelectorAll('a[href]')].find(link => getInstagramPostCode(link.href));
        const id = element.closest('article') ? getInstagramPostCode(link?.href) || pageCode : pageCode || getInstagramPostCode(link?.href);

        if (!id) return null;

        let container = element.parentElement;

        // Find the outer media-sized wrapper, above native click/mute overlays but below the slide.
        for (let parent = container.parentElement; parent && parent !== scope && parent.tagName !== 'LI'; parent = parent.parentElement) {
            const bounds = parent.getBoundingClientRect();

            if (Math.abs(bounds.width - rect.width) > 4 || Math.abs(bounds.height - rect.height) > 4) break;

            container = parent;
        }

        if (!video && container.querySelector('video')) return null;

        const source = video ? getInstagramVideoSource(element, container) : element.currentSrc || element.src;
        const key = getInstagramMediaKey(source.startsWith('blob:') ? '' : source);

        if (!video && !getInstagramMediaUrl(source, 'image')) return null;

        const slide = element.closest('li');
        const translation = slide?.style.transform.match(/translateX\((-?[\d.]+)px\)/);
        const slideWidth = slide?.getBoundingClientRect().width;
        const index = translation && slideWidth > 100 ? Math.round(Number(translation[1]) / slideWidth) + 1 : undefined;

        return {id, key, index, type: video ? 'video' : 'image', container};
    }

    function scheduleMount() {
        if (scheduled) return;

        scheduled = true;
        setTimeout(function () {
            scheduled = false;
            mount();
        }, 180);
    }

    function mount() {
        for (const [element, control] of controls) {
            if (element.isConnected) continue;

            control.destroy();
            controls.delete(element);
        }

        for (const element of document.querySelectorAll('video, img')) {
            const context = getContext(element);
            const previous = controls.get(element);
            const signature = context ? `${context.id}:${context.type}:${context.key}:${context.index || ''}` : '';

            if (previous?.signature === signature && previous.host.isConnected && previous.container === context?.container) continue;

            previous?.destroy();
            controls.delete(element);

            if (context) controls.set(element, createControl(element, context, signature));
        }
    }

    function createControl(element, context, signature) {
        const {container} = context;
        const host = document.createElement('blackbox-media-download');
        const position = container.style.position;
        const needsPosition = getComputedStyle(container).position === 'static';

        if (needsPosition) container.style.position = 'relative';

        Object.assign(host.dataset, {site: 'instagram', postId: context.id, mediaType: context.type, mediaIndex: String(context.index || 1)});
        container.append(host);
        resizeObserver.observe(element);
        const control = renderControl(host.attachShadow({mode: 'closed'}), function (event) {
            if (event.isTrusted) void submit(element, control.state, host);
        }, `Download ${context.type} · Highest quality`);

        return {signature, container, host, destroy() {
            control.destroy();
            host.remove();
            resizeObserver.unobserve(element);

            if (needsPosition && container.style.position === 'relative') container.style.position = position;
        }};
    }

    function requestMedia(context) {
        return new Promise(function (resolve, reject) {
            const requestId = crypto.randomUUID();
            const timer = setTimeout(function () {
                window.removeEventListener('message', receive);
                reject(new Error('Blackbox is not connected to this page yet. Open a post normally and try again.'));
            }, 4000);

            function receive(event) {
                if (event.source !== window || event.origin !== location.origin || event.data?.type !== messages.response || event.data.requestId !== requestId) return;

                clearTimeout(timer);
                window.removeEventListener('message', receive);

                if (event.data.error) reject(new Error(event.data.error));
                else resolve(event.data.media);
            }

            window.addEventListener('message', receive);
            window.postMessage({type: messages.request, requestId, id: context.id, key: context.key, index: context.index, mediaType: context.type}, location.origin);
        });
    }

    async function submit(element, state, host) {
        const context = getContext(element);

        if (!context || state.processing) return;
        if (processing) {
            host.title = 'Wait for the current Instagram download to finish.';

            return;
        }

        processing = state.processing = true;
        state.outcome = '';
        state.status = 'Finding this slide’s original media…';

        try {
            const media = await requestMedia(context);

            if (!media) throw new Error('Instagram has not loaded this media’s download details. Open the post normally and try again.');

            const current = getContext(element);

            if (!element.isConnected || !current || current.id !== context.id || current.key !== context.key || current.index !== context.index) throw new Error('The slide changed. Click its button again.');

            state.status = `Downloading ${media.width} × ${media.height} ${media.type}…`;
            host.dataset.quality = `${media.width}x${media.height}`;
            const result = await requestMediaDownload({type: messages.download, media}, state, host);

            if (!result?.ok) throw new Error(result?.error || 'Download failed.');

            state.outcome = 'success';
            host.dataset.quality = `${result.width || media.width}x${result.height || media.height}`;
            state.status = `Saved ${result.filename || media.filename} · ${result.quality}`;
        } catch (error) {
            state.outcome = 'error';
            state.status = error.message || 'Download failed. No retry was made.';
        } finally {
            processing = state.processing = false;
            host.dataset.status = state.outcome;
            host.title = state.status;
        }
    }

    new MutationObserver(scheduleMount).observe(document.documentElement, {childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'poster', 'href', 'style']});
    document.addEventListener('loadedmetadata', scheduleMount, true);
    document.addEventListener('load', scheduleMount, true);
    window.addEventListener('popstate', scheduleMount);
    document.addEventListener('scroll', scheduleMount, true);
    document.addEventListener('fullscreenchange', scheduleMount);
    mount();
}
// endregion

// region --- Downloads -----------------------------------------------------------------------------------------------
let downloading = false;

export async function downloadInstagramMedia(media, sender, onProgress) {
    if (sender.frameId !== 0 || !isInstagramUrl(sender.url || sender.tab?.url)) throw new Error('Downloads must start from Instagram.');
    if (!codePattern.test(media?.id || '') || !usernamePattern.test(media.username || '') || !/^\d{4}-\d{2}-\d{2}$/.test(media.date) || !Number.isInteger(media.index) || media.index < 1 || media.index > 100 || media.filename !== getFilename(media)) throw new Error('Invalid Instagram media filename.');
    if (!['image', 'video'].includes(media.type) || getInstagramMediaUrl(media.url, media.type)?.extension !== media.extension) throw new Error('This is not an Instagram media address.');

    const candidates = media.candidates || [media];

    if (!Array.isArray(candidates) || !candidates.length || candidates.length > 100 || candidates.some(candidate => {
        if (getInstagramMediaUrl(candidate.url, media.type)?.extension !== candidate.extension) return true;
        if (candidate.kind !== undefined && candidate.kind !== 'dash') return true;

        return candidate.kind === 'dash' && (media.type !== 'video' || !Array.isArray(candidate.audio) || candidate.audio.length > 20
            || candidate.audio.some(track => !getInstagramMediaUrl(track.url, 'video')));
    })) throw new Error('Invalid Instagram media variants.');
    if (downloading) throw new Error('Wait for the current Instagram download to finish.');

    downloading = true;

    try {
        return await tryMediaCandidates(orderMediaCandidates(candidates), async function (candidate) {
            const filename = getFilename({...media, extension: candidate.extension});
            const id = candidate.kind === 'dash' ? await saveDashMediaFile(candidate, filename) : await saveMediaFile(candidate.url, filename);

            return {id, filename};
        }, onProgress);
    } finally {
        if (candidates.some(candidate => candidate.kind === 'dash')) await closeMediaDocument().catch(function () {});

        downloading = false;
    }
}

export function registerInstagramDownloads() {
    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (message?.type !== messages.download) return;

        downloadInstagramMedia(message.media, sender, mediaDownloadProgress(sender, message.requestId)).then(respond).catch(function (error) {
            respond({ok: false, error: error.message || 'Media download failed.'});
        });

        return true;
    });
    // Activate existing tabs after an extension update without reloading Instagram.
    chrome.runtime.onInstalled.addListener(async function () {
        const tabs = await chrome.tabs.query({url: ['https://*.instagram.com/*']});

        for (const tab of tabs) {
            try {
                const [page] = await chrome.scripting.executeScript({target: {tabId: tab.id}, world: 'MAIN', files: ['instagram-main.js']});

                if (page?.documentId) await chrome.scripting.executeScript({target: {tabId: tab.id, documentIds: [page.documentId]}, files: ['instagram-content.js']});
            } catch { /* A tab may close or navigate during an update. */ }
        }
    });
}
// endregion
