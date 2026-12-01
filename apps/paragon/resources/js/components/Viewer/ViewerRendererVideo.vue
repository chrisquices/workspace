<script setup lang="ts">
import { computed } from "vue";
import { VideoPlayer } from "workspace-packages/ui/video-player";
import type { VideoConfig } from "workspace-packages/ui-engines/video";

const props = withDefaults(defineProps<{
    source: string;
    playerId: string;
    thumbnailUrl?: string | null;
    interactive?: boolean;
    autoplay?: boolean;
}>(), { interactive: true, autoplay: true });

const sources = computed(function () {
    return [{ src: props.source }];
});

const config = computed<Partial<VideoConfig>>(function () {
    return {
        persistSettings: { enabled: true },
        playback: { autoplay: { enabled: props.autoplay } },
        shortcuts: { enabled: props.interactive },
    };
});
</script>

<template>
    <div data-slot="viewer-renderer-video" data-viewer-keyboard class="size-full min-h-0 min-w-0">
        <VideoPlayer
            :player-id="props.playerId"
            class="aspect-auto h-full max-h-full [&_video]:object-contain"
            :config="config"
            :sources="sources"
            :poster="props.thumbnailUrl ?? undefined" />
    </div>
</template>

<style></style>
