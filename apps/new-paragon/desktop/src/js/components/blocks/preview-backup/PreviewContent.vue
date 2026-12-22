<script setup lang="ts"></script>

<template>
    <div class="relative isolate mx-6 flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl shadow-surface" data-slot="preview-content">
        <div class="relative flex min-h-0 min-w-0 flex-1">
            <slot />
        </div>

        <div v-if="$slots.metadata" class="pointer-events-none absolute inset-0 z-20 flex flex-col items-end p-2 sm:p-3">
            <slot name="metadata" />
        </div>
    </div>
</template>

<style></style>
