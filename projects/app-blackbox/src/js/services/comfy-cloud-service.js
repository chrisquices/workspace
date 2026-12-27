import { getRun, saveRun, saveRunWithReferences, saveVideo } from "@repositories/comfyui-repository.js";
import { createWorkflow, minimumFrames, resolutions, fps } from "@services/minimax-workflow.js";

const origin = "https://cloud.comfy.org";

async function request(key, path, options = {}) {
    const url = new URL(path, origin);

    if (url.origin !== origin) {
        throw new Error("Comfy returned an unexpected API address.");
    }

    const response = await fetch(url, Object.assign({}, options, {
        redirect: options.media ? "follow" : "error",
        credentials: "omit",
        headers: Object.assign({}, options.headers, {
            Authorization: "Bearer " + key,
        }),
    }));

    if (!response.ok) {
        const body = await response
            .json()
            .catch(function () { return (null); });
        const message = body?.error?.message || body?.message || response.statusText;
        const error = new Error("Comfy Cloud (" + response.status + "): " + message);

        error.status = response.status;
        error.rejected = response.status < 500 && body?.error?.code !== "idempotency_key_reuse";
        throw error;
    }

    if (response.status === 204) return;

    return options.media ? response.blob() : response.json();
}

async function uploadFrame(key, file, signal) {
    const body = new FormData();
    const name = crypto.randomUUID() + "." + (file.name
        .split(".")
        .pop()
        ?.replace(/[^a-z0-9]/gi, "") || "png");

    body.append("content_type", file.type);
    body.append("file_path", name);
    body.append("file", file, name);

    const asset = await request(key, "/api/v2/assets", {
        method: "POST",
        body: body,
        signal: signal,
    });

    if (!asset.id) {
        throw new Error("Comfy Cloud returned no asset ID for " + file.name + ".");
    }

    return asset.id;
}

export function prepareRun(settings, key, signal, progress) {

    // An upload may reuse an asset that another tab is expiring. Publish its run before releasing the lock.
    return navigator.locks.request("blackbox-comfyui-assets", {
        mode: "shared",
        signal: signal,
    }, function () { return (uploadRun(settings, key, signal, progress)); });
}

async function uploadRun({ frames, quality, duration, prompt }, key, signal, progress) {
    if (!resolutions.some(function ([mp]) { return (mp === quality); }) || !Number.isInteger(duration) || duration < 1 || duration > 30
        || frames.length < 2 || frames[0].tick !== 0 || frames.at(-1).tick !== duration * fps) {
        throw new Error("Choose a resolution, duration and at least two frames.");
    }

    const clips = frames
        .slice(1)
        .map(function (frame, index) {
            const length = frame.tick - frames[index].tick;

            if (!Number.isInteger(length) || length < minimumFrames) {
                throw new Error("Move the keyframes farther apart.");
            }

            return {
                frames: length,
                seed: crypto.getRandomValues(new Uint32Array(1))[0],
                token: crypto.randomUUID(),
            };
        });
    const images = [];

    for (let offset = 0; offset < frames.length; offset += 3) {
        const batch = frames.slice(offset, offset + 3);

        progress("Uploading frames " + (offset + 1) + "–" + (offset + batch.length) + " of " + frames.length);

        const uploaded = await Promise.all(batch.map(function (frame) { return (uploadFrame(key, frame.file, signal)); }));

        images.push(...uploaded);
    }

    const run = {
        id: crypto.randomUUID(),
        created: Date.now(),
        duration: duration,
        quality: quality,
        prompt: prompt,
        clips: clips,
        images: images,
        status: "pending",
    };

    await saveRunWithReferences(run, frames);

    return run.id;
}

// Older history entries stored the full self link, which can name a Cloud gateway.
function savedJobPath(link) {
    const url = new URL(link, origin);

    if (url.origin === origin) return url.href;

    const match = url.pathname.match(/\/jobs\/([A-Za-z0-9_-]+)\/?$/);

    if (!match) {
        throw new Error("The saved Comfy Cloud link has no job ID.");
    }

    return "/api/v2/jobs/" + match[1];
}

export async function getJobOutputIds(key, link) {
    const job = await request(key, savedJobPath(link), {
        signal: AbortSignal.timeout(20000),
    });

    if (!["succeeded", "failed", "expired", "canceled"].includes(job.status)) {
        throw new Error("Waiting for the cloud job to finish before deleting its outputs.");
    }

    return job.outputs.map(function (output) { return (output.id); });
}

export async function deleteCloudAsset(key, id) {
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]+$/.test(id)) {
        throw new Error("Invalid Comfy Cloud asset ID.");
    }

    await request(key, "/api/v2/assets/" + id, {
        method: "DELETE",
        signal: AbortSignal.timeout(20000),
    });
}

async function getClip(run, index, key, signal, progress) {
    const clip = run.clips[index];

    if (!clip.job) {
        if (clip.submitting) {
            throw new Error("Submission was interrupted before a job ID was saved. Check your Comfy Cloud queue before starting another generation.");
        }

        clip.submitting = true;

        await saveRun(run);

        let job;

        try {
            job = await request(key, "/api/v2/jobs", {
                method: "POST",
                signal: signal,
                headers: {
                    'Content-Type': "application/json",
                    'Idempotency-Key': clip.token,
                },
                body: JSON.stringify({
                    workflow: createWorkflow(run, index),
                }),
            });
        } catch (error) {
            if (error.rejected) clip.submitting = false;

            await saveRun(run);

            throw error;
        }

        if (!job.id) {
            throw new Error("Comfy Cloud returned no job ID. Check the Cloud queue.");
        }

        clip.job = "/api/v2/jobs/" + encodeURIComponent(job.id);
        clip.submitting = false;

        await saveRun(run);
    }

    const path = savedJobPath(clip.job);

    while (!clip.output) {
        const job = await request(key, path, {
            signal: signal,
        });

        if (job.status === "succeeded") {
            const video = job.outputs.find(function (item) { return (item.type === "video" || item.content_type?.startsWith("video/")); });

            if (!video?.id) {
                throw new Error("The workflow finished without a video asset.");
            }

            clip.assetId = video.id;
            clip.output = "/api/v2/assets/" + encodeURIComponent(video.id) + "/content";

            await saveRun(run);
        } else if (["queued", "running", "canceling"].includes(job.status)) {
            progress("Clip " + (index + 1) + " of " + run.clips.length + " · " + job.status);

            await new Promise(function (resolve) { return (setTimeout(resolve, 3000)); });
        } else {
            run.status = "failed";
            throw new Error(job.error?.message || "Comfy Cloud job " + job.status + ".");
        }
    }
}

// Only one tab may advance a run. A refresh releases the lock and saved job IDs remain resumable.
export function processRun(id, key, signal, progress) {
    return navigator.locks.request(
        "blackbox-comfyui-" + id,
        {
            ifAvailable: true,
        },
        async function (lock) {
            if (!lock) {
                throw new Error("This generation is open in another tab.");
            }

            const run = await getRun(id);

            if (!run || run.status === "deleting" || run.expiresAt <= Date.now()) {
                throw new Error("This generation is being deleted.");
            }

            if (run.status === "complete") return;

            try {
                for (const [index, clip] of run.clips.entries()) {
                    if (clip.output && new URL(clip.output, origin).origin === origin) {
                        continue;
                    }

                    // Recover the stable asset ID from the existing job for old gateway or signed links.
                    if (clip.output) delete clip.output;

                    signal.throwIfAborted();
                    progress("Preparing clip " + (index + 1) + " of " + run.clips.length);
                    await getClip(run, index, key, signal, progress);
                }

                const files = [];

                for (const clip of run.clips) {
                    progress("Retrieving clip " + (files.length + 1) + " of " + run.clips.length);
                    files.push(await request(key, clip.output, {
                        media: true,
                        signal: signal,
                    }));
                }

                progress("Assembling the final MP4…");

                const { assembleWorkflowVideo } = await import("@services/mp4-conversion-service.js");
                const video = await assembleWorkflowVideo(files, run.clips);

                await saveVideo(run, video);
            } catch (error) {
                if (!signal.aborted) {
                    run.error = error.message;
                }

                await saveRun(run);

                throw error;
            }
        },
    );
}
