<script setup lang="ts"></script>

<template>
    <header class="grid min-w-0 shrink-0 h-header-height items-center gap-2 px-3 py-2 sm:gap-3 sm:px-6" data-slot="file-viewer-header">
        <slot />
    </header>
</template>

<style scoped>
[data-slot="file-viewer-header"] {
    --actions-width: calc(2 * var(--control-height-sm) + 2 * var(--spacing));
    grid-template-columns: var(--actions-width) minmax(0, 1fr) var(--actions-width);
}
</style>
