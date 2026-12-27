import { BlobSource, Input, MP4 } from "mediabunny";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import coreAsset from "@ffmpeg/core?url";
import wasmAsset from "@ffmpeg/core/wasm?url";

import { fps, modelLength } from "@services/minimax-workflow.js";

let conversions = Promise.resolve();

async function encode(files, args, message, videoOptions) {
    const ffmpeg = new FFmpeg();

    try {
        await ffmpeg.load({
            coreURL: new URL(coreAsset, import.meta.url).href,
            wasmURL: new URL(wasmAsset, import.meta.url).href,
        });
        await ffmpeg.createDir("/input");

        // WORKERFS reads from the staged files on demand instead of copying them into WASM memory.
        await ffmpeg.mount("WORKERFS", {
            files: files,
        }, "/input");

        const result = await ffmpeg.exec([
            "-xerror",
            ...args,
            ...videoOptions,
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            "/output.mp4",
        ]);

        if (result !== 0) throw new Error(message);

        const data = await ffmpeg.readFile("/output.mp4");

        if (!(data instanceof Uint8Array) || !data.length) {
            throw new Error("FFmpeg returned an empty MP4.");
        }

        return new Blob([data], {
            type: "video/mp4",
        });
    } finally {
        ffmpeg.terminate();
    }
}

function queueEncoding(files, args, message, videoOptions = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p"]) {
    const conversion = conversions.then(function () { return (encode(files, args, message, videoOptions)); });

    conversions = conversion.catch(function () {});

    return conversion;
}

export function convertWebmToMp4([video, audio]) {
    const files = [new File([video], "video.webm")];
    const args = ["-i", "/input/video.webm"];

    if (audio) {
        files.push(new File([audio], "audio.webm"));
        args.push("-i", "/input/audio.webm");
    }

    args.push("-map", "0:v:0", "-map", audio ? "1:a:0" : "0:a:0", "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2");

    return queueEncoding(files, args, "FFmpeg could not convert this YouTube stream to MP4.");
}

export async function assembleWorkflowVideo(blobs, clips) {

    // Each cloud clip takes its shape from its own first frame. Fit the joined MP4 to the first clip.
    let fit = "";

    if (clips.length > 1) {
        const input = new Input({
            formats: [MP4],
            source: new BlobSource(blobs[0]),
        });

        try {
            const track = await input.getPrimaryVideoTrack();

            if (!track) {
                throw new Error("The first generated clip contains no video track.");
            }

            const [width, height] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight()]);

            fit = `scale=${width}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,`;
        } finally {
            input.dispose();
        }
    }

    const files = blobs.map(function (blob, i) { return (new File([blob], i + ".mp4")); });
    const args = files.flatMap(function (file) { return (["-i", "/input/" + file.name]); });
    const filters = [];
    const streams = [];

    for (const [i, clip] of clips.entries()) {
        const source = modelLength(clip.frames);
        const seconds = clip.frames / fps;
        const tempo = source / clip.frames;

        // Anchor both endpoint images. Pad only to allow the fps filter to emit its final frame.
        filters.push(`[${i}:v]${fit}settb=AVTB,setpts=(PTS-STARTPTS)*${clip.frames - 1}/${source - 1},tpad=stop_mode=clone:stop_duration=1,fps=${fps},trim=end_frame=${clip.frames},setpts=N/(${fps}*TB)[v${i}]`);

        const speed = tempo < 0.5 ? `atempo=0.5,atempo=${tempo * 2}` : `atempo=${tempo}`;

        filters.push(`[${i}:a]asetpts=PTS-STARTPTS,${speed},aresample=48000,apad,atrim=duration=${seconds},asetpts=N/SR/TB[a${i}]`);
        streams.push(`[v${i}][a${i}]`);
    }

    filters.push(streams.join("") + `concat=n=${clips.length}:v=1:a=1[video][audio]`);
    args.push("-filter_complex", filters.join(";"), "-map", "[video]", "-map", "[audio]", "-threads", "1");

    return queueEncoding(files, args, "Could not assemble the generated clips. Resume to retry the saved outputs.");
}

export function replaceVideoAudio(video, source) {
    const inputs = [new File([video], "target"), new File([source], "source")];
    const args = [
        "-i",
        "/input/target",
        "-i",
        "/input/source",
        "-map",
        "0:V:0",
        "-map",
        "1:a:0",
        "-af",
        "asetpts=PTS-STARTPTS,apad",
        "-shortest",
    ];

    return queueEncoding(inputs, args, "Check that the source has audio and the video is MP4-compatible.", ["-c:v", "copy"]);
}
