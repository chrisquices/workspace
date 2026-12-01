<script setup lang="ts">
import { computed } from "vue";
import { MusicPlayer } from "workspace-packages/ui/music-player";
import type { AudioConfig } from "workspace-packages/ui-engines/audio";

const props = withDefaults(defineProps<{
    name: string;
    source: string;
    playerId: string;
    thumbnailUrl?: string | null;
    interactive?: boolean;
    autoplay?: boolean;
}>(), { interactive: true, autoplay: true });

const sources = computed(function () {
    return [{ src: props.source }];
});

const config = computed<Partial<AudioConfig>>(function () {
    return {
        audioId: props.playerId,
        playback: { autoplay: { enabled: props.autoplay } },
        persistSettings: { enabled: true },
        shortcuts: { enabled: props.interactive },
    };
});
</script>

<template>
    <div data-slot="viewer-renderer-audio" data-viewer-keyboard class="max-w-full max-h-full overflow-auto rounded-xl border border-border bg-surface-muted p-2 sm:p-5">
        <MusicPlayer
            :size="props.interactive ? 'square' : 'compact'"
            :title="props.name"
            :config="config"
            :sources="sources"
            :artwork="props.thumbnailUrl ? [{src: props.thumbnailUrl, type: 'image/webp'}] : []" />
    </div>
</template>

<style></style>
