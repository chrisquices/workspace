<script setup lang="ts">
import {Check, Sparkles, CircleAlert} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';

defineProps<{
    state: {processing: boolean; status: string; outcome: string};
}>();
defineEmits<{download: [event: MouseEvent]}>();
</script>

<template>

    <!-- Download -->
    <Button
        type="button"
        variant="primary"
        size="icon"
        class="media-download"
        :loading="state.processing"
        :title="state.status"
        :aria-label="state.status"
        :aria-busy="state.processing"
        @pointerdown.stop
        @pointerup.stop
        @keydown.stop
        @keyup.stop
        @dblclick.stop.prevent
        @click.stop.prevent="$emit('download', $event)"
    >
        <Check v-if="state.outcome === 'success'" aria-hidden="true"/>
        <CircleAlert v-else-if="state.outcome === 'error'" aria-hidden="true"/>
        <Sparkles v-else aria-hidden="true"/>
    </Button>
    <span role="status" class="sr-only">{{ state.status }}</span>
</template>
