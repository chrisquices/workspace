<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import type { Frame, TimelineGrab } from "@js/types/comfyui";
import { useElementSize } from "@vueuse/core";
import { adjacentStep, timelineStepsPerSecond } from "@services/minimax-workflow";

const props = defineProps<{
    frames: Frame[]
    duration: number
}>();

const emit = defineEmits<{ move: [index: number, destination: number, steps: number[]], retime: [index: number, step: number] }>();

const track = ref<HTMLElement>();
const layout = reactive({
    size: useElementSize(track),
    markerSpacing: 54,
    laneHeight: 64,
});

const total = computed(() => props.duration * timelineStepsPerSecond);

// Keep the time axis fixed while dragging. Stack labels only where they would overlap.
const markers = computed(() => {
    const ends: number[] = [];

    return props.frames.map(function (frame, index) {
        const position = frame.step / total.value;
        const left = position * Math.max(layout.size.width, props.frames.length * layout.markerSpacing);
        let lane = ends.findIndex(function (end) { return (end <= left); });

        if (lane < 0) lane = ends.length;

        ends[lane] = left + layout.markerSpacing;
        const endpoint = index === 0 || index === props.frames.length - 1;
        let role = "Frame " + (index + 1);

        if (index === 0) {
            role = "First frame";
        } else if (index === props.frames.length - 1) {
            role = "Last frame";
        }

        return {
            frame: frame,
            position: position,
            lane: lane,
            endpoint: endpoint,
            role: role,
            time: (frame.step / timelineStepsPerSecond).toFixed(1) + "s",
        };
    });
});
const lanes = computed(() => 1 + Math.max(0, ...markers.value.map(function (marker) { return (marker.lane); })));
const drag = reactive({
    grab: undefined as TimelineGrab | undefined,

    start(event: PointerEvent, index: number) {
        if (!event.isPrimary || event.button !== 0 || !track.value) {
            return;
        }

        track.value.setPointerCapture(event.pointerId);

        drag.grab = {
            pointer: event.pointerId,
            x: event.clientX,
            id: props.frames[index].id,
            index: index,
            steps: props.frames.map(function (frame) { return (frame.step); }),
        };
    },

    move(event: PointerEvent) {
        if (!drag.grab || drag.grab.pointer !== event.pointerId || !layout.size.width) {
            return;
        }

        const { id, index, steps } = drag.grab;
        const current = props.frames.findIndex(function (frame) { return (frame.id === id); });

        if (current < 1 || steps.length !== props.frames.length || steps.at(-1) !== total.value) {
            return;
        }

        const step = Math.round(steps[index] + (event.clientX - drag.grab.x) / layout.size.width * total.value);
        let destination = index;

        while (destination < steps.length - 2 && step >= steps[destination + 1]) destination++;
        while (destination > 1 && step <= steps[destination - 1]) destination--;
        const next = [...steps];

        next[destination] = Math.max(adjacentStep(steps[destination - 1], 1), Math.min(step, adjacentStep(steps[destination + 1], -1)));

        emit("move", current, destination, next);
    },

    keydown(event: KeyboardEvent, index: number) {
        const step = props.frames[index].step;
        const increment = event.shiftKey ? timelineStepsPerSecond : 1;
        const keys: Record<string, number> = {
            ArrowLeft: step - increment,
            ArrowDown: step - increment,
            ArrowRight: step + increment,
            ArrowUp: step + increment,
            Home: 0,
            End: total.value,
        };

        if (!(event.key in keys)) return;

        event.preventDefault();

        const min = adjacentStep(props.frames[index - 1].step, 1);
        const max = adjacentStep(props.frames[index + 1].step, -1);

        emit("retime", index, Math.max(min, Math.min(max, keys[event.key])));
    },
});
</script>

<template>
    <section class="grid gap-2" aria-labelledby="comfy-timeline">
        <h3 id="comfy-timeline" class="text-sm font-medium">Timeline</h3>
        <div class="overflow-x-auto rounded-lg border border-border bg-surface px-7 pb-4 pt-3">
            <div ref="track" class="relative border-b-2 border-foreground-muted" :style="{minWidth: frames.length * layout.markerSpacing + 'px', height: lanes * layout.laneHeight + 8 + 'px'}" @pointermove="drag.move" @pointerup="drag.move" @lostpointercapture="drag.grab = undefined">
                <div v-for="(marker, index) in markers" :key="marker.frame.id" class="absolute bottom-0 w-0 focus-within:z-10 hover:z-10" :style="{left: marker.position * 100 + '%'}">
                    <span class="pointer-events-none absolute bottom-0 left-0 border-l border-foreground-muted" :style="{height: marker.lane * layout.laneHeight + 6 + 'px'}" aria-hidden="true" />
                    <span class="pointer-events-none absolute -bottom-1.5 size-2.5 -translate-x-1/2 rounded-full" :class="marker.endpoint ? 'bg-foreground-muted' : 'bg-primary'" aria-hidden="true" />
                    <component :is="marker.endpoint ? 'span' : 'button'"
                               :type="marker.endpoint ? undefined : 'button'"
                               class="absolute grid w-12 -translate-x-1/2 select-none justify-items-center gap-1 rounded-md text-xs tabular-nums"
                               :class="{'touch-none cursor-ew-resize hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring': !marker.endpoint}"
                               :style="{bottom: marker.lane * layout.laneHeight + 6 + 'px'}"
                               :role="marker.endpoint ? undefined : 'slider'"
                               :aria-label="marker.role"
                               :aria-valuemin="marker.endpoint ? undefined : adjacentStep(frames[index - 1].step, 1) / timelineStepsPerSecond"
                               :aria-valuemax="marker.endpoint ? undefined : adjacentStep(frames[index + 1].step, -1) / timelineStepsPerSecond"
                               :aria-valuenow="marker.endpoint ? undefined : marker.frame.step / timelineStepsPerSecond"
                               :aria-valuetext="marker.endpoint ? undefined : marker.time"
                               @keydown="!marker.endpoint && drag.keydown($event, index)"
                               @pointerdown="!marker.endpoint && drag.start($event, index)">
                        <img :src="marker.frame.preview" :alt="marker.endpoint ? marker.role : ''" class="h-8 w-11 rounded border border-border object-cover" draggable="false">
                        {{ marker.time }}
                    </component>
                </div>
            </div>
        </div>

        <p v-if="frames.length > 2" class="text-xs text-foreground-muted">
            Drag a thumbnail to set its time.
            <template v-if="frames.length > 3">Drag past another to change their order. </template>
            Use the arrow keys to adjust by 0.1 seconds.
        </p>
    </section>
</template>

<style></style>
