import { buildSabrFormat } from "googlevideo/utils";
import { downloadErrorMessage, mediaDownloadProgress, orderMediaCandidates, savePreparedMediaFile, tryMediaCandidates } from "@services/media-download-service.js";
import { withMediaDocument } from "@services/offscreen-media-service.js";
import { getYouTubePlayback, registerYouTubePlayback } from "@services/youtube-playback-service.js";
import { getYouTubeMediaUrl, getYouTubeVideoId, readYouTubePlayer, youTubeDownloadMessage } from "@services/youtube-source.js";

const downloads = new Set();

function mediaInfo(format) {
    const type = /^(video|audio)\/(mp4|webm)(?:;|$)/.exec(format?.mimeType ?? "");

    if (!type || !Number.isInteger(format.itag)) {
        return null;
    }

    const [, kind, extension] = type;

    return {
        format: format,
        extension: extension,
        kind: kind,
        width: Number(format.width) || 0,
        height: Number(format.height) || 0,
        bitrate: Number(format.bitrate) || 0,
        fps: Number(format.fps) || 0,
    };
}

function directTrack(format) {
    const url = getYouTubeMediaUrl(format?.url);

    if (!url || url.searchParams.get("itag") !== String(format.itag)
        || url.searchParams.has("range") || url.searchParams.has("ump") || url.searchParams.has("sabr")) {
        return null;
    }

    return url.href;
}

function rankVideo(a, b) {
    return b.width * b.height - a.width * a.height || b.fps - a.fps || b.bitrate - a.bitrate;
}

function bestAudio(formats, video) {
    return formats
        .filter(function (audio) { return (audio.kind === "audio" && audio.extension === video.extension); })
        .sort(function (a, b) {
            return (Number(Boolean(b.format.audioTrack?.audioIsDefault)) - Number(Boolean(a.format.audioTrack?.audioIsDefault))
                || Number(Boolean(a.format.isDrc)) - Number(Boolean(b.format.isDrc)) || b.bitrate - a.bitrate);
        })[0];
}

function playbackFormats(formats) {
    if (!Array.isArray(formats)) return [];

    return formats
        .slice(0, 200)
        .map(mediaInfo)
        .filter(Boolean);
}

function getCandidates(metadata, session, videoId) {
    function durationFor({ format }) { return (Number(format.approxDurationMs) / 1000 || metadata.duration); }

    const progressive = playbackFormats(metadata.formats)
        .filter(function (track) { return (track.kind === "video"); })
        .map(function (track) {
            track.url = directTrack(track.format);
            track.duration = durationFor(track);

            return track;
        })
        .filter(function (track) { return (track.url); });

    const adaptive = playbackFormats(metadata.adaptiveFormats);
    const direct = adaptive
        .map(function (track) {
            return {
                format: track.format,
                extension: track.extension,
                kind: track.kind,
                width: track.width,
                height: track.height,
                bitrate: track.bitrate,
                fps: track.fps,
                url: directTrack(track.format),
            };
        })
        .filter(function (track) { return (track.url); });
    const paired = direct
        .filter(function (video) { return (video.kind === "video"); })
        .flatMap(function (video) {
            const audio = bestAudio(direct, video);

            return audio
                ? [
                        {
                            format: video.format,
                            extension: video.extension,
                            width: video.width,
                            height: video.height,
                            bitrate: video.bitrate,
                            fps: video.fps,
                            kind: "dash",
                            url: video.url,
                            audio: [
                                {
                                    url: audio.url,
                                },
                            ],
                            duration: durationFor(video),
                        },
                    ]
                : [];
        });

    const candidates = [...progressive, ...paired];

    if (session) {
        for (const video of adaptive
            .filter(function (track) { return (track.kind === "video"); })
            .sort(rankVideo)) {
            const audio = bestAudio(adaptive, video);

            if (!audio) continue;

            try {
                const videoFormat = buildSabrFormat(video.format);
                const audioFormat = buildSabrFormat(audio.format);

                if (!videoFormat.hasVideo || !audioFormat.hasAudio) {
                    continue;
                }

                candidates.push({
                    format: video.format,
                    extension: video.extension,
                    width: video.width,
                    height: video.height,
                    bitrate: video.bitrate,
                    fps: video.fps,
                    kind: "dash",
                    url: session.url,
                    duration: durationFor(video),
                    sabr: {
                        videoId: videoId,
                        session: session,
                        videoFormat: videoFormat,
                        audioFormat: audioFormat,
                    },
                });

                break;
            } catch {

                // Invalid format attributes do not prevent using the next rendition.
            }
        }
    }

    return orderMediaCandidates(candidates).map(function ({ format: _format, ...candidate }) { return (candidate); });
}

function filenameFor(title, videoId) {
    const safe = Array
        .from(String(title ?? "")
            .replace(/[<>:"/\\|?*\p{Cc}]/gu, " ")
            .replace(/\s+/g, " ")
            .trim(),
        )
        .slice(0, 65)
        .join("")
        .replace(/^[ .]+|[ .]+$/g, "");

    return `${safe || "YouTube"} [${videoId}].mp4`;
}

async function downloadVideo(message, sender) {
    const { videoId } = message;
    const tabId = sender.tab?.id;

    if (sender.id !== chrome.runtime.id || !Number.isInteger(tabId) || sender.frameId !== 0
        || !videoId || getYouTubeVideoId(sender.url) !== videoId) {
        throw new Error("Open the YouTube video or Short to download it.");
    }

    if (downloads.has(tabId)) {
        throw new Error("Wait for the current YouTube download to finish.");
    }

    downloads.add(tabId);

    try {
        const target = sender.documentId
            ? {
                    tabId: tabId,
                    documentIds: [sender.documentId],
                }
            : {
                    tabId: tabId,
                    frameIds: [0],
                };
        const [{ result: metadata } = {}] = await chrome.scripting.executeScript({
            target: target,
            world: "MAIN",
            func: readYouTubePlayer,
            args: [videoId],
        });

        if (metadata?.live) {
            throw new Error("YouTube live streams are unavailable for download.");
        }

        if (!Number.isFinite(metadata?.duration) || metadata.duration <= 0) {
            throw new Error("Play the video before downloading it.");
        }

        const session = await getYouTubePlayback(metadata.serverAbrStreamingUrl, sender);
        const candidates = getCandidates(metadata, session, videoId);

        if (!candidates.length) {
            throw new Error("No downloadable YouTube stream is available. Play the video and try again.");
        }

        const filename = filenameFor(metadata.title, videoId);
        const onProgress = mediaDownloadProgress(sender, message.requestId);

        return await withMediaDocument(function (send) {
            return (tryMediaCandidates(
                candidates,
                async function (candidate) {
                    if (candidate.extension === "webm") {
                        onProgress({
                            status: "Downloading and converting to MP4…",
                        });
                    }

                    const id = await savePreparedMediaFile({
                        type: "media:prepare-youtube",
                        candidate: candidate,
                    }, filename, send);

                    return {
                        id: id,
                        filename: filename,
                    };
                },
                onProgress,
            ));
        });
    } finally {
        downloads.delete(tabId);
    }
}

export function registerYouTubeDownloads() {
    registerYouTubePlayback();
    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (message?.type !== youTubeDownloadMessage) {
            return;
        }

        downloadVideo(message, sender)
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
