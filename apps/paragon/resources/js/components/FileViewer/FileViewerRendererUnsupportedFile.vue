<script setup lang="ts">
import { File } from "@lucide/vue";

const props = defineProps<{
    name: string;
    thumbnailUrl?: string | null;
}>();
</script>

<template>
    <img v-if="props.thumbnailUrl" data-slot="file-viewer-renderer-unsupported-file" :src="props.thumbnailUrl" :alt="props.name" class="max-h-full max-w-full object-contain">

    <div v-else data-slot="file-viewer-renderer-unsupported-file" class="flex flex-col items-center gap-3 p-4 text-center">
        <File class="size-10 text-foreground-muted" aria-hidden="true" />
        <p class="text-sm text-foreground-muted">This file type is unsupported.</p>
    </div>
</template>

<style></style>
