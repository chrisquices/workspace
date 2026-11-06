<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Input} from 'workspace-packages/ui/input';
import type {StoryPlayer} from '#partigen/story-player';

const props = defineProps<{clip: StoryPlayer}>();
const emit = defineEmits<{close: []; fail: [message: string]}>();
const surface = ref<HTMLCanvasElement | null>(null);
const dialog = ref<HTMLElement | null>(null);
let previousFocus: HTMLElement | null = null;
const playing = ref(true);
const time = ref(0);
let context: CanvasRenderingContext2D | null = null;
const frameStep = 1000 / 24;
const queue: {time: number; image: ImageData}[] = [];
let request = 0;
let version = 0;
let cursor = 0;
let due = 0;
let active = true;
let reading = false;

function schedule(): void {
    if (active && !request && !document.hidden) {
        request = requestAnimationFrame(advance);
    }
}

async function fill(): Promise<void> {
    if (reading || !active || document.hidden) return;
    reading = true;
    try {
        while (active && !document.hidden && cursor <= props.clip.durationMs && queue.length < (playing.value ? 4 : 1)) {
            const sample = cursor, generation = version;
            const frame = await props.clip.read(sample);
            if (!active) return;
            if (generation !== version) continue;

            // The fallback renderer borrows a surface which is reused by the next read.
            queue.push({time: sample, image: new ImageData(props.clip.ownsFrames ? frame.pixels : frame.pixels.slice(), frame.width, frame.height)});
            cursor = sample >= props.clip.durationMs || !playing.value ? Infinity : Math.min(props.clip.durationMs, sample + frameStep);
            schedule();
        }
    } catch (cause) {
        playing.value = false;

        if (active) {
            emit('fail', cause instanceof Error ? cause.message : 'The story preview could not draw this shot.');
        }
    } finally {
        reading = false;
    }
}

function advance(now: number): void {
    request = 0;
    if (!active || document.hidden) return;

    if (queue.length && now >= due) {
        const next = queue.shift()!;
        time.value = next.time;
        context?.putImageData(next.image, 0, 0);
        due = Math.max(now, due + frameStep);

        if (time.value >= props.clip.durationMs) {
            playing.value = false;
        }

        void fill();
    }

    if (queue.length) schedule();
}

function reset(start: number): void {
    version++;
    queue.length = 0;
    due = 0;
    cursor = start;
    cancelAnimationFrame(request);
    request = 0;
    void fill();
}

function syncClock(): void {
    if (document.hidden) {
        cancelAnimationFrame(request);
        request = 0;
    } else {
        due = 0;
        void fill();
        if (queue.length) schedule();
    }
}

function toggle(): void {
    playing.value = !playing.value;
    reset(playing.value && time.value >= props.clip.durationMs ? 0 : time.value);
}

function seek(value: string | number): void {
    playing.value = false;
    time.value = Number(value);
    reset(time.value);
}

function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
        event.preventDefault();
        emit('close');
        return;
    }

    if (event.key !== 'Tab' || !dialog.value) return;
    const controls = dialog.value.querySelectorAll<HTMLElement>('input:not(:disabled), button:not(:disabled)');
    if (!controls.length) return;
    const first = controls[0], last = controls[controls.length - 1];

    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.value)) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}

onMounted(function () {
    context = surface.value?.getContext('2d') ?? null;

    if (!context) {
        emit('fail', 'A 2D surface is required to preview the story.');
        return;
    }

    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.value?.focus();
    reset(0);
    document.addEventListener('visibilitychange', syncClock);
    document.addEventListener('keydown', handleKey);
});

onBeforeUnmount(function () {
    active = false;
    cancelAnimationFrame(request);
    document.removeEventListener('visibilitychange', syncClock);
    document.removeEventListener('keydown', handleKey);
    if (previousFocus?.isConnected) previousFocus.focus();
});
</script>

<template>
    <div ref="dialog" tabindex="-1" class="story-monitor" role="dialog" aria-modal="true" :aria-label="clip.title">
        <canvas ref="surface" :width="clip.width" :height="clip.height" :aria-label="clip.title"></canvas>
        <div class="story-transport">
            <p>{{ clip.title }} · {{ (time / 1000).toFixed(1) }} / {{ (clip.durationMs / 1000).toFixed(1) }} s</p>

            <!-- Story playhead -->
            <Input
                id="story-playhead"
                type="range"
                :model-value="time"
                :min="0"
                :max="clip.durationMs"
                :step="1"
                aria-label="Story playhead in milliseconds"
                @update:model-value="seek" />
            <div class="grid grid-cols-2 gap-1">

                <!-- Playback -->
                <Button type="button" size="sm" variant="secondary" @click="toggle">
                    {{ playing ? 'Pause' : time >= clip.durationMs ? 'Replay' : 'Play' }}
                </Button>

                <!-- Back to studio -->
                <Button type="button" size="sm" variant="primary" @click="emit('close')">
                    Back to studio
                </Button>
            </div>
        </div>
    </div>
</template>
