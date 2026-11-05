<script setup lang="ts">
import {Input} from 'workspace-packages/ui/input';
import {Label} from 'workspace-packages/ui/label';
import type {Vector} from '#poser/engine/types.ts';

const props = withDefaults(defineProps<{id: string; label: string; value: Vector; step?: number; min?: number; max?: number; disabled?: boolean}>(), {
    step: 0.01, min: -100000, max: 100000, disabled: false,
});

// region --- Coordinates ------------------------------------------------------------------------------------------------------------------
const emit = defineEmits<{change: [value: Vector]; begin: []; end: []}>();
const axes = ['X', 'Y', 'Z'];

function updateAxis(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.valueAsNumber;

    if (!Number.isFinite(value) || value < props.min || value > props.max) {
        input.value = String(props.value[index]);

        return;
    }

    const next: Vector = [...props.value];
    next[index] = value;
    emit('change', next);
}

// endregion
</script>

<template>
    <div class="space-y-2" @focusin="emit('begin')" @focusout="emit('end')">
        <div class="text-xs text-foreground-muted">{{ props.label }}</div>
        <div class="grid grid-cols-3 gap-2">
            <div v-for="(axis, index) in axes" :key="axis" class="space-y-1">
                <Label :for="`${props.id}-${axis}`" class="text-[10px] text-foreground-muted">{{ axis }}</Label>

                <!-- Coordinate -->
                <Input
                    :id="`${props.id}-${axis}`"
                    type="number"
                    :model-value="Number(props.value[index].toFixed(3))"
                    :min="props.min"
                    :max="props.max"
                    :step="props.step"
                    :disabled="props.disabled"
                    class="font-mono text-xs"
                    @change="updateAxis(index, $event)" />
            </div>
        </div>
    </div>
</template>
