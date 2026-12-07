<script setup lang="ts"></script>

<template>
    <div class="relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden mx-6 rounded-2xl shadow-surface" data-slot="file-viewer-content">
        <div class="relative flex min-h-0 min-w-0 flex-1">
            <slot />
        </div>

        <div v-if="$slots.metadata" class="pointer-events-none absolute inset-0 z-20 p-2 sm:p-3">
            <slot name="metadata" />
        </div>
    </div>
</template>

<style></style>
