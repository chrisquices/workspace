<script setup lang="ts">
import type {CanvasCamera, CanvasMeasurementConfig, CanvasSerializedDocument} from 'workspace-packages/ui-engines/canvas';
import ZoneIndex from '@/pages/Zones/Index.vue';

// region --- Overworld Props --------------------------------------------------------------------------------------------------------------
type ZoneSettings = {gridSize: number; measurement: CanvasMeasurementConfig; camera?: CanvasCamera};

// endregion

const props = defineProps<{zones: {uid: string; name: string; document: CanvasSerializedDocument; settings: ZoneSettings}[]; canManageZones: boolean; newZoneUid: string}>();
</script>

<template>
    <ZoneIndex v-bind="props" />
</template>
