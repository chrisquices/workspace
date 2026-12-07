<script setup lang="ts">
import type { FileViewerItem } from "@/components/FileViewer/types";
import FileViewerRendererAudio from "@/components/FileViewer/FileViewerRendererAudio.vue";
import FileViewerRendererImage from "@/components/FileViewer/FileViewerRendererImage.vue";
import FileViewerRendererUnsupportedFile from "@/components/FileViewer/FileViewerRendererUnsupportedFile.vue";
import FileViewerRendererVideo from "@/components/FileViewer/FileViewerRendererVideo.vue";

const props = withDefaults(defineProps<{
    file: FileViewerItem
    source: string
    playerId: string
    interactive?: boolean
    autoplay?: boolean
    beforeControlsTarget?: HTMLElement | null
    afterControlsTarget?: HTMLElement | null
}>(), {
    interactive: true,
    autoplay: true,
});

const emit = defineEmits<{ backgroundClick: [] }>();
</script>

<template>
    <div class="relative flex size-full min-h-0 min-w-0 items-center justify-center overflow-hidden rounded-2xl border border-border" data-slot="file-viewer-renderer" @click.self="emit('backgroundClick')">
        <FileViewerRendererImage
            v-if="props.file.type === 'image'"
            :key="props.file.uid"
            :name="props.file.name"
            :source="props.source"
            :thumbnail-url="props.file.thumbnailUrl"
            :before-controls-target="props.beforeControlsTarget"
            :after-controls-target="props.afterControlsTarget"
            :interactive="props.interactive"
            @background-click="emit('backgroundClick')" />

        <FileViewerRendererVideo
            v-else-if="props.file.type === 'video'"
            :key="props.file.uid"
            :source="props.source"
            :thumbnail-url="props.file.thumbnailUrl"
            :player-id="props.playerId"
            :autoplay="props.autoplay"
            :interactive="props.interactive" />

        <FileViewerRendererAudio
            v-else-if="props.file.type === 'audio'"
            :key="props.file.uid"
            :uid="props.file.uid"
            :name="props.file.name"
            :source="props.source"
            :thumbnail-url="props.file.thumbnailUrl"
            :player-id="props.playerId"
            :autoplay="props.autoplay"
            :artist="props.file.artist"
            :interactive="props.interactive" />

        <FileViewerRendererUnsupportedFile v-else :name="props.file.name" :thumbnail-url="props.file.thumbnailUrl" />
    </div>
</template>

<style></style>
