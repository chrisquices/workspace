<script setup lang="ts">
const props = defineProps<{
    fileName?: string | null
}>();
</script>

<template>
    <h2 class="col-start-2 row-start-1 min-w-0 text-center text-xs" data-slot="file-viewer-header-title" :title="props.fileName" :aria-label="props?.fileName">
        <span class="block truncate">
            <template>{{ props.fileName ?? 'File Viewer' }}</template>
        </span>
    </h2>
</template>

<style></style>
