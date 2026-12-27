<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from "vue";
import { ImagePlus } from "@lucide/vue";
import { useDropzone } from "lib-strata/headless/dropzone/vue-adapter";
import { Grid } from "lib-strata/ui/primitives/grid";
import { Button } from "lib-strata/ui/primitives/button";
import { adjacentStep, timelineStepsPerSecond } from "@services/minimax-workflow";
import FrameCard from "@components/comfyui/FrameCard.vue";
import FrameTimeline from "@components/comfyui/FrameTimeline.vue";
import type { Frame } from "@js/types/comfyui";

const props = defineProps<{
    duration: number
    modelValue: Frame[]
}>();

const emit = defineEmits<{ "update:modelValue": [frames: Frame[]] }>();

const frames = computed(() => props.modelValue);

// region --- Frame intake ---------------------------------------------------------------------------------------------
const root = ref<HTMLElement | null>(null);
const dropzone = reactive(useDropzone({
    element: root,
    config: {
        files: {
            accept: [".jpg", ".jpeg", ".png", ".webp"],
            multiple: {
                enabled: true,
            },
        },
        picker: {
            openOnClick: {
                enabled: false,
            },
        },
    },
}));

const total = computed(() => props.duration * timelineStepsPerSecond);
const hint = computed(() => {
    if (frames.value.length === 0) {
        return "Drop images in playback order, starting with the first frame.";
    }

    if (frames.value.length === 1) {
        return "Add the last frame to enable generation.";
    }

    return "Add more images to extend the sequence.";
});

watch(
    function () { return (dropzone.state?.files); },
    function (entries) {
        if (!entries) return;

        const files = new Set(entries.map(function (entry) { return (entry.file); }));
        const existing = frames.value.filter(function (frame) { return (files.has(frame.file)); });
        const known = new Set(existing.map(function (frame) { return (frame.file); }));
        const added = entries.filter(function (entry) { return (!known.has(entry.file)); });

        if (!added.length && existing.length === frames.value.length) {
            return;
        }

        frames.value
            .filter(function (frame) { return (!files.has(frame.file)); })
            .forEach(function (frame) { return (URL.revokeObjectURL(frame.preview)); });

        const next = existing.concat(added.map(function ({ file }) {
            return (({
                id: crypto.randomUUID(),
                file: file,
                preview: URL.createObjectURL(file),
                step: total.value,
            }));
        }));

        if (next.length) next[0].step = 0;

        if (added.length && next.length > 1) {

            // Split the last interval on append, preserving earlier edits where space permits.
            const anchor = Math.max(0, existing.length - 2);
            const start = next[anchor].step;

            for (let i = anchor + 1; i < next.length; i++) {
                next[i].step = start + Math.round((total.value - start) * (i - anchor) / (next.length - 1 - anchor));
            }
        }

        timeline.fit(next);
        emit("update:modelValue", next);
    },
);

onUnmounted(function () { return (frames.value.forEach(function (frame) { return (URL.revokeObjectURL(frame.preview)); })); });

// endregion

// region --- Timeline placement ---------------------------------------------------------------------------------------
const timeline = reactive({
    latest(count: number) {
        const steps = Array<number>(count).fill(total.value);

        for (let i = count - 2; i >= 0; i--) steps[i] = adjacentStep(steps[i + 1], -1);

        return steps;
    },

    fit(sequence: Frame[]) {
        if (sequence.length < 2) return;

        sequence[0].step = 0;
        sequence[sequence.length - 1].step = total.value;
        const latest = timeline.latest(sequence.length);

        for (let i = 1; i < sequence.length - 1; i++) {
            sequence[i].step = latest[0] >= 0
                ? Math.min(latest[i], Math.max(adjacentStep(sequence[i - 1].step, 1), sequence[i].step))
                : Math.round(i * total.value / (sequence.length - 1));
        }
    },

    role(index: number) {
        if (index === 0) return "First frame";

        return index === frames.value.length - 1 ? "Last frame" : "Intermediate frame";
    },

    move(index: number, destination: number, steps = frames.value.map(function (frame) { return frame.step; })) {
        const sequence = [...frames.value];
        const [frame] = sequence.splice(index, 1);

        sequence.splice(destination, 0, frame);
        emit("update:modelValue", sequence.map(function (item, i) {
            return {
                id: item.id,
                file: item.file,
                preview: item.preview,
                step: steps[i],
            };
        }));
    },
});

const fits = computed(() => !frames.value.length || timeline.latest(frames.value.length)[0] >= 0);

watch(
    function () { return (props.duration); },
    function (duration, previous) {
        frames.value.forEach(function (frame) { frame.step = Math.round(frame.step * duration / previous); });
        timeline.fit(frames.value);
    },
);
// endregion

</script>

<template>
    <section class="grid gap-4">
        <h2 class="text-lg font-semibold">Keyframes</h2>
        <div ref="root" class="grid gap-4 rounded-xl border border-dashed border-border p-4" :class="{'bg-accent': dropzone.state?.draggingOver}">

            <!-- Keyframes -->
            <Grid v-if="frames.length" item-size="8rem" gap="sm">
                <FrameCard
                    v-for="(frame, index) in frames"
                    ref="frameCard"
                    :key="'frame-card-' + frame.id"
                    :name="frame.file.name"
                    :preview="frame.preview"
                    :count="frames.length"
                    :index="index"
                    :role="timeline.role(index)"
                    @move="timeline.move(index, $event)"
                    @remove="dropzone.engine?.removeFile(frame.file)" />
            </Grid>

            <div class="flex flex-wrap items-center gap-3">

                <!-- Add Images -->
                <Button type="button" variant="outline" size="default" @click.passive="dropzone.openFilePicker">
                    <ImagePlus />
                    <span>Add Images</span>
                </Button>

                <span class="text-sm text-foreground-muted">{{ hint }}</span>
            </div>
        </div>

        <p v-if="dropzone.error" class="text-sm text-destructive" role="alert">{{ dropzone.error.message }}</p>
        <p v-if="!fits" class="text-sm text-destructive" role="alert">Increase the duration or remove frames. Each interval needs at least five video frames.</p>
        <FrameTimeline
            v-if="frames.length > 1 && fits"
            ref="frameTimeline"
            key="frame-timeline"
            :duration="duration"
            :frames="frames"
            @retime="(index, step) => frames[index].step = step"
            @move="timeline.move" />
    </section>
</template>

<style></style>
