<script setup lang="ts">
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, reactive, ref, watch } from "vue";
import { Maximize, RotateCcw, Volume2, X } from "@lucide/vue";
import { useEventListener } from "@vueuse/core";
import { useDropzone } from "lib-strata/headless/dropzone/vue-adapter";
import { VideoPlayer } from "lib-strata/ui/blocks/video-player";
import { Button } from "lib-strata/ui/primitives/button";
import { Dropzone } from "lib-strata/ui/primitives/dropzone";
import { Label } from "lib-strata/ui/primitives/label";
import { Slider } from "lib-strata/ui/primitives/slider";
import { Switch } from "lib-strata/ui/primitives/switch";
import type { Clip, Slot } from "@js/types/tri-player";

const root = ref<HTMLElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const clips = reactive({
    status: "",
    match: false,
    visible: [] as Slot[],
    queue: [] as Clip[],
    serial: 0,
    active: true,
    disposed: false,
    intake: Promise.resolve(),

    slot(clip: Clip): Slot {
        return {
            id: ++clips.serial,
            file: clip.file,
            name: clip.file.name.replace(/\.[^.]+$/, ""),
            seconds: clip.seconds,
            sources: [
                {
                    src: URL.createObjectURL(clip.file),
                },
            ],
        };
    },

    async triplicate() {
        if (clips.visible.length !== 1) return;

        const original = clips.visible[0];

        clips.visible.push(clips.slot(original), clips.slot(original));
        await nextTick();
        playback.restart();
    },

    async copyName(name: string) {
        try {
            await navigator.clipboard.writeText(name);

            clips.status = "Video name copied.";
        } catch {
            clips.status = "Could not copy the video name.";
        }
    },

    async remove(item: Slot) {
        const index = clips.visible.indexOf(item);

        if (index < 0) return;

        const next = clips.queue.shift();

        if (next) {
            clips.visible[index] = clips.slot(next);
        } else {
            clips.visible.splice(index, 1);
        }

        if (playback.audio === item.id) {
            playback.audio = (next ? clips.visible[index] : clips.visible[0])?.id ?? 0;
        }

        const resume = playback.playing;

        if (!clips.visible.length) playback.playing = false;

        await nextTick();
        URL.revokeObjectURL(item.sources[0].src);

        if (next && resume && clips.active) {
            playback.restart();
        } else {
            playback.updateTime();
        }
    },

    inspect(file: File) {
        return new Promise<number | null>(function (resolve) {
            const probe = document.createElement("video");
            const url = URL.createObjectURL(file);
            const timer = setTimeout(function () { return (finish(null)); }, 10000);

            function finish(seconds: number | null) {
                clearTimeout(timer);

                probe.onloadedmetadata = probe.onerror = null;

                probe.removeAttribute("src");
                URL.revokeObjectURL(url);
                resolve(seconds);
            }

            probe.preload = "metadata";
            probe.onerror = function () { finish(null); };
            probe.onloadedmetadata = function () {
                finish(probe.videoWidth > 0 && probe.videoWidth < probe.videoHeight && Number.isFinite(probe.duration)
                    ? Math.round(probe.duration)
                    : null);
            };
            probe.src = url;
        });
    },

    async add(files: File[]) {
        let skipped = 0;
        let added = false;

        for (const file of files) {
            if (clips.disposed) return;

            const seconds = await clips.inspect(file);

            if (clips.disposed) return;

            if (seconds === null || (clips.match && clips.visible.length && seconds !== clips.visible[0].seconds)) {
                skipped++;
                continue;
            }

            if (clips.visible.length === 3) {
                clips.queue.push({
                    file: file,
                    seconds: seconds,
                });
            } else {
                const item = clips.slot({
                    file: file,
                    seconds: seconds,
                });

                if (!clips.visible.length) {
                    playback.audio = item.id;
                }

                clips.visible.push(item);

                added = true;
            }
        }

        const requirement = clips.match ? " with matching durations" : "";

        clips.status = skipped ? `Skipped ${skipped}. Use playable portrait videos${requirement}.` : "";

        await nextTick();

        if (added && clips.active) playback.restart();
    },
});

const playback = reactive({
    playing: false,
    zoom: [100],
    time: 0,
    duration: 0,
    audio: 0,

    config: {
        shortcuts: {
            enabled: false,
        },
        touchGestures: {
            enabled: false,
        },
    },

    players() {
        return Array.from(root.value?.querySelectorAll<HTMLVideoElement>(".screen video") ?? []);
    },

    updateTime() {
        const videos = playback.players();
        const lengths = videos.map(function (video) { return (video.duration); });
        const shortest = Math.min(...lengths);

        playback.duration = videos.length && shortest > 0 && Math.max(...lengths) - shortest <= 0.05 ? shortest : 0;
        playback.time = playback.duration ? Math.min(videos[0].currentTime, playback.duration) : 0;
    },

    format(seconds: number) {
        return Math.floor(seconds / 60) + ":" + (Math.floor(seconds * 10) % 600 / 10)
            .toFixed(1)
            .padStart(4, "0");
    },

    listen(item: Slot) {
        playback.audio = item.id;

        playback
            .players()
            .forEach(function (video, index) { video.muted = clips.visible[index]?.id !== item.id; });
    },

    async play(video: HTMLVideoElement) {
        try {
            await video.play();
        } catch (error) {
            if (!playback.playing || !video.isConnected || (error as Error).name === "AbortError") {
                return;
            }

            if ((error as Error).name === "NotAllowedError" && !video.muted) {
                video.muted = true;
                playback.audio = 0;
                return void playback.play(video);
            }

            playback.setPlaying(false);

            clips.status = "Could not play this video. Try another file.";
        }
    },

    setPlaying(value: boolean) {
        playback.playing = value && clips.active && clips.visible.length > 0;

        for (const video of playback.players()) {
            if (playback.playing) {
                void playback.play(video);
            } else {
                video.pause();
            }
        }

        playback.updateTime();
    },

    async toggleFullscreen() {
        if (!stage.value) return;

        try {
            if (document.fullscreenElement === stage.value) {
                await document.exitFullscreen();

                return;
            }

            await stage.value.requestFullscreen();

            if (!playback.playing) {
                playback.setPlaying(true);
            }
        } catch {
            clips.status = "Could not switch full screen mode. Check your browser permissions.";
        }
    },

    restart() {
        for (const video of playback.players()) video.currentTime = 0;

        playback.setPlaying(true);
    },

    seek(values?: number[]) {
        if (!playback.duration || !values?.length) return;

        if (values[0] >= playback.duration) {
            playback.setPlaying(false);
        }

        for (const video of playback.players()) video.currentTime = values[0];

        playback.updateTime();
    },
});

const label = computed(() => playback.duration ? playback.format(playback.time) + " / " + playback.format(playback.duration) : "Lengths differ");
const zone = reactive(useDropzone({
    element: root,
    config: {
        files: {
            multiple: {
                enabled: true,
            },
        },
        picker: {
            openOnClick: {
                enabled: false,
            },
        },
        events: {
            onError(error) { clips.status = error.message; },
        },
    },
}));

useEventListener(stage, ["loadedmetadata", "durationchange", "timeupdate"], playback.updateTime, {
    capture: true,
});
useEventListener(
    stage,
    "ended",
    function (event) {
        if (playback.playing && event.target instanceof HTMLVideoElement && event.target.ended) {
            playback.restart();
        }
    },
    {
        capture: true,
    },
);
useEventListener(
    document,
    "keydown",
    function (event) {
        if (!clips.active || !stage.value || event.defaultPrevented || event.repeat || event.isComposing) {
            return;
        }

        if (event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches("input, textarea, select"))) {
            return;
        }

        if (event.key === " " && playback.duration) {
            event.preventDefault();
            playback.setPlaying(!playback.playing);

            return;
        }

        if (event.key.toLowerCase() !== "f") return;

        event.preventDefault();

        void playback.toggleFullscreen();
    },
);
useEventListener(
    document,
    "paste",
    function (event) {
        if (!clips.active || event.defaultPrevented || !event.clipboardData || !zone.engine) {
            return;
        }

        if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches("input, textarea"))) {
            return;
        }

        const videos = Array
            .from(event.clipboardData.files)
            .filter(function (file) { return (file.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv|avi|mpeg|mpg|ogv|3gp|ts|m2ts|wmv|flv)$/i.test(file.name)); },
            );

        if (!videos.length) return;

        event.preventDefault();
        zone.engine.addFiles(videos);
    },
);

watch(
    function () { return (zone.state?.files); },
    function (entries) {
        if (!entries?.length) return;

        const files = entries.map(function (entry) { return (entry.file); });

        zone.engine?.clearFiles();

        clips.intake = clips.intake
            .then(function () { return (clips.add(files)); })
            .catch(function () { clips.status = "Could not load the selected videos."; });
    },
);

onActivated(function () { clips.active = true; });
onDeactivated(function () {
    clips.active = false;

    playback.setPlaying(false);
});
onBeforeUnmount(function () {
    clips.disposed = true;

    for (const item of clips.visible) URL.revokeObjectURL(item.sources[0].src);
});
</script>

<template>
    <main ref="root" class="relative flex min-h-[calc(100svh-4rem)] flex-col gap-4 p-4 text-foreground">
        <div class="flex flex-wrap items-center gap-4">
            <h1 class="text-xl font-semibold">TriPlayer</h1>
            <span class="text-sm text-foreground-muted">{{ clips.queue.length }} queued</span>
            <span class="mr-auto text-sm" role="status">{{ clips.status }}</span>
            <Label for="match-duration" class="text-sm">Match duration</Label>

            <!-- Match Duration -->
            <Switch id="match-duration" v-model="clips.match" />

            <!-- Loop Single Video -->
            <Button type="button" variant="secondary" size="sm" :disabled="clips.visible.length !== 1" @click.passive="clips.triplicate">
                <span>Loop Single Video</span>
            </Button>

            <!-- Add Videos -->
            <Button type="button" variant="secondary" size="sm" @click.passive="zone.openFilePicker">
                <span>Add Videos</span>
            </Button>
        </div>

        <div v-if="!clips.visible.length" class="grid flex-1 place-items-center rounded-xl border border-dashed border-border bg-surface">
            <div class="space-y-2 p-6 text-center">
                <h2 class="text-xl font-semibold">Drop or paste portrait videos here</h2>
                <p class="text-sm text-foreground-muted">Compare up to three at once. Remove a video to bring in the next one.</p>
            </div>
        </div>

        <template v-else>
            <div ref="stage" class="stage grid h-[calc(100svh-13rem)] min-h-64 gap-2" :style="{ gridTemplateColumns: 'repeat(' + clips.visible.length + ', minmax(0,1fr))' }">
                <section v-for="item in clips.visible" :key="item.id" class="relative min-w-0 overflow-hidden rounded-xl bg-black"
                         :class="{ 'ring-2 ring-primary': playback.audio === item.id }">
                    <div class="absolute inset-0" :style="{ transform: 'scale(' + playback.zoom[0] / 100 + ')' }" inert aria-hidden="true">

                        <!-- Comparison Video -->
                        <VideoPlayer :sources="item.sources" :player-id="'tri-' + item.id" :muted="playback.audio !== item.id" class="screen absolute inset-0 h-full aspect-auto"
                                     :config="playback.config" />
                    </div>

                    <!-- Listen to Video -->
                    <Button type="button" variant="ghost" size="icon" class="stage-control absolute inset-0 size-full !bg-transparent" :aria-label="'Listen to ' + item.name" :aria-pressed="playback.audio === item.id" @click.passive="playback.listen(item)">
                        <span class="sr-only">Listen to Video</span>
                    </Button>

                    <div class="stage-control absolute inset-x-2 bottom-2 flex items-center gap-1 rounded-lg bg-background/90 p-1">
                        <Volume2 v-if="playback.audio === item.id" class="ml-2 size-4 shrink-0" />

                        <!-- Copy Video Name -->
                        <Button type="button" variant="ghost" size="sm" class="min-w-0 flex-1" title="Copy Video Name" @click.passive="clips.copyName(item.name)">
                            <span class="sr-only">Copy Video Name</span>
                            <span class="truncate">{{ item.name }}</span>
                        </Button>

                        <!-- Remove File -->
                        <Button type="button" variant="ghost" size="icon-sm" :aria-label="'Remove ' + item.name" @click.passive="clips.remove(item)">
                            <X class="size-4" />
                            <span class="sr-only">Remove File</span>
                        </Button>
                    </div>
                </section>
            </div>

            <div class="flex flex-wrap items-center gap-4 rounded-xl bg-surface p-3 text-sm tabular-nums">

                <!-- Replay -->
                <Button type="button" variant="secondary" size="sm" @click.passive="playback.restart">
                    <RotateCcw class="size-4" />
                    <span>Replay</span>
                </Button>

                <!-- Toggle Playback -->
                <Button type="button" variant="primary" size="sm" @click.passive="playback.setPlaying(!playback.playing)">
                    <span class="sr-only">Toggle Playback</span>
                    <span>{{ playback.playing ? "Pause" : "Play" }}</span>
                </Button>

                <!-- Seek All Videos -->
                <Slider size="sm" class="min-w-24 flex-1" :model-value="[playback.time]" :thumb-attrs="{ 'aria-label': 'Seek all videos' }" :max="playback.duration || 1" :step="0.001"
                        :disabled="!playback.duration" @update:model-value="playback.seek" />

                <span>{{ label }}</span>
                <span>Zoom</span>

                <!-- Zoom All Videos -->
                <Slider size="sm" class="max-w-36" v-model="playback.zoom" :thumb-attrs="{ 'aria-label': 'Zoom all videos' }" :min="100" :max="150" :step="5" />

                <span>{{ playback.zoom[0] }}%</span>

                <!-- Full Screen -->
                <Button type="button" variant="secondary" size="sm" title="Toggle Full Screen (F)" aria-keyshortcuts="F" @click.passive="playback.toggleFullscreen">
                    <Maximize class="size-4" />
                    <span>Full Screen</span>
                </Button>
            </div>
        </template>

        <Dropzone v-if="zone.state?.draggingOver" type="fullscreen" class="pointer-events-none" label="Add portrait videos" />
    </main>
</template>

<style scoped>
.stage:fullscreen {
    height: 100dvh;
    grid-template-rows: minmax(0, 1fr);
    gap: 0;
    min-height: 0;
    background: black;
    cursor: none;
}

.stage:fullscreen > section {
    border-radius: 0;
    box-shadow: none;
}

.stage:fullscreen .stage-control {
    display: none;
}

.stage:fullscreen :deep(.screen) {
    height: 100%;
    aspect-ratio: auto;
}

.stage:fullscreen :deep(video) {
    position: absolute;
    top: 0;
    left: 50%;
    height: 100%;
    width: auto;
    max-width: none;
    translate: -50% 0;
}

.stage :deep(.screen video) {
    object-fit: cover;
}

.stage :deep(.screen > :not(video)) {
    display: none;
}
</style>
