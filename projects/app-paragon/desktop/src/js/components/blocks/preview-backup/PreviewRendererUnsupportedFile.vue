<script setup lang="ts">
import { File } from "@lucide/vue";
import { ref } from "vue";

const props = defineProps<{
    name: string
    thumbnailUrl?: string | null
}>();

const failedThumbnail = ref<string>();
</script>

<template>
    <img
        v-if="props.thumbnailUrl && props.thumbnailUrl !== failedThumbnail"
        :key="props.thumbnailUrl"
        :src="props.thumbnailUrl"
        :alt="props.name"
        class="max-h-full max-w-full object-contain"
        data-slot="preview-renderer-unsupported-file"
        @error="failedThumbnail = props.thumbnailUrl">

    <div v-else class="flex flex-col items-center gap-3 p-4 text-center" data-slot="preview-renderer-unsupported-file">
        <File class="size-10 text-foreground-muted" aria-hidden="true" />
        <p class="text-sm text-foreground-muted">This file type is unsupported.</p>
    </div>
</template>

<style></style>
