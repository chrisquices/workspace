<script setup lang="ts">
import SiteSettingsPopover from "@components/SiteSettingsPopover.vue";
import { useSiteSettings } from "@composables/useSiteSettings";
import { computed, onActivated, onDeactivated, onMounted, onUnmounted, reactive, ref } from "vue";
import { CircleAlert, Clapperboard, Download, KeyRound, Trash2, Video } from "@lucide/vue";
import { Button } from "lib-strata/ui/primitives/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "lib-strata/ui/primitives/dialog";
import { Form } from "lib-strata/ui/primitives/form";
import type { Frame, GenerationRequest, HistoryRun } from "@js/types/comfyui";
import { Field, FieldContent, FieldLabel } from "lib-strata/ui/primitives/field";
import { Grid } from "lib-strata/ui/primitives/grid";
import { Input } from "lib-strata/ui/primitives/input";
import { NativeSelect, NativeSelectOption } from "lib-strata/ui/primitives/native-select";
import { Slider } from "lib-strata/ui/primitives/slider";
import { Textarea } from "lib-strata/ui/primitives/textarea";
import { VideoPlayer } from "lib-strata/ui/blocks/video-player";
import HistoryVideo from "@components/comfyui/HistoryVideo.vue";
import FrameEditor from "@components/comfyui/FrameEditor.vue";
import DownloadErrorTooltip from "@components/media/DownloadErrorTooltip.vue";
import { useDownloadAction } from "@composables/useDownloadAction";
import { KEY_COMFY_API, KEY_COMFY_RUN_PREFIX } from "@/config/storage-keys";
import { getVideo, listRuns, migrateComfyHistory, requestRunDeletion } from "@repositories/comfyui-repository";
import { prepareRun, processRun } from "@services/comfy-cloud-service";
import { saveMediaFile } from "@services/media-download-service";
import { frameAtStep, maxClipFrames, minimumFrames, resolutions } from "@services/minimax-workflow";

// region --- Display settings -----------------------------------------------------------------------------------------
const displaySettings = reactive(useSiteSettings("comfyui"));

// endregion

// region --- Cloud credentials ----------------------------------------------------------------------------------------
const credentials = reactive({
    open: false,
    savedKey: "",
    apiKey: "",
    error: "",
    request: null as GenerationRequest | null,

    show(request: GenerationRequest | null = null) {
        credentials.request = request;
        credentials.apiKey = credentials.savedKey;
        credentials.error = "";
        credentials.open = true;
    },

    async save() {
        try {
            const value = credentials.apiKey.trim();

            if (credentials.request && !value) return;

            await chrome.storage.local.setAccessLevel({
                accessLevel: "TRUSTED_CONTEXTS",
            });

            if (value) {
                await chrome.storage.local.set({
                    [KEY_COMFY_API]: value,
                });
            } else {
                await chrome.storage.local.remove(KEY_COMFY_API);
            }

            localStorage.removeItem(KEY_COMFY_API);

            credentials.savedKey = value;
            credentials.open = false;

            if (credentials.request) {
                const { id } = credentials.request;

                credentials.request = null;
                void generation.start(id);
            }
        } catch {
            credentials.error = "Could not save the API key on this device.";
        }
    },
});

const saveLabel = computed(() => {
    if (!credentials.request) return "Save key";

    return credentials.request.id ? "Save and resume" : "Save and generate";
});
// endregion

// region --- Generation settings --------------------------------------------------------------------------------------
const settings = reactive({
    frames: [] as Frame[],
    duration: 6,
    quality: 0.6,
    prompt: "",
});

const clips = computed(() => Math.max(0, settings.frames.length - 1));
const clipLengths = computed(() => settings.frames
    .slice(1)
    .map(function (frame, index) { return (frameAtStep(frame.step) - frameAtStep(settings.frames[index].step)); }),
);
const ready = computed(() => clips.value > 0 && clipLengths.value.every(function (length) { return (length >= minimumFrames); }));
const stretched = computed(() => clipLengths.value.some(function (length) { return (length > maxClipFrames); }));
// endregion

// region --- Generation history ---------------------------------------------------------------------------------------
const feedback = reactive({
    error: "",
    status: "",
});

const player = ref<HTMLElement>();
const videoDownload = reactive(useDownloadAction<string>());

const playback = reactive({
    selected: "",
    url: "",
    version: 0,
    visible: true,

    async view(id: string, fromHistory = false) {
        const version = ++playback.version;

        try {
            const blob = await getVideo(id);

            if (version !== playback.version) return;

            if (!videos.value.some(function (run) { return (run.id === id); })) {
                return;
            }

            if (!blob) {
                throw new Error("The local video is unavailable.");
            }

            feedback.error = "";

            if (playback.url) {
                URL.revokeObjectURL(playback.url);
            }

            playback.url = URL.createObjectURL(blob);
            playback.selected = id;

            if (fromHistory) {
                player.value?.scrollIntoView({
                    block: "center",
                });
            }
        } catch (failure) {
            if (version === playback.version) {
                feedback.error = failure instanceof Error ? failure.message : "Could not open the video.";
            }
        }
    },

    save() {
        const id = playback.selected;

        if (!id) return;

        return videoDownload.run(
            id,
            async function () {
                const blob = await getVideo(id);

                if (!blob?.size) {
                    throw new Error("The saved video file is unavailable.");
                }

                const url = URL.createObjectURL(blob);

                try {
                    await saveMediaFile(url, `MiniMax-H3-${id}.mp4`);
                } finally {
                    URL.revokeObjectURL(url);
                }
            },
        );
    },
});

const videoSources = computed(() => [
    {
        src: playback.url,
        type: "video/mp4",
    },
]);

onActivated(function () { playback.visible = true; });
onDeactivated(function () { playback.visible = false; });

const history = reactive({
    runs: [] as HistoryRun[],
    version: 0,

    async refresh() {
        const version = ++history.version;
        const runs = await listRuns();

        if (version !== history.version) return;

        history.runs = runs.filter(function (run) { return (run.status === "deleting" || !run.expiresAt || run.expiresAt > Date.now()); });

        if (playback.selected && !videos.value.some(function (run) { return (run.id === playback.selected); })) {
            playback.version++;

            URL.revokeObjectURL(playback.url);

            playback.url = "";
            playback.selected = "";
        }
    },

    async remove(id: string) {
        try {
            await requestRunDeletion(id);

            feedback.error = "";
        } catch (failure) {
            feedback.error = failure instanceof Error ? failure.message : "Could not delete this generation.";
        }
    },

    changed(changes: Record<string, chrome.storage.StorageChange>, area: string) {
        if (area === "local" && KEY_COMFY_API in changes) {
            credentials.savedKey = changes[KEY_COMFY_API].newValue ?? "";
        }

        if (area === "local" && Object
            .keys(changes)
            .some(function (key) { return (key.startsWith(KEY_COMFY_RUN_PREFIX)); })) {
            void history
                .refresh()
                .catch(function (failure) { feedback.error = failure.message; });
        }
    },
});

const videos = computed(() => history.runs.filter(function (run) { return (run.status === "complete"); }));
const unfinished = computed(() => history.runs.filter(function (run) { return (run.status !== "complete"); }));

onMounted(async function () {
    chrome.storage.onChanged.addListener(history.changed);

    try {
        await chrome.storage.local.setAccessLevel({
            accessLevel: "TRUSTED_CONTEXTS",
        });

        const saved = await chrome.storage.local.get(KEY_COMFY_API);
        const legacyKey = localStorage.getItem(KEY_COMFY_API);

        credentials.savedKey = saved[KEY_COMFY_API] ?? legacyKey ?? "";

        if (legacyKey) {
            if (!saved[KEY_COMFY_API]) {
                await chrome.storage.local.set({
                    [KEY_COMFY_API]: legacyKey,
                });
            }

            localStorage.removeItem(KEY_COMFY_API);
        }

        await migrateComfyHistory();
        await history.refresh();

        if (videos.value.length) {
            await playback.view(videos.value[0].id);
        }
    } catch (failure) {
        feedback.error = failure instanceof Error ? failure.message : "Could not load video history.";
    }
});
onUnmounted(function () {
    history.version++;
    playback.version++;

    chrome.storage.onChanged.removeListener(history.changed);

    if (playback.url) URL.revokeObjectURL(playback.url);
});

// endregion

// region --- Cloud generation -----------------------------------------------------------------------------------------
const generation = reactive({
    busy: false,
    activeRun: "",
    controller: new AbortController(),

    describe(run: HistoryRun) {
        if (generation.activeRun === run.id) {
            return feedback.status;
        }

        if (run.error) return run.error;

        if (run.status === "deleting") {
            return "Removing cloud assets…";
        }

        if (run.clips.some(function (clip) { return clip.submitting; })) {
            return "Check Comfy Cloud for the submitted job.";
        }

        return "Resume to finish this video.";
    },

    async start(id?: string) {
        if (generation.busy) return;

        if (!credentials.savedKey) {
            return credentials.show({
                id: id,
            });
        }

        generation.busy = true;
        feedback.error = "";
        const key = credentials.savedKey;

        function progress(message: string) { feedback.status = message; }

        try {
            const runId = id ?? await prepareRun({
                frames: settings.frames.map(function (frame) {
                    return (({
                        file: frame.file,
                        tick: frameAtStep(frame.step),
                    }));
                }),
                prompt: settings.prompt,
                duration: settings.duration,
                quality: settings.quality,
            }, key, generation.controller.signal, progress);

            generation.activeRun = runId;

            await history.refresh();
            await processRun(runId, key, generation.controller.signal, progress);
            await history.refresh();

            if (!generation.controller.signal.aborted) {
                await playback.view(runId);
            }
        } catch (failure) {
            feedback.error = failure instanceof Error ? failure.message : "Generation could not be completed.";
        } finally {
            void history
                .refresh()
                .catch(function (failure) { feedback.error = failure.message; });
            generation.busy = false;
            generation.activeRun = "";
            feedback.status = "";
        }
    },
});

onUnmounted(function () { generation.controller.abort(); });
// endregion

</script>

<template>
    <main class="mx-auto grid max-w-7xl gap-8 px-5 py-8 text-foreground sm:px-10 sm:py-12">
        <header class="flex flex-wrap items-center justify-between gap-4">
            <div class="grid gap-1">
                <span class="text-sm text-foreground-muted">ComfyUI</span>
                <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">
                    MiniMax H3
                    <span class="font-normal text-foreground-muted">Image to video</span>
                </h1>
            </div>

            <div class="flex gap-2">
                <SiteSettingsPopover
                    ref="siteSettingsPopover"
                    key="site-settings-popover"
                    :rows="displaySettings" />

                <!-- API Key -->
                <Button type="button" variant="outline" size="default" @click.passive="credentials.show()">
                    <KeyRound />
                    <span>API Key</span>
                </Button>
            </div>
        </header>

        <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(17rem,2fr)]">
            <div class="grid min-w-0 gap-6 rounded-xl border border-border bg-surface p-4 sm:p-6">
                <FrameEditor
                    ref="frameEditor"
                    key="frame-editor"
                    :duration="settings.duration"
                    v-model="settings.frames" />

                <!-- Prompt -->
                <Field orientation="vertical" :data-invalid="false">
                    <FieldContent>
                        <FieldLabel for="comfy-prompt">Prompt</FieldLabel>

                        <!-- Prompt -->
                        <Textarea id="comfy-prompt" rows="3" v-model="settings.prompt" placeholder="Describe the motion, camera, and sound between keyframes." />
                    </FieldContent>
                </Field>

                <div class="grid items-start gap-5 sm:grid-cols-2">

                    <!-- Resolution -->
                    <Field orientation="vertical" :data-invalid="false">
                        <FieldContent>
                            <FieldLabel for="comfy-resolution">Resolution</FieldLabel>
                            <div>

                                <!-- Resolution -->
                                <NativeSelect id="comfy-resolution" v-model="settings.quality">
                                    <NativeSelectOption v-for="[mp, label] in resolutions" :key="mp" :value="mp">{{ label }}p · {{ mp }} MP</NativeSelectOption>
                                </NativeSelect>
                            </div>
                        </FieldContent>
                    </Field>

                    <!-- Duration -->
                    <Field orientation="vertical" :data-invalid="false">
                        <FieldContent>
                            <FieldLabel id="comfy-duration" for="comfy-duration-thumb">Duration · {{ settings.duration }}s</FieldLabel>

                            <!-- Duration -->
                            <Slider class="my-3" :model-value="[settings.duration]" :thumb-attrs="{'id': 'comfy-duration-thumb', 'aria-labelledby': 'comfy-duration', 'aria-valuetext': settings.duration + ' seconds'}" :min="1" :max="30" :step="1" @update:model-value="v => { if (v?.length) {
                                settings.duration = v[0]
                            } }" />
                        </FieldContent>
                    </Field>
                </div>

                <p v-if="stretched" class="text-sm text-foreground-muted">Intervals over 14.38s stretch the generated motion and audio to fit. Add an intermediate image for another generation.</p>
                <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <span class="text-sm text-foreground-muted">{{ clips }} cloud {{ clips === 1 ? 'job' : 'jobs' }} · {{ settings.duration }}s video</span>

                    <!-- Generate Video -->
                    <Button type="button" variant="primary" size="default" :loading="generation.busy" :disabled="!ready || generation.busy" @click.passive="generation.start()">
                        <Clapperboard />
                        <span>Generate Video</span>
                    </Button>
                </div>

                <p v-if="feedback.status" class="text-sm" role="status">{{ feedback.status }}</p>
                <p v-if="feedback.error" class="text-sm text-destructive" role="alert">{{ feedback.error }}</p>
            </div>

            <section ref="player" class="grid min-w-0 gap-3">
                <div class="flex items-center justify-between">
                    <h2 class="text-lg font-semibold">Video</h2>
                    <DownloadErrorTooltip
                        v-if="playback.url"
                        ref="downloadErrorTooltip"
                        key="download-error-tooltip"
                        :message="videoDownload.errors.get(playback.selected)">

                        <!-- Save MP4 -->
                        <Button type="button" variant="ghost" size="sm" :loading="videoDownload.pending.has(playback.selected)" @click.passive="playback.save">
                            <CircleAlert v-if="videoDownload.errors.has(playback.selected)" aria-hidden="true" />
                            <Download v-else aria-hidden="true" />
                            <span>Save MP4</span>
                        </Button>
                    </DownloadErrorTooltip>
                </div>

                <span class="sr-only" role="status">{{ videoDownload.errors.get(playback.selected) }}</span>

                <!-- Generated Video -->
                <VideoPlayer v-if="playback.visible && playback.url" :key="playback.selected" :sources="videoSources" :player-id="'comfy-' + playback.selected" title="MiniMax H3" />

                <div v-else class="grid aspect-video place-content-center justify-items-center gap-2 rounded-xl border border-border bg-surface text-sm text-foreground-muted">
                    <Video class="size-6" />
                    Your generated video appears here.
                </div>
            </section>
        </div>

        <section v-if="displaySettings.showHistory.setting.value" class="grid gap-4 border-t border-border pt-6" aria-labelledby="comfy-history">
            <header class="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="comfy-history" class="text-lg font-semibold">History</h2>
                <p class="text-xs text-foreground-muted">Videos and their Comfy Cloud assets are scheduled for deletion after 48 hours.</p>
            </header>

            <!-- Generation History -->
            <Grid v-if="videos.length" item-size="lg">
                <HistoryVideo
                    v-for="run in videos"
                    ref="historyVideo"
                    :key="'history-video-' + run.id"
                    :run="run"
                    :show-references="displaySettings.showReferences.setting.value"
                    :selected="playback.selected === run.id"
                    @play="id => playback.view(id, true)"
                    @delete="history.remove" />
            </Grid>

            <p v-else class="text-sm text-foreground-muted">Finished videos appear here.</p>
            <ul v-if="unfinished.length" class="divide-y divide-border">
                <li v-for="run in unfinished" :key="run.id" class="flex items-center justify-between gap-4 py-3">
                    <div class="min-w-0">
                        <p v-if="run.status === 'deleting'" class="text-sm font-medium">Cloud deletion pending · {{ new Date(run.created).toLocaleString() }}</p>
                        <p v-else class="truncate text-sm font-medium">{{ run.prompt || 'MiniMax H3' }} · {{ run.duration }}s · {{ run.quality }} MP</p>
                        <p class="text-xs text-foreground-muted">{{ generation.describe(run) }}</p>
                    </div>

                    <!-- Delete Generation -->
                    <Button v-if="run.status !== 'deleting' && generation.activeRun !== run.id" type="button" variant="ghost" size="icon-sm" title="Delete Locally and from Comfy Cloud" aria-label="Delete This Generation Locally and from Comfy Cloud" @click.passive="history.remove(run.id)">
                        <Trash2 />
                        <span class="sr-only">Delete Generation</span>
                    </Button>

                    <!-- Retry Deletion -->
                    <Button v-if="run.status === 'deleting' && run.error" type="button" variant="outline" size="sm" @click.passive="history.remove(run.id)">
                        <span>Retry Deletion</span>
                    </Button>

                    <!-- Resume -->
                    <Button v-if="run.status === 'pending' && generation.activeRun !== run.id && !run.clips.some(clip => clip.submitting)" type="button" variant="outline" size="sm" :disabled="generation.busy" @click.passive="generation.start(run.id)">
                        <span>Resume</span>
                    </Button>
                </li>
            </ul>
        </section>
    </main>

    <!-- ComfyUI API Key Dialog -->
    <Dialog
        v-model:open="credentials.open">
        <DialogContent class="sm:max-w-sm">
            <DialogHeader>
                <DialogTitle>ComfyUI API Key</DialogTitle>
                <DialogDescription>Use your Comfy Cloud key. Blackbox saves it on this device.</DialogDescription>
            </DialogHeader>

            <Form id="comfy" class="grid gap-4" @submit.prevent="credentials.save">

                <!-- API Key -->
                <Field orientation="vertical" :data-invalid="Boolean(credentials.error)">
                    <FieldContent>
                        <FieldLabel for="comfy-api-key">API Key</FieldLabel>

                        <!-- API Key -->
                        <Input
                            id="comfy-api-key"
                            type="password"
                            v-model="credentials.apiKey"
                            autocomplete="off"
                            spellcheck="false" />
                    </FieldContent>
                </Field>

                <p v-if="credentials.error" class="text-sm text-destructive" role="alert">{{ credentials.error }}</p>

                <!-- Save Key -->
                <Button type="submit" variant="primary" size="default" class="justify-self-end" :disabled="!!credentials.request && !credentials.apiKey.trim()" :aria-label="saveLabel">
                    <span class="sr-only">Save Key</span>
                    <span>{{ saveLabel }}</span>
                </Button>
            </Form>
        </DialogContent>
    </Dialog>
</template>

<style></style>
