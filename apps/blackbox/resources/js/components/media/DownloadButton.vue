<script setup lang="ts">
import {Check, Sparkles, CircleAlert} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {shallowRef, watch} from 'vue';
import DownloadErrorTooltip from './DownloadErrorTooltip.vue';

const props = defineProps<{
    state: {processing: boolean; status: string; outcome: string};
    getTooltipTarget: () => HTMLElement;
}>();
defineEmits<{download: [event: MouseEvent]}>();

const tooltipTarget = shallowRef<HTMLElement>();
watch(() => props.state.outcome, outcome => {
    if (outcome === 'error') tooltipTarget.value = props.getTooltipTarget();
});
</script>

<template>

    <!-- Download -->
    <DownloadErrorTooltip :message="state.outcome === 'error' ? state.status : undefined" :portal-target="tooltipTarget">
      <Button
        type="button"
        variant="primary"
        size="icon"
        class="media-download"
        :loading="state.processing"
        :title="state.outcome === 'error' ? '' : state.status"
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
    </DownloadErrorTooltip>
    <span role="status" class="sr-only">{{ state.status }}</span>
</template>
