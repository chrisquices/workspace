export function getMetaMediaUrl(value, type) {
    try {
        const url = new URL(value);
        const trusted = ["cdninstagram.com", "fbcdn.net"].some(function (domain) { return (url.hostname.endsWith(`.${domain}`)); });
        const extension = url.pathname
            .match(/\.(jpg|jpeg|png|webp|avif|heic|mp4)$/i)?.[1]
            ?.toLowerCase();

        if (url.protocol !== "https:" || url.username || url.password || !trusted || !extension) {
            return null;
        }

        if (type === "video" ? extension !== "mp4" : extension === "mp4") {
            return null;
        }

        // Keep signed CDN addresses intact. Removing resize/signature parameters can invalidate them.
        return {
            url: url.href,
            extension: extension,
        };
    } catch {
        return null;
    }
}

export function getMetaMediaKey(value) {
    try {
        return new URL(value).pathname
            .split("/")
            .pop()
            ?.replace(/\.[a-z]+$/i, "") || "";
    } catch {
        return "";
    }
}

export async function fetchMetaMediaTrack(url, request = fetch) {
    if (!getMetaMediaUrl(url, "video")) {
        throw new Error("Invalid Meta media track address.");
    }

    const response = await request(url, {
        credentials: "omit",
        redirect: "follow",
        signal: AbortSignal.timeout(90000),
    });

    if (!response.ok) {
        throw Object.assign(new Error(`Video server returned ${response.status}.`), {
            retryable: response.status !== 429,
        });
    }

    if (!getMetaMediaUrl(response.url, "video")) {
        throw new Error("The video server redirected outside the media CDN.");
    }

    const range = response.headers
        .get("content-range")
        ?.match(/^bytes 0-(\d+)\/(\d+)$/);
    const completeRange = range && Number(range[1]) + 1 === Number(range[2]);

    if ((response.status === 206 && !completeRange) || /text|json|html/.test(response.headers.get("content-type") || "")) {
        throw new Error("The server did not supply a complete MP4 track.");
    }

    const bytes = new Uint8Array(await response.arrayBuffer());

    if (!bytes.length || (range && bytes.length !== Number(range[2]))) {
        throw new Error("The video track is incomplete.");
    }

    return bytes;
}


function xmlAttributes(source) {
    return Object.fromEntries([...source.matchAll(/([\w:]+)\s*=\s*["']([^"']*)["']/g)].map(function (match) { return ([match[1], match[2]]); }));
}

export function getMetaDashCandidates(manifest) {

    // Support Meta's static, single-period, complete-file DASH layout only.
    // Segment templates, encryption and multi-period streams require a different assembler.
    if (typeof manifest !== "string" || /ContentProtection|SegmentTemplate|SegmentList|<!DOCTYPE|type=["']dynamic/.test(manifest)
        || [...manifest.matchAll(/<Period\b/g)].length !== 1) {
        return [];
    }

    const videos = [];
    const audio = [];
    let requiresAudio = false;

    for (const set of manifest.matchAll(/<AdaptationSet\b([^>]*)>([\s\S]*?)<\/AdaptationSet\s*>/g)) {
        const defaults = xmlAttributes(set[1]);

        if (defaults.contentType === "audio" || defaults.mimeType === "audio/mp4") {
            requiresAudio = true;
        }

        for (const match of set[2].matchAll(/<Representation\b([^>]*)>([\s\S]*?)<\/Representation\s*>/g)) {
            const attributes = Object.assign(Object.create(null), defaults, xmlAttributes(match[1]));
            const isAudio = attributes.contentType === "audio" || attributes.mimeType === "audio/mp4";

            if (isAudio) requiresAudio = true;
            if (!/<SegmentBase\b/.test(match[2])) continue;

            const value = match[2]
                .match(/<BaseURL(?:\s[^>]*)?>([\s\S]*?)<\/BaseURL\s*>/)?.[1]
                ?.trim();
            const source = getMetaMediaUrl(value
                ?.replace(/&amp;/g, "&")
                .replace(/&quot;/g, "\"")
                .replace(/&apos;/g, "'")
                .replace(/&lt;/g, "<")
                .replace(/&gt;/g, ">"), "video");

            if (!source || /[?&](?:bytestart|byteend)=/.test(source.url)) {
                continue;
            }

            const candidate = {
                url: source.url,
                extension: source.extension,
                width: Number(attributes.width || 0),
                height: Number(attributes.height || 0),
                bitrate: Number(attributes.bandwidth || 0),
                codec: attributes.codecs,
            };

            if (isAudio) {
                audio.push(candidate);
            } else if (candidate.width > 0 && candidate.height > 0) {
                videos.push(candidate);
            }
        }
    }

    if (requiresAudio && !audio.length) return [];

    audio.sort(function (a, b) { return (b.bitrate - a.bitrate); });

    return videos.map(function (video) {
        return (({
            url: video.url,
            extension: video.extension,
            width: video.width,
            height: video.height,
            bitrate: video.bitrate,
            codec: video.codec,
            kind: "dash",
            resolution: Math.min(video.width, video.height),
            audio: audio,
        }));
    });
}


export function parseMetaResponse(text) {
    const source = text.replace(/^for\s*\(;;\);\s*/, "");

    try {
        return [JSON.parse(source)];
    } catch {
        return source
            .split("\n")
            .flatMap(function (line) {
                try {
                    return [JSON.parse(line)];
                } catch {
                    return [];
                }
            });
    }
}
