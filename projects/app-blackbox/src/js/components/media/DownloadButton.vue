<script setup lang="ts">
import { Check, Sparkles, CircleAlert } from "@lucide/vue";
import { Button } from "lib-strata/ui/primitives/button";
import { shallowRef, watch } from "vue";
import DownloadErrorTooltip from "@components/media/DownloadErrorTooltip.vue";

const props = defineProps<{
    state: { processing: boolean, status: string, outcome: string }
    getTooltipTarget: () => HTMLElement
}>();

defineEmits<{ download: [event: MouseEvent] }>();

const tooltipTarget = shallowRef<HTMLElement>();

watch(
    function () { return (props.state.outcome); },
    function (outcome) {
        if (outcome === "error") {
            tooltipTarget.value = props.getTooltipTarget();
        }
    },
);
</script>

<template>

    <!-- Download -->
    <DownloadErrorTooltip
        ref="downloadErrorTooltip"
        key="download-error-tooltip"
        :message="state.outcome === 'error' ? state.status : undefined"
        :portal-target="tooltipTarget">

        <!-- Download -->
        <Button type="button" variant="primary" size="icon" class="media-download" :loading="state.processing" :title="state.outcome === 'error' ? '' : state.status" :aria-label="state.status" :aria-busy="state.processing" @click.stop.prevent="$emit('download', $event)" @dblclick.stop.prevent @keydown.stop @keyup.stop @pointerdown.stop @pointerup.stop>
            <Check v-if="state.outcome === 'success'" aria-hidden="true" />
            <CircleAlert v-else-if="state.outcome === 'error'" aria-hidden="true" />
            <Sparkles v-else aria-hidden="true" />
            <span class="sr-only">Download</span>
        </Button>
    </DownloadErrorTooltip>

    <span class="sr-only" role="status">{{ state.status }}</span>
</template>

<style></style>
