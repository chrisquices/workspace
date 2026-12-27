import { KEY_COMFY_API, KEY_COMFY_RUN_PREFIX } from "@/config/storage-keys.js";
import { forgetRun, getRun, legacyVideoCache, listRuns, removeLocalMedia, saveRun, videoLifetime } from "@repositories/comfyui-repository.js";
import { deleteCloudAsset, getJobOutputIds } from "@services/comfy-cloud-service.js";

const expiryAlarm = "blackbox:comfyui:expire";
const legacyAlarm = "blackbox:comfyui:expire-legacy";
const retryDelay = 15 * 60 * 1000;

function deletionTargets(run) {
    if (run.status === "deleting") return run;

    const assets = new Set(run.images ?? []);
    const jobs = new Set();

    for (const clip of run.clips ?? []) {
        const id = clip.assetId || clip.output?.match(/\/assets\/([A-Za-z0-9_-]+)\/content(?:[?#]|$)/)?.[1];

        if (id) {
            assets.add(id);
        } else if (clip.job) {
            jobs.add(clip.job);
        }
    }

    return {
        id: run.id,
        created: run.created,
        status: "deleting",
        assets: [...assets],
        jobs: [...jobs],
    };
}

async function deleteRun(id) {
    await navigator.locks.request(
        "blackbox-comfyui-" + id,
        {
            ifAvailable: true,
        },
        async function (lock) {
            if (!lock) return;

            const run = await getRun(id);

            if (!run || run.expiresAt > Date.now()) return;

            const remaining = deletionTargets(run);

            // Keep IDs until the server acknowledges deletion, even after local files are gone.
            if (run.status !== "deleting") {
                await removeLocalMedia(run);
                await saveRun(Object.assign({}, remaining, {
                    expiresAt: Date.now() + retryDelay,
                }));
            }

            const key = (await chrome.storage.local.get(KEY_COMFY_API))[KEY_COMFY_API];
            let error = "";

            if (key) {
                const assets = new Set(remaining.assets);
                const jobs = [];

                for (const job of remaining.jobs) {
                    try {
                        for (const asset of await getJobOutputIds(key, job)) assets.add(asset);
                    } catch (failure) {
                        if (failure.status === 404) {
                            continue;
                        }

                        error = failure.message;

                        jobs.push(job);
                    }
                }

                remaining.jobs = jobs;

                // A different local generation can still own a deduplicated upload.
                const shared = new Set((await listRuns())
                    .filter(function (other) { return (other.id !== id && other.status !== "deleting"); })
                    .flatMap(function (other) { return (deletionTargets(other).assets); }));

                remaining.assets = [];

                for (const asset of assets) {
                    if (shared.has(asset)) continue;

                    try {
                        await deleteCloudAsset(key, asset);
                    } catch (failure) {
                        if (failure.status === 404) {
                            continue;
                        }

                        error = failure.message;

                        remaining.assets.push(asset);
                    }
                }
            } else {
                error = "Save your Comfy Cloud API key to finish deletion.";
            }

            if (!remaining.assets.length && !remaining.jobs.length) {
                await forgetRun(id);
            } else {
                await saveRun(Object.assign({}, remaining, {
                    error: error,
                    expiresAt: Date.now() + retryDelay,
                }));
            }
        },
    );
}

async function scheduleExpiry() {
    const runs = (await listRuns()).filter(function (run) { return (Number.isFinite(run.expiresAt)); });
    const now = Date.now();
    const expired = runs.filter(function (run) { return (run.expiresAt <= now); });

    // Arm the next wakeup before any network I/O in the suspendable service worker.
    const next = runs.reduce(function (time, run) { return (Math.min(time, run.expiresAt > now ? run.expiresAt : now + retryDelay)); }, Infinity);

    if (Number.isFinite(next)) {
        await chrome.alarms.create(expiryAlarm, {
            when: next,
        });
    } else {
        await chrome.alarms.clear(expiryAlarm);
    }

    for (const run of expired) {
        await navigator.locks.request("blackbox-comfyui-assets", function () { return (deleteRun(run.id)); });
    }
}

export function registerComfyVideoExpiry() {
    let pending = chrome.storage.local.setAccessLevel({
        accessLevel: "TRUSTED_CONTEXTS",
    });

    function refresh() {
        pending = pending
            .then(scheduleExpiry)
            .catch(function (error) { return (console.error("ComfyUI video cleanup failed", error)); });
    }

    chrome.alarms.onAlarm.addListener(function (alarm) {
        if (alarm.name === expiryAlarm) refresh();

        if (alarm.name === legacyAlarm) {
            void caches.delete(legacyVideoCache);
        }
    });
    chrome.storage.onChanged.addListener(function (changes, area) {
        if (area === "local" && Object
            .entries(changes)
            .some(function ([key, change]) { return (key.startsWith(KEY_COMFY_RUN_PREFIX) && change.newValue?.expiresAt !== change.oldValue?.expiresAt); })) {
            refresh();
        }
    });
    chrome.runtime.onInstalled.addListener(function () {
        refresh();

        void chrome.alarms.create(legacyAlarm, {
            when: Date.now() + videoLifetime,
        });
    });
    chrome.runtime.onStartup.addListener(refresh);
    refresh();
}
