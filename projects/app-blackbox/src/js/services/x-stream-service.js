import { BufferTarget, Conversion, HLS, Input, MP4, Mp4OutputFormat, Output, UrlSource } from "mediabunny";
import { getXVideoStreamRoot, isXVideoMasterPlaylist } from "@services/x-service.js";

export async function prepareXStreamDownload(url) {
    const root = getXVideoStreamRoot(url);

    if (!isXVideoMasterPlaylist(url, root)) {
        throw new Error("Invalid X video playlist.");
    }

    const timeout = AbortSignal.timeout(180000);
    const source = new UrlSource(url, {
        getRetryDelay() {
            return null;
        },

        async fetchFn(address, options) {
            const href = address instanceof Request ? address.url : address;

            if (getXVideoStreamRoot(href) !== root) {
                throw new Error("The X playlist refers to a media file outside this video.");
            }

            const headers = new Headers(options?.headers);

            // X permits cross-origin full-segment reads without exposing Content-Range.
            headers.delete("Range");

            const response = await fetch(href, {
                headers: headers,
                credentials: "omit",
                redirect: "error",
                signal: options?.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
            });

            if (!response.ok) {
                throw new Error(`X’s video server returned HTTP ${response.status}.`);
            }

            return response;
        },
    });
    const input = new Input({
        formats: [HLS, MP4],
        source: source,
    });
    const target = new BufferTarget();
    const output = new Output({
        format: new Mp4OutputFormat(),
        target: target,
    });

    try {
        const conversion = await Conversion.init({
            input: input,
            output: output,
            tracks: "primary",
            copy: {
                mode: "forced",
            },
            showWarnings: false,
        });
        const [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);

        if (!conversion.isValid || !video || !conversion.utilizedTracks.includes(video)
            || (audio && !conversion.utilizedTracks.includes(audio))) {
            throw new Error("X’s video and audio tracks could not be combined into an MP4.");
        }

        await conversion.execute();

        if (!target.buffer?.byteLength) {
            throw new Error("X returned an empty video.");
        }

        return {
            blob: new Blob([target.buffer], {
                type: "video/mp4",
            }),
        };
    } finally {
        input.dispose();
    }
}
