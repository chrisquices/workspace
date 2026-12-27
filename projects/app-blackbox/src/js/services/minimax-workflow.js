
// The p labels use the 16:9 reference table. ComfyUI receives the megapixel value.
export const resolutions = [
    [0.2, 352],
    [0.3, 416],
    [0.4, 480],
    [0.5, 544],
    [0.6, 608],
    [0.7, 640],
    [0.8, 672],
    [0.9, 736],
    [0.98, 768],
];

export const fps = 24;

export const minimumFrames = 5;

export const maxClipFrames = 345; // Largest 17k + 5 window under 15 seconds.

export const timelineStepsPerSecond = 10;

export function frameAtStep(step) {
    return Math.round(step * fps / timelineStepsPerSecond);
}

// Find the nearest tenth that leaves enough whole video frames for a clip.
export function adjacentStep(step, direction) {
    const frame = frameAtStep(step);
    let adjacent = step;

    do {
        adjacent += direction;
    } while (Math.abs(frameAtStep(adjacent) - frame) < minimumFrames);
    return adjacent;
}

export function modelLength(frames) {
    return Math.min(maxClipFrames, Math.ceil((frames - minimumFrames) / 17) * 17 + minimumFrames);
}

export function createWorkflow(run, index) {
    const clip = run.clips[index];

    function node(class_type, inputs) {
        return (({
            class_type: class_type,
            inputs: inputs,
        }));
    }

    function image(id) {
        return (node("LoadImage", {
            image: {
                __type: "core/ASSET",
                info: {
                    id: id,
                },
            },
        }));
    }

    // The supplied subgraph runs the turbo LoRA branch with eight steps.
    return {
        6: node("UNETLoader", {
            unet_name: "minimax_h3_fl2va_pruned_int8_convrot.safetensors",
            weight_dtype: "default",
        }),
        11: node("VAELoader", {
            vae_name: "minimax_h3_video_vae_int8_convrot.safetensors",
        }),
        13: node("CLIPLoader", {
            clip_name: "qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors",
            type: "minimax",
            device: "default",
        }),
        24: node("VAELoader", {
            vae_name: "minimax_h3_audio_vae_fp32.safetensors",
        }),
        114: image(run.images[index]),
        127: image(run.images[index + 1]),
        119: node("ImageScaleToTotalPixels", {
            image: ["114", 0],
            upscale_method: "nearest-exact",
            megapixels: run.quality,
            resolution_steps: 32,
        }),
        120: node("GetImageSize", {
            image: ["119", 0],
        }),
        104: node("MiniMaxH3ImageToVideo", {
            clip: ["13", 0],
            vae: ["11", 0],
            prompt: run.prompt,
            width: ["120", 0],
            height: ["120", 1],
            length: modelLength(clip.frames),
            first_frame: ["114", 0],
            last_frame: ["127", 0],
        }),
        121: node("LoraLoaderModelOnly", {
            model: ["6", 0],
            lora_name: "minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors",
            strength_model: 1,
        }),
        9: node("BasicScheduler", {
            model: ["121", 0],
            scheduler: "simple",
            steps: 8,
            denoise: 1,
        }),
        15: node("RandomNoise", {
            noise_seed: clip.seed,
        }),
        16: node("BasicGuider", {
            model: ["121", 0],
            conditioning: ["104", 0],
        }),
        17: node("KSamplerSelect", {
            sampler_name: "res_multistep",
        }),
        14: node("SamplerCustomAdvanced", {
            noise: ["15", 0],
            guider: ["16", 0],
            sampler: ["17", 0],
            sigmas: ["9", 0],
            latent_image: ["104", 1],
        }),
        10: node("VAEDecode", {
            samples: ["14", 0],
            vae: ["11", 0],
        }),
        23: node("VAEDecodeAudio", {
            samples: ["14", 0],
            vae: ["24", 0],
        }),
        91: node("CreateVideo", {
            images: ["10", 0],
            audio: ["23", 0],
            fps: fps,
            bit_depth: 8,
            color_space: "sRGB",
            chroma_subsampling: "auto",
            codec: "none",
        }),
        92: node("SaveVideo", {
            'video': ["91", 0],
            'filename_prefix': "video/MiniMax_H3",
            'format': "auto",
            'format.codec': "auto",
            'codec': "auto",
        }),
    };
}
