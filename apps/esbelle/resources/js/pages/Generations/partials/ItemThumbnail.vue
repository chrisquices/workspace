<script setup lang="ts">
import { ImageOff } from "@lucide/vue";
import { ref } from "vue";
import { Badge } from "workspace-packages/ui/badge";
import { Spinner } from "workspace-packages/ui/spinner";
import type { Generation } from "@/types/generation";

const props = withDefaults(defineProps<{
    generation: Generation
    fit?: "cover" | "contain"
}>(), {
    fit: "cover",
});
const failedUrl = ref<string | null>(null);

const statusVariants = {
    pending: "secondary",
    queued: "warning",
    processing: "info",
    succeeded: "success",
    failed: "destructive",
} as const;

function handleImageError(): void {
    failedUrl.value = props.generation.imageUrl;
}

</script>

<template>
    <div class="relative isolate flex size-full items-center justify-center overflow-hidden bg-surface-muted text-foreground-muted">
        <template v-if="props.generation.status === 'succeeded' && props.generation.imageUrl && !props.generation.imageExpired && failedUrl !== props.generation.imageUrl">
            <img
                v-if="props.fit === 'contain'"
                :src="props.generation.imageUrl"
                alt=""
                aria-hidden="true"
                decoding="async"
                class="pointer-events-none absolute inset-0 size-full scale-130 object-cover blur-3xl"
                loading="lazy">
            <img
                :src="props.generation.imageUrl"
                :alt="props.generation.prompt"
                decoding="async"
                class="relative size-full"
                :class="props.fit === 'contain' ? 'object-contain' : 'object-cover'"
                loading="lazy"
                @error="handleImageError">
        </template>

        <div v-else-if="props.generation.status === 'pending' || props.generation.status === 'queued' || props.generation.status === 'processing'" class="flex flex-col items-center gap-3" role="status">
            <Spinner class="size-6" />
            <span class="text-sm capitalize">{{ props.generation.status }}</span>
        </div>

        <div v-else class="flex flex-col items-center gap-3 p-4 text-center">
            <ImageOff class="size-8" aria-hidden="true" />
            <span class="line-clamp-3 max-w-full break-words text-sm">{{ props.generation.status === 'failed' ? (props.generation.errorMessage || 'Generation failed') : 'Image unavailable' }}</span>
        </div>
        <Badge :variant="statusVariants[props.generation.status]" class="absolute top-4 left-4 z-10 capitalize" role="status">
            {{ props.generation.status }}
        </Badge>
    </div>
</template>

<style></style>
