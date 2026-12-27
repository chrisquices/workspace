import chimeUrl from "@/audio/chime.mp3?url";
import { downloadErrorMessage } from "@services/media-download-service.js";
import { fetchMetaMediaTrack } from "@services/meta-media-service.js";
import { muxMp4Tracks } from "@services/mp4-service.js";

const tracks = new Map();
const files = new Map();

function loadTrack(url) {
    if (tracks.has(url)) return tracks.get(url);

    const request = fetchMetaMediaTrack(url);

    tracks.set(url, request);

    return request;
}

async function prepare(candidate) {
    const video = await loadTrack(candidate.url);
    const audioTracks = candidate.audio || [];
    let failure;

    for (const audio of audioTracks.length ? audioTracks : [null]) {
        try {
            const blob = muxMp4Tracks(video, audio ? await loadTrack(audio.url) : null);
            const url = URL.createObjectURL(blob);

            files.set(url, undefined);

            return {
                ok: true,
                url: url,
            };
        } catch (error) {
            if (error.retryable === false) throw error;

            failure = error;
        }
    }

    throw failure;
}

function playChime(startTime = 0) {
    return new Promise(function (resolve, reject) {
        const chime = new Audio(chimeUrl);

        chime.currentTime = startTime;
        chime.onended = function () {
            return (resolve({
                ok: true,
            }));
        };
        chime.onerror = function () { return (reject(new Error("Could not load the bundled chime."))); };

        chime
            .play()
            .catch(reject);
    });
}

async function playCompletionChime(triple) {
    if (!triple) return playChime();

    const plays = [0, 300, 600].map(async function (delay) {
        if (delay) {
            await new Promise(function (resolve) {
                setTimeout(resolve, delay);
            });
        }

        // Skip the bundled recording's silent lead-in.
        return playChime(1.085);
    });
    const results = await Promise.allSettled(plays);
    const failure = results.find(function (result) {
        return result.status === "rejected";
    });

    if (failure) {
        throw failure.reason;
    }

    return {
        ok: true,
    };
}

chrome.runtime.onMessage.addListener(function (message, sender, respond) {
    if (message?.target !== "offscreen" || sender.id !== chrome.runtime.id || sender.tab) {
        return;
    }

    if (message.type === "media:play-chime") {
        playCompletionChime(message.triple === true)
            .then(respond)
            .catch(function (error) {
                return (respond({
                    ok: false,
                    error: error.message,
                }));
            });

        return true;
    }

    if (message.type === "media:release") {
        const release = files.get(message.url);

        if (files.delete(message.url)) {
            URL.revokeObjectURL(message.url);
        }

        Promise
            .resolve()
            .then(function () { return (release?.()); })
            .then(function () {
                return (respond({
                    ok: true,
                }));
            });

        return true;
    }

    if (message.type === "media:prepare-youtube" || message.type === "media:prepare-x-stream") {

        // Chrome resets the worker's idle timer on messages from an offscreen document.
        const heartbeat = setInterval(
            function () {
                return (chrome.runtime
                    .sendMessage({
                        type: "media:keepalive",
                    })
                    .catch(function () {}));
            },
            20000,
        );
        const preparation = message.type === "media:prepare-youtube"
            ? import("@services/youtube-media-service.js").then(function ({ prepareYouTubeDownload }) { return (prepareYouTubeDownload(message.candidate)); })
            : import("@services/x-stream-service.js").then(function ({ prepareXStreamDownload }) { return (prepareXStreamDownload(message.url)); });

        preparation
            .then(function ({ blob, release }) {
                const url = URL.createObjectURL(blob);

                files.set(url, release);
                respond({
                    ok: true,
                    url: url,
                });
            })
            .catch(function (error) {
                return (respond({
                    ok: false,
                    error: downloadErrorMessage(error),
                    retryable: error?.retryable,
                }));
            })
            .finally(function () { return (clearInterval(heartbeat)); });

        return true;
    }

    if (message.type !== "media:prepare") return;

    prepare(message.candidate)
        .then(respond)
        .catch(function (error) {
            return (respond({
                ok: false,
                error: downloadErrorMessage(error),
                retryable: error?.retryable,
            }));
        });

    return true;
});
