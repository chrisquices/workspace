<script setup lang="ts">
import {onBeforeUnmount} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Input} from 'workspace-packages/ui/input';
import type {PaintState, PartigenEngine} from 'workspace-packages/ui-engines/partigen';

const props = defineProps<{painting: PaintState; engine: PartigenEngine}>();
let pending: number | null = null;

function seek(value: number | string): void {
    if (pending !== null) cancelAnimationFrame(pending);
    pending = requestAnimationFrame(function () {
        pending = null;
        props.engine.seekPainting(Math.min(props.painting.durationMs, Number(value)));
    });
}

function openLayer(index: number, inspect: boolean): void {
    if (pending !== null) cancelAnimationFrame(pending);
    props.engine.inspectPaintLayer(inspect ? index : null);
    const layer = props.painting.layers[index];
    props.engine.seekPainting(inspect ? layer.endMs : layer.startMs);
}

onBeforeUnmount(function () {
    if (pending !== null) cancelAnimationFrame(pending);
});
</script>

<template>
    <div class="grid gap-2 pt-2">
        <p class="text-xs text-foreground-muted">{{ (painting.elapsedMs / 1000).toFixed(1) }} / {{ (painting.durationMs / 1000).toFixed(1) }} s · {{ painting.label }}</p>

        <!-- Playhead -->
        <Input
            id="paint-playhead"
            type="range"
            :model-value="painting.elapsedMs"
            :min="0"
            :max="painting.durationMs"
            :step="1"
            aria-label="Painting playhead in milliseconds"
            @update:model-value="seek" />
        <div v-for="(layer, index) in painting.layers" :key="layer.startMs" class="grid grid-cols-[1fr_auto] gap-1">

            <!-- Layer -->
            <Button type="button" size="sm" :variant="index + 1 === painting.pass && painting.inspectedLayer === null ? 'primary' : 'secondary'" :title="layer.label" class="min-w-0 justify-start" @click="openLayer(index, false)">
                <span class="truncate">{{ layer.label }}</span>
            </Button>

            <!-- Solo -->
            <Button type="button" size="sm" :variant="index === painting.inspectedLayer ? 'primary' : 'secondary'" :aria-label="'Inspect ' + layer.label" @click="openLayer(index, true)">
                Solo
            </Button>
        </div>
        <template v-if="painting.inspectedLayer !== null">
            <p class="text-xs text-foreground-muted">{{ painting.layers[painting.inspectedLayer].grains.toLocaleString() }} grains · {{ painting.layers[painting.inspectedLayer].label }}</p>

            <!-- Show all layers -->
            <Button type="button" size="sm" variant="secondary" @click="engine.inspectPaintLayer(null)">
                Show all layers
            </Button>
        </template>

        <!-- Settled frame -->
        <Button type="button" size="sm" variant="secondary" :disabled="painting.status === 'finished'" @click="seek(painting.durationMs)">
            Settled frame
        </Button>
    </div>
</template>
