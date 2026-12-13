<script setup lang="ts"></script>

<template>
    <div class="relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden" data-slot="preview-content">
        <div class="relative mx-6 flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl shadow-surface">
            <slot />
        </div>

        <slot name="metadata" />
    </div>
</template>

<style></style>
