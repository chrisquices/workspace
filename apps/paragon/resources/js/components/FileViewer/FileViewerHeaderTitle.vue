<script setup lang="ts">

const props = defineProps<{
    fileName?: String | null
}>();

</script>

<template>
    <h2 data-slot="file-viewer-header-title" class="col-start-2 row-start-1 min-w-0 text-center text-xs" :title="props.fileName" :aria-label="props?.fileName">
        <span class="block truncate">
            <template>{{ props.fileName ?? 'File Viewer' }}</template>
        </span>
    </h2>
</template>

<style></style>
