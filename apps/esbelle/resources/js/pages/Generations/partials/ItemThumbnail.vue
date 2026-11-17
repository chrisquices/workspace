<script setup lang="ts">
import { ImageOff } from "@lucide/vue";
import { ref } from "vue";
import { Spinner } from "workspace-packages/ui/spinner";
import type { Generation } from "@/types/generation";

const props = defineProps<{
    generation: Generation
}>();

// region --- Image Loading --------------------------------------------------------------------------------------------
const failedUrl = ref<string | null>(null);

function handleImageError(): void {
    failedUrl.value = props.generation.imageUrl;
}
// endregion

</script>

<template>
    <div class="flex size-full items-center justify-center overflow-hidden bg-surface-muted text-foreground-muted">
        <img
            v-if="props.generation.status === 'succeeded' && props.generation.imageUrl && !props.generation.imageExpired && failedUrl !== props.generation.imageUrl"
            :src="props.generation.imageUrl"
            :alt="props.generation.prompt"
            decoding="async"
            class="size-full object-cover"
            loading="lazy"
            @error="handleImageError">

        <div v-else-if="props.generation.status === 'pending' || props.generation.status === 'queued' || props.generation.status === 'processing'" class="flex flex-col items-center gap-3" role="status">
            <Spinner class="size-6" />
            <span class="text-sm capitalize">{{ props.generation.status }}</span>
        </div>

        <div v-else class="flex flex-col items-center gap-3 p-4 text-center">
            <ImageOff class="size-8" aria-hidden="true" />
            <span class="text-sm">{{ props.generation.status === 'failed' ? 'Generation failed' : 'Image unavailable' }}</span>
        </div>
    </div>
</template>

<style></style>
