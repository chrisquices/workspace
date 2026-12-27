<script setup lang="ts">
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, reactive, ref, shallowReactive, watch } from "vue";
import { Maximize, RotateCcw, Volume2, X } from "@lucide/vue";
import { useEventListener } from "@vueuse/core";
import { useDropzone } from "lib-strata/headless/dropzone/vue-adapter";
import { VideoPlayer } from "lib-strata/ui/blocks/video-player";
import { Button } from "lib-strata/ui/primitives/button";
import { Dropzone } from "lib-strata/ui/primitives/dropzone";
import { Slider } from "lib-strata/ui/primitives/slider";
import { Switch } from "lib-strata/ui/primitives/switch";

const root = ref<HTMLElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const status = ref("");
const match = ref(false);
const playing = ref(false);
const zoom = ref([100]);
const time = ref(0);
const duration = ref(0);
const audio = ref(0);
const config = { shortcuts: { enabled: false }, touchGestures: { enabled: false } };
const zone = reactive(useDropzone({
    element: root,
    config: {
        files: { multiple: { enabled: true } },
        picker: { openOnClick: { enabled: false } },
        events: { onError(error) { status.value = error.message; } },
    },
}));

type Clip = { file: File; seconds: number };
type Slot = Clip & { id: number; name: string; sources: { src: string }[] };
const visible = shallowReactive<Slot[]>([]);
const queue = shallowReactive<Clip[]>([]);
let serial = 0;
let active = true;
let disposed = false;

function slot(clip: Clip): Slot {
    return {
        id: ++serial,
        file: clip.file,
        name: clip.file.name.replace(/\.[^.]+$/, ""),
        seconds: clip.seconds,
        sources: [{ src: URL.createObjectURL(clip.file) }],
    };
}

async function triplicate() {
    if (visible.length !== 1) return;

    const original = visible[0];
    visible.push(slot(original), slot(original));
    await nextTick();
    restart();
}

function players() {
    return Array.from(root.value?.querySelectorAll<HTMLVideoElement>(".screen video") ?? []);
}

function updateTime() {
    const videos = players();
    const lengths = videos.map(video => video.duration);
    const shortest = Math.min(...lengths);
    duration.value = videos.length && shortest > 0 && Math.max(...lengths) - shortest <= 0.05 ? shortest : 0;
    time.value = duration.value ? Math.min(videos[0].currentTime, duration.value) : 0;
}

function format(seconds: number) {
    return Math.floor(seconds / 60) + ":" + (Math.floor(seconds * 10) % 600 / 10).toFixed(1).padStart(4, "0");
}

const label = computed(() => duration.value ? format(time.value) + " / " + format(duration.value) : "Lengths differ");

function listen(item: Slot) {
    audio.value = item.id;
    players().forEach((video, index) => { video.muted = visible[index]?.id !== item.id; });
}

async function play(video: HTMLVideoElement) {
    try {
        await video.play();
    } catch (error) {
        if (!playing.value || !video.isConnected || (error as Error).name === "AbortError") return;
        if ((error as Error).name === "NotAllowedError" && !video.muted) {
            video.muted = true;
            audio.value = 0;
            return void play(video);
        }
        setPlaying(false);
        status.value = "Could not play this video. Try another file.";
    }
}

function setPlaying(value: boolean) {
    playing.value = value && active && visible.length > 0;
    for (const video of players()) {
        if (playing.value) void play(video);
        else video.pause();
    }
    updateTime();
}

async function toggleFullscreen() {
    if (!stage.value) return;

    try {
        if (document.fullscreenElement === stage.value) {
            await document.exitFullscreen();
            return;
        }
        await stage.value.requestFullscreen();
        if (!playing.value) setPlaying(true);
    } catch {
        status.value = "Could not switch full screen mode. Check your browser permissions.";
    }
}

function restart() {
    for (const video of players()) video.currentTime = 0;
    setPlaying(true);
}

function seek(values?: number[]) {
    if (!duration.value || !values?.length) return;
    if (values[0] >= duration.value) setPlaying(false);
    for (const video of players()) video.currentTime = values[0];
    updateTime();
}

async function copyName(name: string) {
    try {
        await navigator.clipboard.writeText(name);
        status.value = "Video name copied.";
    } catch {
        status.value = "Could not copy the video name.";
    }
}

async function remove(item: Slot) {
    const index = visible.indexOf(item);
    if (index < 0) return;
    const next = queue.shift();
    if (next) visible[index] = slot(next);
    else visible.splice(index, 1);
    if (audio.value === item.id) audio.value = (next ? visible[index] : visible[0])?.id ?? 0;
    const resume = playing.value;
    if (!visible.length) playing.value = false;
    await nextTick();
    URL.revokeObjectURL(item.sources[0].src);
    if (next && resume && active) restart();
    else updateTime();
}

function inspect(file: File) {
    return new Promise<number | null>(resolve => {
        const probe = document.createElement("video");
        const url = URL.createObjectURL(file);
        const timer = setTimeout(() => finish(null), 10000);

        function finish(seconds: number | null) {
            clearTimeout(timer);
            probe.onloadedmetadata = probe.onerror = null;
            probe.removeAttribute("src");
            URL.revokeObjectURL(url);
            resolve(seconds);
        }

        probe.preload = "metadata";
        probe.onerror = () => finish(null);
        probe.onloadedmetadata = () => finish(probe.videoWidth > 0 && probe.videoWidth < probe.videoHeight && Number.isFinite(probe.duration)
            ? Math.round(probe.duration) : null);
        probe.src = url;
    });
}

async function add(files: File[]) {
    let skipped = 0;
    let added = false;
    for (const file of files) {
        if (disposed) return;
        const seconds = await inspect(file);
        if (disposed) return;
        if (seconds === null || (match.value && visible.length && seconds !== visible[0].seconds)) {
            skipped++;
            continue;
        }
        if (visible.length === 3) queue.push({ file, seconds });
        else {
            const item = slot({ file, seconds });
            if (!visible.length) audio.value = item.id;
            visible.push(item);
            added = true;
        }
    }
    status.value = skipped ? `Skipped ${skipped}. Use playable portrait videos${match.value ? " with matching durations" : ""}.` : "";
    await nextTick();
    if (added && active) restart();
}

useEventListener(document, "keydown", event => {
    if (!active || !stage.value || event.defaultPrevented || event.repeat || event.isComposing) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches("input, textarea, select"))) return;

    if (event.key === " " && duration.value) {
        event.preventDefault();
        setPlaying(!playing.value);
        return;
    }

    if (event.key.toLowerCase() !== "f") return;
    event.preventDefault();
    void toggleFullscreen();
});

useEventListener(document, "paste", event => {
    if (!active || event.defaultPrevented || !event.clipboardData || !zone.engine) return;
    if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches("input, textarea"))) return;

    const videos = Array.from(event.clipboardData.files).filter(file =>
        file.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv|avi|mpeg|mpg|ogv|3gp|ts|m2ts|wmv|flv)$/i.test(file.name)
    );
    if (!videos.length) return;

    event.preventDefault();
    zone.engine.addFiles(videos);
});

let intake = Promise.resolve();
watch(() => zone.state?.files, entries => {
    if (!entries?.length) return;
    const files = entries.map(entry => entry.file);
    zone.engine?.clearFiles();
    intake = intake.then(() => add(files)).catch(() => { status.value = "Could not load the selected videos."; });
});

onActivated(() => { active = true; });
onDeactivated(() => {
    active = false;
    setPlaying(false);
});
onBeforeUnmount(() => {
    disposed = true;
    for (const item of visible) URL.revokeObjectURL(item.sources[0].src);
});
</script>

<template>
    <main ref="root" class="relative flex min-h-[calc(100svh-4rem)] flex-col gap-4 p-4 text-foreground">
        <div class="flex flex-wrap items-center gap-4">
            <h1 class="text-xl font-semibold">TriPlayer</h1>
            <span class="text-sm text-foreground-muted">{{ queue.length }} queued</span>
            <span role="status" class="mr-auto text-sm">{{ status }}</span>
            <label for="match-duration" class="text-sm">Match duration</label>
            <Switch id="match-duration" v-model="match" />
            <Button variant="secondary" size="sm" :disabled="visible.length !== 1" @click="triplicate">Loop Single Video</Button>
            <Button variant="secondary" size="sm" @click="zone.openFilePicker">Add videos</Button>
        </div>
        <div v-if="!visible.length" class="grid flex-1 place-items-center rounded-xl border border-dashed border-border bg-surface">
            <div class="space-y-2 p-6 text-center">
                <h2 class="text-xl font-semibold">Drop or paste portrait videos here</h2>
                <p class="text-sm text-foreground-muted">Compare up to three at once. Remove a video to bring in the next one.</p>
            </div>
        </div>
        <template v-else>
            <div ref="stage" class="stage grid h-[calc(100svh-13rem)] min-h-64 gap-2" :style="{ gridTemplateColumns: 'repeat(' + visible.length + ', minmax(0,1fr))' }"
                @ended.capture="playing && ($event.target as HTMLVideoElement).ended && restart()" @loadedmetadata.capture="updateTime"
                @durationchange.capture="updateTime" @timeupdate.capture="updateTime">
                <section v-for="item in visible" :key="item.id" class="relative min-w-0 overflow-hidden rounded-xl bg-black"
                    :class="{ 'ring-2 ring-primary': audio === item.id }">
                    <div class="absolute inset-0" :style="{ transform: 'scale(' + zoom[0] / 100 + ')' }" inert aria-hidden="true">
                        <VideoPlayer :player-id="'tri-' + item.id" :sources="item.sources" :config="config" :muted="audio !== item.id"
                            class="screen absolute inset-0 h-full aspect-auto" />
                    </div>
                    <Button variant="ghost" size="default" class="stage-control absolute inset-0 size-full !bg-transparent"
                        :aria-label="'Listen to ' + item.name" :aria-pressed="audio === item.id" @click="listen(item)" />
                    <div class="stage-control absolute inset-x-2 bottom-2 flex items-center gap-1 rounded-lg bg-background/90 p-1">
                        <Volume2 v-if="audio === item.id" class="ml-2 size-4 shrink-0" />
                        <Button variant="ghost" size="sm" class="min-w-0 flex-1" title="Copy video name" @click="copyName(item.name)">
                            <span class="truncate">{{ item.name }}</span>
                        </Button>
                        <Button variant="ghost" size="sm" :aria-label="'Remove ' + item.name" @click="remove(item)"><X class="size-4" /></Button>
                    </div>
                </section>
            </div>
            <div class="flex flex-wrap items-center gap-4 rounded-xl bg-surface p-3 text-sm tabular-nums">
                <Button variant="secondary" size="sm" @click="restart"><RotateCcw class="size-4" />Replay</Button>
                <Button variant="primary" size="sm" @click="setPlaying(!playing)">{{ playing ? "Pause" : "Play" }}</Button>
                <Slider class="min-w-24 flex-1" size="sm" :model-value="[time]" :max="duration || 1" :step="0.001" :disabled="!duration"
                    :thumb-attrs="{ 'aria-label': 'Seek all videos' }" @update:model-value="seek" />
                <span>{{ label }}</span>
                <span>Zoom</span>
                <Slider v-model="zoom" size="sm" class="max-w-36" :min="100" :max="150" :step="5" :thumb-attrs="{ 'aria-label': 'Zoom all videos' }" />
                <span>{{ zoom[0] }}%</span>
                <Button variant="secondary" size="sm" title="Toggle full screen (F)" aria-keyshortcuts="F" @click="toggleFullscreen">
                    <Maximize class="size-4" />Full screen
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
