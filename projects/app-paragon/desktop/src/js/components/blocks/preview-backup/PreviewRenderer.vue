<script setup lang="ts">
import type { PreviewItem } from "@/components/blocks/preview/types";
import PreviewRendererAudio from "@/components/blocks/preview/PreviewRendererAudio.vue";
import PreviewRendererImage from "@/components/blocks/preview/PreviewRendererImage.vue";
import PreviewRendererUnsupportedFile from "@/components/blocks/preview/PreviewRendererUnsupportedFile.vue";
import PreviewRendererVideo from "@/components/blocks/preview/PreviewRendererVideo.vue";

const props = defineProps<{
    file: PreviewItem
    source: string
    playerId: string
    interactive: boolean
    autoplay: boolean
    beforeControlsTarget?: HTMLElement | null
    afterControlsTarget?: HTMLElement | null
}>();

const emit = defineEmits<{ backgroundClick: [] }>();
</script>

<template>
    <div class="relative flex size-full min-h-0 min-w-0 items-center justify-center overflow-hidden rounded-2xl border border-border" data-slot="preview-renderer" @click.self="emit('backgroundClick')">
        <PreviewRendererImage
            v-if="props.file.type === 'image'"
            :key="props.file.uid"
            :name="props.file.name"
            :source="props.source"
            :thumbnail-url="props.file.thumbnailUrl"
            :before-controls-target="props.beforeControlsTarget"
            :after-controls-target="props.afterControlsTarget"
            :interactive="props.interactive"
            @background-click="emit('backgroundClick')" />

        <PreviewRendererVideo
            v-else-if="props.file.type === 'video'"
            :key="props.file.uid"
            :source="props.source"
            :thumbnail-url="props.file.thumbnailUrl"
            :player-id="props.playerId"
            :autoplay="props.autoplay"
            :interactive="props.interactive" />

        <PreviewRendererAudio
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

        <PreviewRendererUnsupportedFile
            v-else
            :key="props.file.uid"
            :name="props.file.name"
            :thumbnail-url="props.file.thumbnailUrl" />
    </div>
</template>

<style></style>
