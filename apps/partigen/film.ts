import type {PartigenRaster} from 'workspace-packages/ui-engines/partigen';
import type {FilmSource} from '#partigen/story-player';
import {createWebMTrack} from '#partigen/webm';

export async function getPaintStill(frame: PartigenRaster): Promise<Blob> {
    const canvas = document.createElement('canvas');
    canvas.width = frame.width;
    canvas.height = frame.height;
    const context = canvas.getContext('2d');

    if (!context) {
        throw new Error('A 2D canvas is required to save this frame.');
    }

    context.putImageData(new ImageData(frame.pixels, frame.width, frame.height), 0, 0);
    return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) {
            if (blob) resolve(blob);
            else reject(new Error('The browser could not encode this PNG.'));
        }, 'image/png');
    });
}

export async function getPaintFilm(clip: FilmSource, start: number, end: number, signal: AbortSignal,
    onProgress: (progress: number) => void): Promise<Blob> {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
        throw new Error('Video export needs a browser with WebCodecs video encoding. PNG export is available.');
    }

    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > clip.durationMs || start >= end) {
        throw new RangeError('Choose a nonempty film range within the painting timeline.');
    }

    const fps = 24;
    const sampleCount = Math.ceil((end - start) * fps / 1000);
    const count = sampleCount + fps;
    let config: VideoEncoderConfig | null = null;
    for (const codec of ['vp09.00.40.08', 'vp8']) {
        const candidate: VideoEncoderConfig = {codec: codec, width: clip.width, height: clip.height, framerate: fps,
            bitrate: Math.max(1400000, Math.min(18000000, clip.width * clip.height * 7)), latencyMode: 'realtime'};

        if ((await VideoEncoder.isConfigSupported(candidate)).supported) {
            config = candidate;
            break;
        }
    }
    signal.throwIfAborted();

    if (!config) {
        throw new Error('This browser cannot encode VP8 or VP9 at the selected resolution.');
    }

    const movie = createWebMTrack(clip.width, clip.height, fps, config.codec === 'vp8' ? 'VP8' : 'VP9');
    let failure: Error | undefined;
    let encoded = 0;
    const encoder = new VideoEncoder({
        output: function (chunk) {
            const bytes = new Uint8Array(chunk.byteLength);
            chunk.copyTo(bytes);
            movie.addFrame(chunk.timestamp / 1000, chunk.type === 'key', bytes);
            encoded++;
            onProgress(encoded / count);
        },
        error: function (cause) {failure = cause;},
    });

    try {
        encoder.configure(config);
        let pixels: Uint8ClampedArray<ArrayBuffer> | undefined;
        for (let i = 0; i < count; i++) {
            signal.throwIfAborted();
            if (failure) throw failure;

            if (i <= sampleCount) {
                pixels = (await clip.read(Math.min(end, start + i * 1000 / fps))).pixels;
            }

            const timestamp = Math.round(i * 1e6 / fps);
            const frame = new VideoFrame(pixels!, {format: 'RGBA', codedWidth: clip.width, codedHeight: clip.height,
                timestamp: timestamp, duration: Math.round((i + 1) * 1e6 / fps) - timestamp});
            try {
                encoder.encode(frame, {keyFrame: i % (2 * fps) === 0});
            } finally {
                frame.close();
            }

            if (i % 3 === 0 || encoder.encodeQueueSize >= 5) {
                do {
                    await new Promise<void>(function (resolve) {setTimeout(resolve, 0);});
                    signal.throwIfAborted();
                    if (failure) throw failure;
                } while (encoder.encodeQueueSize >= 5);
            }
        }
        await encoder.flush();
        signal.throwIfAborted();
        if (failure) throw failure;

        if (encoded !== count) {
            throw new Error('The video encoder dropped frames. Try a lower paint resolution.');
        }

        return movie.getMovie(count * 1000 / fps);
    } finally {
        if (encoder.state !== 'closed') encoder.close();
    }
}
