<script setup lang="ts">
import { computed } from "vue";
import { VideoPlayer } from "workspace-packages/ui/video-player";
import type { VideoConfig } from "workspace-packages/ui-engines/video";

const props = withDefaults(defineProps<{
    source: string
    playerId: string
    thumbnailUrl?: string | null
    interactive?: boolean
    autoplay?: boolean
}>(), {
    interactive: true,
    autoplay: true,
});

const sources = computed(function () {
    return [
        {
            src: props.source,
        },
    ];
});
const config = computed<Partial<VideoConfig>>(function () {
    return {
        persistSettings: {
            enabled: true,
        },
        playback: {
            autoplay: {
                enabled: props.autoplay,
            },
        },
        shortcuts: {
            enabled: props.interactive,
        },
    };
});
</script>

<template>
    <div class="relative isolate size-full min-h-0 min-w-0 overflow-hidden" data-slot="file-viewer-renderer-video" data-file-viewer-keyboard>
        <img
            v-if="props.thumbnailUrl"
            :src="props.thumbnailUrl"
            alt=""
            decoding="async"
            class="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-35 blur-2xl"
            draggable="false"
            aria-hidden="true">

        <!-- Video playback -->
        <VideoPlayer
            :sources="sources"
            :poster="props.thumbnailUrl ?? undefined"
            :player-id="props.playerId"
            class="aspect-auto h-full max-h-full [&_video]:object-contain"
            :class="{'bg-transparent solid-surface-none noise-texture-none [&:fullscreen]:bg-surface': props.thumbnailUrl}"
            :config="config" />
    </div>
</template>

<style></style>
