<script setup lang="ts">
const props = defineProps<{
    fileName?: string | null
}>();
</script>

<template>
    <h2 class="col-start-2 row-start-1 min-w-0 text-center text-sm" data-slot="file-viewer-header-title" :title="props.fileName ?? undefined" :aria-label="props.fileName ?? undefined">
        <span class="block truncate">
            {{ props.fileName ?? 'File Viewer' }}
        </span>
    </h2>
</template>

<style></style>
