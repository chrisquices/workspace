import { VideoPlaybackAbrRequest } from "googlevideo/protos";
import { concatenateChunks, u8ToBase64 } from "googlevideo/utils";
import { getYouTubeMediaUrl, getYouTubePlaybackKey, isYouTubeOrigin, youTubeMediaMatch } from "@services/youtube-source.js";

const storageKey = "blackbox:youtube-playback";
let loadingSessions;

function playbackSessions() {
    loadingSessions ??= chrome.storage.session
        .get(storageKey)
        .then(function (stored) { return (new Map(stored[storageKey] ?? [])); })
        .catch(function (error) {
            loadingSessions = undefined;
            throw error;
        });

    return loadingSessions;
}

function readPlaybackRequest(raw) {
    const parts = raw?.map(function (part) { return (part.bytes); });

    if (!parts?.length || parts.some(function (part) { return (!(part instanceof ArrayBuffer)); })
        || parts.reduce(function (size, part) { return (size + part.byteLength); }, 0) > 128 * 1024) {
        return null;
    }

    try {
        const { streamerContext, videoPlaybackUstreamerConfig } = VideoPlaybackAbrRequest.decode(concatenateChunks(parts.map(function (part) { return (new Uint8Array(part)); })));

        if (!streamerContext?.clientInfo || !videoPlaybackUstreamerConfig?.length || videoPlaybackUstreamerConfig.length > 32 * 1024) {
            return null;
        }

        return {
            clientInfo: streamerContext.clientInfo,
            config: u8ToBase64(videoPlaybackUstreamerConfig),
            poToken: streamerContext.poToken?.length ? u8ToBase64(streamerContext.poToken) : undefined,
        };
    } catch {
        return null;
    }
}

async function capturePlayback(details) {
    if (details.method !== "POST" || !isYouTubeOrigin(details.initiator)) {
        return;
    }

    const url = getYouTubeMediaUrl(details.url);

    if (!url || url.searchParams.get("sabr") !== "1") {
        return;
    }

    const key = getYouTubePlaybackKey(url);
    const expiresAt = Math.min(Number(url.searchParams.get("expire")) * 1000, Date.now() + 30 * 60000);

    if (!key || expiresAt <= Date.now()) return;

    const sessions = await playbackSessions();
    const prior = sessions.get(key);

    if (prior?.poToken && prior.recordedAt > Date.now() - 60000) {
        return;
    }

    const request = readPlaybackRequest(details.requestBody?.raw);

    if (!request || (prior?.poToken && !request.poToken)) {
        return;
    }

    sessions.delete(key);
    sessions.set(key, {
        clientInfo: request.clientInfo,
        config: request.config,
        poToken: request.poToken,
        url: url.href,
        tabId: details.tabId,
        documentId: details.documentId,
        recordedAt: Date.now(),
        expiresAt: expiresAt,
    });

    for (const [id, session] of sessions) {
        if (session.expiresAt <= Date.now() || sessions.size > 32) {
            sessions.delete(id);
        }
    }

    await chrome.storage.session.set({
        [storageKey]: [...sessions.entries()],
    });
}

export async function getYouTubePlayback(value, sender) {
    const url = getYouTubeMediaUrl(value);
    const key = url && getYouTubePlaybackKey(url);

    if (!key) return null;

    const session = (await playbackSessions()).get(key);

    if (!session || session.expiresAt <= Date.now() || (session.tabId >= 0 && session.tabId !== sender.tab.id)
        || (session.documentId && sender.documentId && session.documentId !== sender.documentId)) {
        return null;
    }

    return session;
}

export function registerYouTubePlayback() {
    chrome.webRequest.onBeforeRequest.addListener(
        function (details) {
            void capturePlayback(details).catch(function () {});
        },
        {
            urls: [youTubeMediaMatch],
        },
        ["requestBody"],
    );
}
