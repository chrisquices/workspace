<script setup lang="ts">
import type { ViewerFile } from "@/components/Viewer/types";

const props = defineProps<{
    file?: ViewerFile | null
}>();

</script>

<template>
    <h2 data-slot="viewer-header-title" class="min-w-0 flex-1" :title="props.file?.name" :aria-label="props.file?.name">
        <span class="block truncate">
            <template v-if="props.file">{{ props.file.name }}</template>
            <slot v-else>File Viewer</slot>
        </span>
    </h2>
</template>

<style></style>
