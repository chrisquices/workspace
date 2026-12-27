import { SabrStream } from "googlevideo/sabr-stream";
import { BlobSource, EncodedAudioPacketSource, EncodedPacketSink, EncodedVideoPacketSource, Input, MP4, Mp4OutputFormat, Output, StreamTarget } from "mediabunny";
import { getYouTubeMediaUrl } from "@services/youtube-source.js";

let storage;

function mediaStorage() {
    storage ??= (async function () {
        const root = await navigator.storage.getDirectory();
        const directory = await root.getDirectoryHandle("blackbox-youtube-downloads", {
            create: true,
        });

        // A new offscreen document has no active jobs from the previous document.
        for await (const [job] of directory.entries()) {
            await directory
                .removeEntry(job, {
                    recursive: true,
                })
                .catch(function () {});
        }

        return directory;
    })();
    return storage;
}

async function writeTrack(directory, name, stream, signal) {
    if (!stream) {
        throw new Error("YouTube did not supply a media track.");
    }

    const handle = await directory.getFileHandle(name, {
        create: true,
    });
    const writable = await handle.createWritable();

    await stream.pipeTo(writable, {
        signal: signal,
    });

    const file = await handle.getFile();

    if (!file.size) {
        throw new Error("YouTube returned an empty media track.");
    }

    return file;
}

function fetchYouTube(url, options) {
    if (!getYouTubeMediaUrl(url)) {
        throw new Error("Invalid YouTube media address.");
    }

    return fetch(url, Object.assign({}, options, {
        credentials: "omit",
        redirect: "error",
    }));
}

async function downloadTrack(directory, name, url, signal) {
    const response = await fetchYouTube(url, {
        signal: signal,
    });

    if (!response.ok) {
        throw Object.assign(new Error(`YouTube returned HTTP ${response.status}.`), {
            retryable: response.status !== 429,
        });
    }

    const type = response.headers.get("content-type") ?? "";
    const range = response.headers
        .get("content-range")
        ?.match(/^bytes 0-(\d+)\/(\d+)$/);

    if (!/^(?:video\/|audio\/|application\/octet-stream)/i.test(type)
        || (response.status === 206 && (!range || Number(range[1]) + 1 !== Number(range[2])))) {
        await response.body?.cancel();

        throw new Error("YouTube did not supply a complete media track.");
    }

    const expectedSize = Number(range?.[2] || response.headers.get("content-length") || new URL(url).searchParams.get("clen"));
    const file = await writeTrack(directory, name, response.body, signal);

    if (expectedSize > 0 && file.size !== expectedSize) {
        throw new Error("The YouTube track was incomplete.");
    }

    return file;
}

async function downloadAdaptiveTracks(directory, sabr, signal) {
    const { videoId, session, videoFormat, audioFormat } = sabr;
    let rateLimited = false;
    const source = new SabrStream({
        videoId: videoId,
        formats: [videoFormat, audioFormat],
        serverAbrStreamingUrl: session.url,
        videoPlaybackUstreamerConfig: session.config,
        clientInfo: session.clientInfo,
        poToken: session.poToken,

        fetchFunction: async function (url, options) {
            if (rateLimited) {
                throw new Error("YouTube is rate limiting downloads.");
            }

            const response = await fetchYouTube(url, options);

            rateLimited = response.status === 429;

            return response;
        },
    });
    const { videoStream, audioStream } = source.start({
        videoFormat: videoFormat,
        audioFormat: audioFormat,
        maxRetries: 2,
        isPostLiveDvr: false,
    });
    const writes = [writeTrack(directory, "video", videoStream, signal), writeTrack(directory, "audio", audioStream, signal)];

    try {
        return await Promise.all(writes);
    } catch {
        await source
            .abort()
            .catch(function () {});
        await Promise.allSettled(writes);

        if (rateLimited) {
            throw Object.assign(new Error("YouTube is rate limiting downloads. Try again later."), {
                retryable: false,
            });
        }

        throw new Error("The YouTube adaptive stream did not finish. Play the video and try again.");
    }
}

async function copyPackets(track, output, duration) {
    const decoderConfig = await track.getDecoderConfig();

    if (!decoderConfig) {
        throw new Error("The YouTube track codec is unavailable.");
    }

    let metadata = {
        decoderConfig: decoderConfig,
    };
    let firstTime = Infinity;
    let endTime = -Infinity;

    for await (const packet of new EncodedPacketSink(track).packets()) {
        await output.add(packet, metadata);

        metadata = undefined;
        firstTime = Math.min(firstTime, packet.timestamp);
        endTime = Math.max(endTime, packet.timestamp + packet.duration);
    }

    if (endTime - firstTime < duration - Math.min(2, duration * 0.1)) {
        throw new Error("A YouTube track ended before the video finished.");
    }

    output.close();
}

async function verifyMp4(file, duration) {
    const input = new Input({
        formats: [MP4],
        source: new BlobSource(file),
    });

    try {
        const [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);

        if (!video || !audio) {
            throw new Error("The MP4 is missing its video or audio track.");
        }

        const lengths = await Promise.all([video.getDurationFromMetadata(), audio.getDurationFromMetadata()]);

        if (lengths.some(function (length) { return (length !== null && length < duration - Math.min(2, duration * 0.1)); })) {
            throw new Error("The MP4 ended before the YouTube video finished.");
        }
    } finally {
        input.dispose();
    }
}

async function muxYouTubeTracks(directory, [videoFile, audioFile], duration) {
    const videoInput = new Input({
        formats: [MP4],
        source: new BlobSource(videoFile),
    });
    const audioInput = new Input({
        formats: [MP4],
        source: new BlobSource(audioFile),
    });
    let output;

    try {
        const [videoTrack, audioTrack] = await Promise.all([videoInput.getPrimaryVideoTrack(), audioInput.getPrimaryAudioTrack()]);

        if (!videoTrack || !audioTrack) {
            throw new Error("Separate YouTube audio and video tracks are required.");
        }

        const [videoCodec, audioCodec] = await Promise.all([videoTrack.getCodec(), audioTrack.getCodec()]);

        if (!videoCodec || !audioCodec) {
            throw new Error("The YouTube track codecs are unavailable.");
        }

        const video = new EncodedVideoPacketSource(videoCodec);
        const audio = new EncodedAudioPacketSource(audioCodec);
        const file = await directory.getFileHandle("output", {
            create: true,
        });
        const format = new Mp4OutputFormat({
            fastStart: false,
        });

        output = new Output({
            format: format,
            target: new StreamTarget(await file.createWritable(), {
                chunked: true,
            }),
        });

        output.addVideoTrack(video);
        output.addAudioTrack(audio);
        await output.start();
        await Promise.all([copyPackets(videoTrack, video, duration), copyPackets(audioTrack, audio, duration)]);
        await output.finalize();

        return await file.getFile();
    } catch (error) {
        await output
            ?.cancel()
            .catch(function () {});

        throw error;
    } finally {
        videoInput.dispose();
        audioInput.dispose();
    }
}

async function downloadYouTubeTracks(directory, candidate, timeout) {
    if (candidate.sabr) {
        return downloadAdaptiveTracks(directory, candidate.sabr, timeout);
    }

    if (!candidate.audio?.length) {
        return [await downloadTrack(directory, "video", candidate.url, timeout)];
    }

    // Cancel the other transfer before removing the job if either direct track fails.
    const abort = new AbortController();
    const signal = AbortSignal.any([timeout, abort.signal]);
    const downloads = [
        downloadTrack(directory, "video", candidate.url, signal),
        downloadTrack(directory, "audio", candidate.audio[0].url, signal),
    ];

    try {
        return await Promise.all(downloads);
    } catch (error) {
        abort.abort();
        await Promise.allSettled(downloads);

        throw error;
    }
}

export async function prepareYouTubeDownload(candidate) {
    const storage = await mediaStorage();
    const job = crypto.randomUUID();
    const directory = await storage.getDirectoryHandle(job, {
        create: true,
    });

    function release() {
        return (storage
            .removeEntry(job, {
                recursive: true,
            })
            .catch(function () {}));
    }

    const timeout = AbortSignal.timeout(20 * 60000);

    try {
        const tracks = await downloadYouTubeTracks(directory, candidate, timeout);
        let file = tracks[0];

        if (candidate.extension === "webm") {
            const { convertWebmToMp4 } = await import("@services/mp4-conversion-service.js");

            file = await convertWebmToMp4(tracks);
        } else if (tracks.length === 2) {
            file = await muxYouTubeTracks(directory, tracks, candidate.duration);
        }

        await verifyMp4(file, candidate.duration);

        return {
            blob: new Blob([file], {
                type: "video/mp4",
            }),
            release: release,
        };
    } catch (error) {
        await release();

        throw error;
    }
}
