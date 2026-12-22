<script setup lang="ts">
import { Pause, Play, Repeat, Volume1, Volume2, VolumeX } from "@lucide/vue";
import { useEventListener, usePreferredReducedMotion, useRafFn, useTimeoutFn } from "@vueuse/core";
import { computed, reactive, shallowRef, useId, useTemplateRef, watch } from "vue";
import { Button } from "@/components/primitives/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/primitives/popover";
import { Slider } from "@/components/primitives/slider";
import { AUDIO_WAVEFORM_SIZE, createAudio, type AudioEngine, type AudioState } from "lib-strata/headless/audio";
import { useFilePlaceholderColor } from "@/lib/file-placeholder-color";
import { mediaIcons } from "@/lib/media";

const props = defineProps<{
    uid?: string
    name: string
    artist?: string | null
    source: string
    playerId: string
    thumbnailUrl?: string | null
    interactive: boolean
    autoplay: boolean
}>();

// region --- Artwork --------------------------------------------------------------------------------------------------
const cover = reactive({
    loadedUrl: null as string | null,
    color: null as string | null,

    placeholder: useFilePlaceholderColor(function () {
        return props.uid;
    }),

    get ready(): boolean {
        return Boolean(props.thumbnailUrl && this.loadedUrl === props.thumbnailUrl);
    },

    load(event: Event): void {
        const image = event.currentTarget;

        if (image instanceof HTMLImageElement && image.naturalWidth > 0) {
            const url = image.getAttribute("src");

            if (url !== props.thumbnailUrl) return;

            this.loadedUrl = url;
            this.color = this.sampleColor(image);
        }
    },

    sampleColor(image: HTMLImageElement): string | null {
        const canvas = image.ownerDocument.createElement("canvas");

        canvas.width = 16;
        canvas.height = 16;
        const context = canvas.getContext("2d");

        if (!context) return null;

        try {
            context.drawImage(image, 0, 0, canvas.width, canvas.height);

            const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
            const votes = new Float32Array(512);
            let preferred = 0;

            for (let index = 0; index < data.length; index += 4) {
                const [red, green, blue, alpha] = data.subarray(index, index + 4);
                const swatch = (red >> 5) * 64 + (green >> 5) * 8 + (blue >> 5);
                const chroma = (Math.max(red, green, blue) - Math.min(red, green, blue)) / 255;

                votes[swatch] += alpha / 255 * (0.05 + chroma);

                if (votes[swatch] > votes[preferred]) {
                    preferred = swatch;
                }
            }

            if (!votes[preferred]) return null;

            const red = (preferred >> 6) * 32 + 16;
            const green = ((preferred >> 3) & 7) * 32 + 16;
            const blue = (preferred & 7) * 32 + 16;

            return `oklch(from rgb(${red} ${green} ${blue}) max(l, 0.65) c h)`;
        } catch {
            return null;
        }
    },
});

// endregion

// region --- Audio engine lifecycle -----------------------------------------------------------------------------------
const player = useTemplateRef<HTMLDivElement>("player");
const audio = useTemplateRef<HTMLAudioElement>("audio");
const playback = reactive({
    engine: shallowRef<AudioEngine | null>(null),
    state: shallowRef<AudioState | null>(null),
    error: null as string | null,
});

const mediaSession = computed(function () {
    const artwork = [];

    if (props.thumbnailUrl && cover.ready) {
        artwork.push({
            src: props.thumbnailUrl,
        });
    }

    return {
        title: props.name,
        artist: props.artist ?? undefined,
        artwork: artwork,
    };
});

watch(
    [player, audio],
    function ([container, element], _previous, onCleanup) {
        if (!container || !element) return;

        const engine = createAudio({
            element: element,
            config: {
                audioId: props.playerId,
                playerContainer: container,
                sources: [
                    {
                        src: props.source,
                    },
                ],
                playback: {
                    autoplay: {
                        enabled: props.autoplay,
                    },
                },
                shortcuts: {
                    enabled: props.interactive,
                },
                mediaSession: mediaSession.value,
                pitch: {
                    enabled: true,
                },
                watchProgress: {
                    enabled: true,
                },
                persistSettings: {
                    enabled: true,
                },
                events: {
                    onChange(nextState) {
                        playback.state = nextState;
                    },

                    onError(error) {
                        if (error.id !== "playback-blocked" && !error.id.startsWith("waveform-")) {
                            playback.error = error.message;
                        }
                    },
                },
            },
        });

        engine.config.waveform.enabled = true;
        playback.engine = engine;
        playback.state = engine.getState();

        onCleanup(function () {
            engine.pause();
            engine.destroy();

            playback.engine = null;
            playback.state = null;
        });
    },
    {
        flush: "post",
    },
);

watch(
    function () { return props.source; },
    function (source) {
        playback.error = null;

        if (playback.engine) {
            playback.engine.config.sources = [
                {
                    src: source,
                },
            ];
        }
    },
);

watch(
    mediaSession,
    function (metadata) {
        if (playback.engine) {
            playback.engine.config.mediaSession = metadata;
        }
    },
);

watch(
    function () { return props.interactive; },
    function (enabled) {
        if (playback.engine) {
            playback.engine.config.shortcuts.enabled = enabled;
        }
    },
);

watch(
    function () { return props.autoplay; },
    function (enabled) {
        if (playback.engine) {
            playback.engine.config.playback.autoplay.enabled = enabled;
        }
    },
);

// endregion

// region --- Circular waveform ----------------------------------------------------------------------------------------
const waveform = reactive({
    bars: useTemplateRef<SVGGElement>("waveformBars"),
    gradientId: useId(),
    reducedMotion: usePreferredReducedMotion(),
    samples: new Float32Array(AUDIO_WAVEFORM_SIZE),
    levels: new Float32Array(64),
    barStartRadius: 92,
    previousBass: 0,
    pulse: 0,

    angles: Array.from(
        {
            length: 64,
        },
        function (_bar, index) {
            return 360 * index / 64;
        },
    ),

    frame: useRafFn(
        function ({ delta }) {
            const { bars, samples, levels } = waveform;
            const engine = playback.engine;

            if (!bars) return;

            if (!engine?.readWaveform(samples)) {
                waveform.reset();

                return;
            }

            // An unreplaced peak retains 30% of its height after 300 ms.
            const release = 0.3 ** (delta / 300);
            const bassExtension = waveform.updateBassExtension(engine.readBassLevel(), release);
            const samplesPerBar = samples.length / levels.length;

            for (let index = 0; index < levels.length; index++) {
                const start = index * samplesPerBar;
                let peak = 0;

                for (let sample = start; sample < start + samplesPerBar; sample++) {
                    peak = Math.max(peak, Math.abs(samples[sample]));
                }

                const length = Math.min(peak * 72, 38);

                levels[index] = Math.max(length, levels[index] * release);
                const barLength = levels[index] < 0.4 ? 0 : levels[index] + bassExtension;

                bars.children
                    .item(index)
                    ?.setAttribute("height", barLength.toFixed(1));
            }

            bars.removeAttribute("visibility");
        },
        {
            immediate: false,
            fpsLimit: 60,
        },
    ),

    updateBassExtension(bass: number, release: number): number {

        // Respond to the rise of a hit. A held bass note lets the bars settle.
        const hit = Math.min(1, Math.max(0, (bass - this.previousBass - 0.015) * 8));

        this.previousBass = bass;
        this.pulse = Math.max(hit, this.pulse * release);
        return 15 * this.pulse;
    },

    reset(): void {
        this.previousBass = 0;
        this.pulse = 0;

        this.levels.fill(0);
        waveform.bars?.setAttribute("visibility", "hidden");
    },
});

watch(
    function () {
        const state = playback.state;

        return waveform.reducedMotion !== "reduce" && state?.playing === true && !state.seeking && !state.buffering;
    },
    function (active) {
        if (active) {
            waveform.frame.resume();

            return;
        }

        waveform.frame.pause();
        waveform.reset();
    },
);

// endregion

// region --- Transport and seeking ------------------------------------------------------------------------------------
const transport = reactive({
    preview: null as ReturnType<AudioEngine["getSeekPreviewAtPosition"]> | null,

    get playLabel(): string { return playback.state?.playing ? "Pause" : "Play"; },

    get abPhase() { return playback.state?.abLoopPhase ?? "idle"; },

    get abLabel(): string {
        return {
            idle: "Set Loop Start (A)",
            pending: "Set Loop End (B)",
            looping: "Clear A–B Loop",
        }[this.abPhase];
    },

    get duration(): number { return playback.state?.duration ?? 0; },

    get elapsed(): string { return playback.state?.currentTimeFormatted ?? "0:00"; },

    get remaining(): string { return playback.state?.remainingTimeFormatted ?? "-0:00"; },

    get totalTime(): string { return playback.state?.durationFormatted ?? "0:00"; },

    toggle(): void {
        playback.error = null;

        playback.engine?.togglePlayback();
    },

    cycleAb(): void {
        playback.engine?.cycleAbLoop();
    },

    repeat(): void {
        playback.engine?.toggleLoop();
    },

    previewAt(event: PointerEvent): void {
        const element = event.currentTarget;

        if (!(element instanceof HTMLElement) || !playback.engine || !this.duration) {
            return;
        }

        const rect = element.getBoundingClientRect();

        this.preview = playback.engine.getSeekPreviewAtPosition(event.clientX - rect.left, rect.width);
    },

    clearPreview(): void {
        this.preview = null;
    },

    seek(values: number[] | undefined): void {
        if (values?.length) {
            playback.engine?.seek(values[0]);
        }
    },
});

// endregion

// region --- Control visibility ---------------------------------------------------------------------------------------
const controls = reactive({
    pointerActive: false,
    pointerId: null as number | null,
    tuning: null as string | null,

    timeout: useTimeoutFn(function () { controls.hide(); }, 2500, {
        immediate: false,
    }),

    get visible(): boolean {
        return !playback.state?.playing || this.pointerActive || this.pointerId !== null || this.tuning !== null;
    },

    show(): void {
        this.pointerActive = true;

        this.timeout.start();
    },

    hide(): void {
        this.pointerActive = false;

        transport.clearPreview();
    },

    leave(): void {
        this.timeout.stop();
        this.hide();
    },

    hold(event: PointerEvent): void {
        if (event.isPrimary && event.button === 0) {
            this.pointerId = event.pointerId;
        }
    },

    release(event: PointerEvent): void {
        if (event.pointerId !== this.pointerId) return;

        this.pointerId = null;

        if (event.pointerType === "touch" || player.value?.matches(":hover")) {
            this.show();
        }
    },

    setTuning(label: string, open: boolean): void {
        if (open) {
            this.tuning = label;
        } else if (this.tuning === label) {
            this.tuning = null;
        }
    },
});

useEventListener(["pointerup", "pointercancel"], function (event) { controls.release(event); }, {
    capture: true,
});

// endregion

// region --- Volume, speed, and pitch ---------------------------------------------------------------------------------
const settings = reactive({
    get volume(): number {
        return playback.state?.muted ? 0 : Math.round((playback.state?.volume ?? 1) * 100);
    },

    get volumeIcon() {
        if (this.volume === 0) return VolumeX;

        return this.volume < 50 ? Volume1 : Volume2;
    },

    get tuning() {
        return [
            {
                label: "Speed",
                value: playback.state?.playbackRate ?? 1,
                min: 0.5,
                max: 2,
                step: 0.05,
                format: this.formatSpeed,
                set: this.setSpeed,
                disabled: false,
            },
            {
                label: "Pitch",
                value: playback.state?.pitchShift.semitones ?? 0,
                min: -12,
                max: 12,
                step: 0.5,
                format: this.formatPitch,
                set: this.setPitch,
                disabled: playback.state?.pitchShift.supported === false,
            },
        ];
    },

    formatSpeed(value: number): string {
        return `${value
            .toFixed(2)
            .replace(/0$/, "")}×`;
    },

    formatPitch(value: number): string {
        return `${value > 0 ? "+" : ""}${value} st`;
    },

    toggleMuted(): void {
        playback.engine?.toggleMuted();
    },

    setVolume(values: number[] | undefined): void {
        if (playback.engine && values?.length) {
            playback.engine.config.playback.volume = values[0] / 100;
        }
    },

    setSpeed(values: number[] | undefined): void {
        if (playback.engine && values?.length) {
            playback.engine.config.playback.rate = values[0];
        }
    },

    setPitch(values: number[] | undefined): void {
        if (playback.engine && values?.length) {
            playback.error = null;
            playback.engine.config.pitch.semitones = values[0];
        }
    },
});
// endregion

</script>

<template>
    <div
        ref="player"
        class="group/audio-player relative isolate size-full min-h-0 min-w-0 overflow-hidden bg-surface-muted outline-hidden"
        :style="cover.ready ? undefined : { backgroundColor: cover.placeholder?.bg }"
        data-slot="preview-renderer-audio"
        data-preview-keyboard
        tabindex="0"
        @pointerdown="controls.show()"
        @pointermove="controls.show()"
        @pointerenter="controls.show()"
        @pointerleave="controls.leave()">
        <audio ref="audio" crossorigin="anonymous" preload="metadata" class="hidden" />
        <img
            v-if="cover.ready && props.thumbnailUrl"
            :src="props.thumbnailUrl"
            alt=""
            class="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-35 blur-2xl"
            draggable="false">

        <div class="relative size-full overflow-auto">
            <div class="flex min-h-full flex-col items-center justify-center gap-6 px-2 pt-5 pb-28 sm:px-6">

                <!-- Circular cover and the live audio signal -->
                <div class="relative grid aspect-square w-[min(64vw,35dvh,17rem)] place-items-center">
                    <svg viewBox="0 0 260 260" class="pointer-events-none absolute inset-0 size-full overflow-visible text-accent opacity-60" :style="{ color: cover.ready ? cover.color ?? undefined : undefined }" aria-hidden="true">
                        <defs>
                            <linearGradient :id="waveform.gradientId" x2="0%" y2="100%">
                                <stop offset="0%" stop-color="currentColor" />
                                <stop offset="68%" stop-color="currentColor" />
                                <stop offset="100%" stop-color="currentColor" stop-opacity=".55" />
                            </linearGradient>
                        </defs>

                        <g ref="waveformBars" :fill="`url(#${waveform.gradientId})`" transform="translate(130 130)" visibility="hidden">
                            <rect
                                v-for="angle in waveform.angles"
                                :key="angle"
                                width="1.8"
                                height="0"
                                x="-.9"
                                rx=".9"
                                :transform="`rotate(${angle}) translate(0 ${-waveform.barStartRadius}) scale(1 -1)`" />
                        </g>
                    </svg>

                    <div class="relative aspect-square w-[71%] overflow-hidden rounded-full bg-surface-muted" :style="cover.ready ? undefined : { backgroundColor: cover.placeholder?.bg }">
                        <img
                            v-if="props.thumbnailUrl"
                            v-show="cover.ready"
                            :key="props.thumbnailUrl"
                            crossorigin="anonymous"
                            :src="props.thumbnailUrl"
                            alt=""
                            class="absolute inset-0 size-full object-cover"
                            draggable="false"
                            @load="cover.load($event)">

                        <span
                            v-if="!cover.ready"
                            class="etched-surface grid size-full place-items-center rounded-full bg-surface/50 text-foreground-muted"
                            :style="{ color: cover.placeholder?.accent }"
                            aria-hidden="true">
                            <component :is="mediaIcons.audio" class="size-10" />
                        </span>
                    </div>
                </div>

                <div class="flex max-w-full flex-col items-center gap-1 text-center wrap-break-word">
                    <p class="max-w-full text-lg font-medium">{{ props.name }}</p>
                    <p class="max-w-full text-sm text-foreground-muted">{{ props.artist?.trim() || "No Artist" }}</p>
                </div>

                <p v-if="playback.error" class="text-center text-sm text-foreground-muted" role="status">{{ playback.error }}</p>
            </div>
        </div>

        <!-- Bottom scrim -->
        <div class="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20 bg-linear-to-t from-overlay/50 to-transparent transition-opacity duration-200" :class="controls.visible ? 'opacity-100' : 'opacity-0 group-has-[:focus-visible]/audio-player:opacity-100'" />

        <!-- Audio controls -->
        <div class="absolute inset-x-0 bottom-0 z-30 flex flex-col gap-2 px-3 pb-3 transition-opacity duration-200" :class="controls.visible ? 'opacity-100' : 'pointer-events-none opacity-0 has-[:focus-visible]:pointer-events-auto has-[:focus-visible]:opacity-100'" @pointerdown.capture="controls.hold($event)">

            <!-- Time -->
            <div class="flex items-center justify-between gap-4 px-1 text-sm text-foreground tabular-nums">
                <span>{{ transport.elapsed }} / {{ transport.remaining }}</span>
                <span>{{ transport.totalTime }}</span>
            </div>

            <!-- Progress / Seeker -->
            <div class="relative flex h-5 items-center px-0.5" @pointermove="transport.previewAt($event)" @pointerleave="transport.clearPreview()">
                <div v-if="transport.preview" class="pointer-events-none absolute bottom-full z-40 mb-3 flex -translate-x-1/2 flex-col items-center gap-2" :style="{ left: `${transport.preview.percent}%` }">
                    <div class="rounded-md bg-surface/90 solid-surface noise-texture px-2 py-1 text-sm font-medium tabular-nums text-foreground shadow-lg backdrop-blur-sm">
                        {{ transport.preview.timeFormatted }} • {{ transport.preview.remainingTimeFormatted }}
                    </div>
                </div>

                <div class="pointer-events-none absolute inset-x-0.5 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-surface-muted solid-surface noise-texture">
                    <div
                        v-for="(range, index) in playback.state?.bufferedRanges"
                        :key="index"
                        class="absolute top-0 h-full rounded-full bg-foreground/30"
                        :style="{ left: `${range.startPercent}%`, width: `${range.endPercent - range.startPercent}%` }" />
                </div>

                <!-- Seek to a position in the track -->
                <Slider
                    variant="accent"
                    class="relative z-10 cursor-pointer [&_[data-slot=slider-track]]:bg-transparent"
                    :model-value="[playback.state?.currentTime ?? 0]"
                    :thumb-attrs="{ 'aria-label': 'Seek', 'aria-valuetext': `${transport.elapsed} of ${transport.totalTime}` }"
                    :max="transport.duration || 1"
                    :step="0.1"
                    :disabled="!transport.duration"
                    @update:model-value="transport.seek($event)" />
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center rounded-md bg-popover solid-surface noise-texture p-1" data-audio-controls-bar>

                    <!-- Play or Pause -->
                    <Button type="button" variant="ghost" size="icon" title="Play/Pause (Space)" :aria-label="transport.playLabel" @click.exact="transport.toggle()">
                        <Pause v-if="playback.state?.playing" />
                        <Play v-else />
                        <span class="sr-only">Play or Pause</span>
                    </Button>

                    <!-- Volume -->
                    <div class="group/volume flex items-center">

                        <!-- Mute or Unmute -->
                        <Button type="button" variant="ghost" size="icon" class="shrink-0" title="Mute (M)" :aria-label="playback.state?.muted ? 'Unmute' : 'Mute'" @click.exact="settings.toggleMuted()">
                            <component :is="settings.volumeIcon" />
                            <span class="sr-only">Mute or Unmute</span>
                        </Button>

                        <div class="grid grid-cols-[0fr] transition-[grid-template-columns,padding,opacity] duration-200 ease-out opacity-0 group-hover/volume:grid-cols-[1fr] group-hover/volume:pl-2 group-hover/volume:opacity-100 group-focus-within/volume:grid-cols-[1fr] group-focus-within/volume:pl-2 group-focus-within/volume:opacity-100">
                            <div class="min-w-0 overflow-hidden">
                                <div class="flex w-32 items-center gap-2 pr-2">

                                    <!-- Adjust volume -->
                                    <Slider size="sm" :model-value="[settings.volume]" :thumb-attrs="{ 'aria-label': 'Volume' }" :max="100" :step="1" @update:model-value="settings.setVolume($event)" />

                                    <span class="text-foreground-muted w-10 text-right text-sm tabular-nums">{{ settings.volume }}%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="ml-auto flex items-center rounded-md bg-popover solid-surface noise-texture p-1" data-audio-controls-bar>

                    <!-- Repeat -->
                    <Button type="button" :variant="playback.state?.loop ? 'secondary' : 'ghost'" size="icon" title="Repeat" aria-label="Repeat" :aria-pressed="playback.state?.loop ?? false" @click.exact="transport.repeat()">
                        <Repeat />
                        <span class="sr-only">Repeat</span>
                    </Button>

                    <!-- A–B Loop -->
                    <Button type="button" :variant="transport.abPhase === 'idle' ? 'ghost' : 'secondary'" size="sm" :title="transport.abLabel" :aria-label="transport.abLabel" :aria-pressed="transport.abPhase !== 'idle'" @click.exact="transport.cycleAb()">
                        <span class="sr-only">A–B Loop</span>
                        <span>{{ transport.abPhase === 'pending' ? 'A–?' : 'A–B' }}</span>
                    </Button>

                    <!-- Playback Setting -->
                    <Popover v-for="setting in settings.tuning" :key="setting.label" :open="controls.tuning === setting.label" @update:open="controls.setTuning(setting.label, $event)">
                        <PopoverTrigger as-child>

                            <!-- Playback Setting -->
                            <Button type="button" :variant="controls.tuning === setting.label ? 'secondary' : 'ghost'" size="sm" :disabled="setting.disabled" :title="setting.label" :aria-label="`${setting.label}, ${setting.format(setting.value)}`">
                                <span class="sr-only">Playback Setting</span>
                                <span>{{ setting.format(setting.value) }}</span>
                            </Button>
                        </PopoverTrigger>

                        <PopoverContent side="top" align="end" class="w-56" :aria-label="setting.label">
                            <div class="flex items-center justify-between gap-2 text-sm">
                                <span>{{ setting.label }}</span>
                                <span class="text-foreground-muted tabular-nums">{{ setting.format(setting.value) }}</span>
                            </div>

                            <!-- Adjust playback setting -->
                            <Slider size="sm" :model-value="[setting.value]" :thumb-attrs="{ 'aria-label': setting.label }" :min="setting.min" :max="setting.max" :step="setting.step" @update:model-value="setting.set($event)" />
                        </PopoverContent>
                    </Popover>
                </div>
            </div>
        </div>
    </div>
</template>

<style></style>
