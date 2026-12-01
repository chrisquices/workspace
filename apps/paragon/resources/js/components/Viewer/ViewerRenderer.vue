<script setup lang="ts">
import type { ViewerFile } from "@/components/Viewer/types";
import ViewerRendererAudio from "@/components/Viewer/ViewerRendererAudio.vue";
import ViewerRendererImage from "@/components/Viewer/ViewerRendererImage.vue";
import ViewerRendererUnsupportedFile from "@/components/Viewer/ViewerRendererUnsupportedFile.vue";
import ViewerRendererVideo from "@/components/Viewer/ViewerRendererVideo.vue";

const props = withDefaults(defineProps<{
    file: ViewerFile;
    source: string;
    playerId: string;
    interactive?: boolean;
    autoplay?: boolean;
    beforeControlsTarget?: HTMLElement | null;
    afterControlsTarget?: HTMLElement | null;
}>(), { interactive: true, autoplay: true });
const emit = defineEmits<{ backgroundClick: [] }>();
</script>

<template>
    <div data-slot="viewer-renderer" class="relative flex size-full min-h-0 min-w-0 items-center justify-center" @click.self="emit('backgroundClick')">
        <ViewerRendererImage
            v-if="props.file.type === 'image'"
            :key="props.file.uid"
            :name="props.file.name"
            :source="props.source"
            :thumbnail-url="props.file.thumbnailUrl"
            :interactive="props.interactive"
            :before-controls-target="props.beforeControlsTarget"
            :after-controls-target="props.afterControlsTarget"
            @background-click="emit('backgroundClick')" />

        <ViewerRendererVideo
            v-else-if="props.file.type === 'video'"
            :key="props.file.uid"
            :source="props.source"
            :player-id="props.playerId"
            :thumbnail-url="props.file.thumbnailUrl"
            :interactive="props.interactive"
            :autoplay="props.autoplay" />

        <ViewerRendererAudio
            v-else-if="props.file.type === 'audio'"
            :key="props.file.uid"
            :name="props.file.name"
            :source="props.source"
            :player-id="props.playerId"
            :thumbnail-url="props.file.thumbnailUrl"
            :interactive="props.interactive"
            :autoplay="props.autoplay" />

        <ViewerRendererUnsupportedFile v-else :name="props.file.name" :thumbnail-url="props.file.thumbnailUrl" />
    </div>
</template>

<style></style>
