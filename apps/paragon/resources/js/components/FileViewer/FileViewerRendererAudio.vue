<script setup lang="ts">
import { Pause, Repeat, Volume2, VolumeX } from "@lucide/vue";
import { usePreferredReducedMotion, useRafFn } from "@vueuse/core";
import { computed, reactive, shallowRef, useId, useTemplateRef, watch } from "vue";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Slider } from "workspace-packages/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { AUDIO_WAVEFORM_SIZE, createAudio, type AudioEngine, type AudioState } from "workspace-packages/ui-engines/audio";
import { useFilePlaceholderColor } from "@/lib/file-placeholder-color";

const { interactive = true, autoplay = true, ...props } = defineProps<{
    uid?: string
    name: string
    artist?: string | null
    source: string
    playerId: string
    thumbnailUrl?: string | null
    interactive?: boolean
    autoplay?: boolean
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
                if (votes[swatch] > votes[preferred]) preferred = swatch;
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
    return {
        title: props.name,
        artist: props.artist ?? undefined,
        artwork: props.thumbnailUrl && cover.ready ? [ { src: props.thumbnailUrl } ] : [],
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
                        enabled: autoplay,
                    },
                },
                shortcuts: {
                    enabled: interactive,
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
                waveform: {
                    enabled: true,
                },
            },
        });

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
    function () { return interactive; },
    function (enabled) {
        if (playback.engine) {
            playback.engine.config.shortcuts.enabled = enabled;
        }
    },
);

watch(
    function () { return autoplay; },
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

                bars.children.item(index)?.setAttribute("height", barLength.toFixed(1));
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

    seek(values: number[] | undefined): void {
        if (values?.length) {
            playback.engine?.seek(values[0]);
        }
    },
});

// endregion

// region --- Volume, speed, and pitch ---------------------------------------------------------------------------------
const settings = reactive({
    get volume(): number {
        return playback.state?.muted ? 0 : Math.round((playback.state?.volume ?? 1) * 100);
    },

    volumeLevels: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
    speedLevels: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],

    pitchLevels: Array.from({
        length: 25,
    }, function (_level, index) { return index - 12; }),

    get tuning() {
        return [
            {
                label: "Speed",
                value: playback.state?.playbackRate ?? 1,
                levels: this.speedLevels,
                format: this.formatSpeed,
                set: this.setSpeed,
                disabled: false,
            },
            {
                label: "Pitch",
                value: playback.state?.pitchShift.semitones ?? 0,
                levels: this.pitchLevels,
                format: this.formatPitch,
                set: this.setPitch,
                disabled: playback.state?.pitchShift.supported === false,
            },
        ];
    },

    withCurrentLevel(levels: number[], current: number): number[] {
        if (levels.includes(current)) return levels;

        return [...levels, current].sort(function (first, second) { return first - second; });
    },

    formatSpeed(value: number): string {
        return `${value
            .toFixed(2)
            .replace(/0$/, "")}×`;
    },

    formatPitch(value: number): string {
        return `${value > 0 ? "+" : ""}${value} st`;
    },

    setVolume(value: unknown): void {
        if (playback.engine && typeof value === "number") {
            playback.engine.config.playback.volume = value / 100;
        }
    },

    setSpeed(value: unknown): void {
        if (playback.engine && typeof value === "number") {
            playback.engine.config.playback.rate = value;
        }
    },

    setPitch(value: unknown): void {
        if (playback.engine && typeof value === "number") {
            playback.error = null;
            playback.engine.config.pitch.semitones = value;
        }
    },
});
// endregion

</script>

<template>
    <div ref="player" data-slot="file-viewer-renderer-audio" data-file-viewer-keyboard class="relative isolate size-full min-h-0 min-w-0 overflow-hidden bg-surface-muted" :style="cover.ready ? undefined : { backgroundColor: cover.placeholder?.bg }">
        <audio ref="audio" class="hidden" preload="metadata" />
        <img
            v-if="cover.ready && props.thumbnailUrl"
            :src="props.thumbnailUrl"
            alt=""
            class="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-35 blur-2xl"
            draggable="false">

        <div class="relative size-full overflow-auto">
            <div class="flex min-h-full flex-col items-center justify-center gap-6 px-2 py-5 sm:px-6">

                <!-- Circular cover and the live audio signal -->
                <div class="relative grid aspect-square w-[min(64vw,35dvh,17rem)] place-items-center">
                    <svg class="pointer-events-none absolute inset-0 size-full overflow-visible text-accent opacity-60" :style="{ color: cover.ready ? cover.color ?? undefined : undefined }" viewBox="0 0 260 260" aria-hidden="true">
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
                                x="-.9"
                                width="1.8"
                                height="0"
                                rx=".9"
                                :transform="`rotate(${angle}) translate(0 ${-waveform.barStartRadius}) scale(1 -1)`" />
                        </g>
                    </svg>

                    <!-- Artwork playback control -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button
                                type="button"
                                variant="ghost"
                                variant-on-hover="ghost"
                                class="relative aspect-square h-auto w-[71%] overflow-hidden rounded-full border-0 bg-surface-muted p-0 hover:bg-surface-muted active:scale-100 active:brightness-100"
                                :style="cover.ready ? undefined : { backgroundColor: cover.placeholder?.bg }"
                                :aria-label="transport.playLabel"
                                @click.exact="transport.toggle()">
                                <span class="sr-only">Play or Pause</span>
                                <img
                                    v-if="props.thumbnailUrl"
                                    v-show="cover.ready"
                                    :key="props.thumbnailUrl"
                                    :src="props.thumbnailUrl"
                                    alt=""
                                    class="absolute inset-0 size-full object-cover"
                                    draggable="false"
                                    @load="cover.load($event)">
                                <span v-if="!playback.state?.playing" class="absolute inset-0 grid place-items-center bg-overlay/50 text-white" aria-hidden="true">
                                    <Pause class="size-9" />
                                </span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent>{{ transport.playLabel }}</TooltipContent>
                    </Tooltip>
                </div>

                <div class="flex max-w-full flex-col items-center gap-1 text-center wrap-break-word">
                    <p class="max-w-full text-lg font-medium">{{ props.name }}</p>
                    <p v-if="props.artist" class="max-w-full text-sm text-foreground-muted">{{ props.artist }}</p>
                </div>

                <div class="flex w-full max-w-md flex-col gap-2">
                    <div class="flex justify-end">
                        <!-- Repeat -->
                        <Tooltip>
                            <TooltipTrigger as-child>
                                <Button type="button" :variant="playback.state?.loop ? 'primary' : 'secondary'" size="icon-sm" aria-label="Repeat" :aria-pressed="playback.state?.loop ?? false" @click.exact="transport.repeat()">
                                    <Repeat />
                                    <span class="sr-only">Repeat</span>
                                </Button>
                            </TooltipTrigger>

                            <TooltipContent>Repeat</TooltipContent>
                        </Tooltip>
                    </div>

                    <!-- Seek to a position in the track -->
                    <Slider
                        :model-value="[playback.state?.currentTime ?? 0]"
                        :thumb-attrs="{ 'aria-label': 'Seek', 'aria-valuetext': `${transport.elapsed} of ${transport.totalTime}` }"
                        :max="transport.duration || 1"
                        :step="0.1"
                        :disabled="!transport.duration"
                        @update:model-value="transport.seek($event)" />

                    <div class="flex justify-between text-xs text-foreground-muted tabular-nums" aria-hidden="true">
                        <span>{{ transport.elapsed }}</span>
                        <span>{{ transport.totalTime }}</span>
                    </div>

                    <div class="flex items-start justify-between gap-2">

                        <!-- Volume -->
                        <DropdownMenu>

                            <!-- Volume -->
                            <Tooltip>
                                <TooltipTrigger as-child>
                                    <DropdownMenuTrigger as-child>
                                        <Button type="button" variant="secondary" size="icon-sm" :aria-label="`Volume, ${settings.volume}%`">
                                            <VolumeX v-if="settings.volume === 0" />
                                            <Volume2 v-else />
                                            <span class="sr-only">Volume</span>
                                        </Button>
                                    </DropdownMenuTrigger>
                                </TooltipTrigger>

                                <TooltipContent>Volume</TooltipContent>
                            </Tooltip>

                            <DropdownMenuContent side="top" align="center">

                                <DropdownMenuRadioGroup :model-value="settings.volume" @update:model-value="settings.setVolume($event)">
                                    <DropdownMenuRadioItem v-for="level in settings.withCurrentLevel(settings.volumeLevels, settings.volume)" :key="level" :value="level">{{ level }}%</DropdownMenuRadioItem>
                                </DropdownMenuRadioGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <div class="flex min-w-0 flex-wrap items-center justify-end gap-1">
                            <!-- A–B loop -->
                            <Tooltip>
                                <TooltipTrigger as-child>
                                    <Button type="button" :variant="transport.abPhase === 'idle' ? 'secondary' : 'primary'" size="sm" :aria-label="transport.abLabel" :aria-pressed="transport.abPhase !== 'idle'" @click.exact="transport.cycleAb()">
                                        <span class="sr-only">A–B Loop</span>
                                        <span>{{ transport.abPhase === 'pending' ? 'A–?' : 'A–B' }}</span>
                                    </Button>
                                </TooltipTrigger>

                                <TooltipContent>{{ transport.abLabel }}</TooltipContent>
                            </Tooltip>

                            <!-- Playback Setting -->
                            <DropdownMenu v-for="setting in settings.tuning" :key="setting.label">

                                <!-- Show the speed or pitch control name -->
                                <Tooltip>
                                    <TooltipTrigger as-child>
                                        <DropdownMenuTrigger as-child>
                                            <Button type="button" variant="secondary" size="sm" :disabled="setting.disabled" :aria-label="`${setting.label}, ${setting.format(setting.value)}`">
                                                <span class="sr-only">Playback Setting</span>
                                                <span>{{ setting.format(setting.value) }}</span>
                                            </Button>
                                        </DropdownMenuTrigger>
                                    </TooltipTrigger>

                                    <TooltipContent>{{ setting.label }}</TooltipContent>
                                </Tooltip>

                                <DropdownMenuContent side="top" align="center">

                                    <DropdownMenuRadioGroup :model-value="setting.value" @update:model-value="setting.set($event)">
                                        <DropdownMenuRadioItem v-for="level in settings.withCurrentLevel(setting.levels, setting.value)" :key="level" :value="level">{{ setting.format(level) }}</DropdownMenuRadioItem>
                                    </DropdownMenuRadioGroup>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>
                </div>

                <p v-if="playback.error" class="text-center text-sm text-foreground-muted" role="status">{{ playback.error }}</p>
            </div>
        </div>
    </div>
</template>

<style></style>
