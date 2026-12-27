import { KEY_COMFY_REFERENCE_PREFIX, KEY_COMFY_RUN_PREFIX, KEY_COMFY_VIDEO_PREFIX } from "@/config/storage-keys.js";

export const videoLifetime = 48 * 60 * 60 * 1000;

export const legacyVideoCache = "blackbox-comfyui-videos";

export async function listRuns() {
    const storage = chrome.storage.local;
    const keys = storage.getKeys ? await storage.getKeys() : Object.keys(await storage.get(null));
    const runKeys = keys.filter(function (key) { return (key.startsWith(KEY_COMFY_RUN_PREFIX)); });
    const values = await storage.get(runKeys);

    return Object
        .values(values)
        .sort(function (left, right) { return (right.created - left.created); });
}

export async function getRun(id) {
    const key = KEY_COMFY_RUN_PREFIX + id;

    return (await chrome.storage.local.get(key))[key];
}

export function saveRun(run) {
    return chrome.storage.local.set({
        [KEY_COMFY_RUN_PREFIX + run.id]: run,
    });
}

function dataUrl(blob) {
    return new Promise(function (resolve, reject) {
        const reader = new FileReader();

        reader.onload = function () { return (resolve(reader.result)); };
        reader.onerror = function () { return (reject(reader.error)); };

        reader.readAsDataURL(blob);
    });
}

function referenceKey(id, index) {
    return KEY_COMFY_REFERENCE_PREFIX + id + ":" + index;
}

async function referenceThumbnail(file) {
    const bitmap = await createImageBitmap(file);

    try {
        const scale = Math.min(1, 112 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");

        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));

        canvas
            .getContext("2d")
            .drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        return canvas.toDataURL("image/webp", 0.85);
    } finally {
        bitmap.close();
    }
}

export async function saveRunWithReferences(run, frames) {
    const records = {};
    const references = [];

    for (const [index, { file, tick }] of frames.entries()) {
        const [original, thumbnail] = await Promise.all([dataUrl(file), referenceThumbnail(file)]);

        records[referenceKey(run.id, index)] = original;

        references.push({
            name: file.name,
            tick: tick,
            thumbnail: thumbnail,
        });
    }

    records[KEY_COMFY_RUN_PREFIX + run.id] = Object.assign({}, run, {
        references: references,
        expiresAt: run.created + videoLifetime,
    });

    await chrome.storage.local.set(records);
}

export async function getReferenceOriginal(id, index) {
    const key = referenceKey(id, index);

    return (await chrome.storage.local.get(key))[key];
}

async function makePoster(blob) {
    const video = document.createElement("video");
    const url = URL.createObjectURL(blob);

    try {
        await new Promise(function (resolve, reject) {
            video.onloadeddata = resolve;
            video.onerror = function () { return (reject(new Error("Could not read the video frame."))); };
            video.muted = true;
            video.preload = "auto";
            video.src = url;
        });
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));

        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));

        canvas
            .getContext("2d")
            .drawImage(video, 0, 0, canvas.width, canvas.height);

        return canvas.toDataURL("image/jpeg", 0.8);
    } finally {
        video.removeAttribute("src");
        video.load();
        URL.revokeObjectURL(url);
    }
}

export async function saveVideo(run, blob, expiresAt = Date.now() + videoLifetime) {
    const [bytes, thumbnail] = await Promise.all([dataUrl(blob), makePoster(blob).catch(function () { return (null); })]);

    // Chrome local storage is JSON-based. Commit the actual MP4 bytes and its gallery entry together.
    await chrome.storage.local.set({
        [KEY_COMFY_VIDEO_PREFIX + run.id]: bytes,
        [KEY_COMFY_RUN_PREFIX + run.id]: Object.assign({}, run, {
            status: "complete",
            error: "",
            thumbnail: thumbnail,
            expiresAt: expiresAt,
        }),
    });
}

export async function getVideo(id) {
    const key = KEY_COMFY_VIDEO_PREFIX + id;
    const bytes = (await chrome.storage.local.get(key))[key];

    return bytes ? (await fetch(bytes)).blob() : null;
}

export function removeLocalMedia(run) {
    const keys = [KEY_COMFY_VIDEO_PREFIX + run.id];

    for (let index = 0; index < (run.references?.length ?? 0); index++) keys.push(referenceKey(run.id, index));

    return chrome.storage.local.remove(keys);
}

export function forgetRun(id) {
    return chrome.storage.local.remove(KEY_COMFY_RUN_PREFIX + id);
}

export function requestRunDeletion(id) {
    return navigator.locks.request(
        "blackbox-comfyui-" + id,
        {
            ifAvailable: true,
        },
        async function (lock) {
            if (!lock) {
                throw new Error("This generation is still running.");
            }

            const run = await getRun(id);

            if (run) {
                await saveRun(Object.assign({}, run, {
                    expiresAt: Date.now(),
                }));
            }
        },
    );
}

// Previous builds kept runs in Web Storage and video bytes in Cache Storage.
export async function migrateComfyHistory() {
    const keys = Object
        .keys(localStorage)
        .filter(function (key) { return (key.startsWith(KEY_COMFY_RUN_PREFIX)); });

    if (!keys.length) return;

    const cache = await caches.open(legacyVideoCache);

    for (const key of keys) {
        const id = key.slice(KEY_COMFY_RUN_PREFIX.length);

        await navigator.locks.request(
            "blackbox-comfyui-" + id,
            async function () {
                const run = JSON.parse(localStorage.getItem(key));

                if (!run) return;

                const url = "https://cloud.comfy.org/blackbox-local/" + encodeURIComponent(id);

                if (!await getRun(id)) {
                    if (run.status !== "complete") {
                        await saveRun(run);
                    } else if (run.created + videoLifetime > Date.now()) {
                        const response = await cache.match(url);

                        if (response) {
                            await saveVideo(run, await response.blob(), run.created + videoLifetime);
                        } else {
                            await saveRun(Object.assign({}, run, {
                                expiresAt: Date.now(),
                            }));
                        }
                    } else {
                        await saveRun(Object.assign({}, run, {
                            expiresAt: run.created + videoLifetime,
                        }));
                    }
                }

                await cache.delete(url);
                localStorage.removeItem(key);
            },
        );
    }
}
