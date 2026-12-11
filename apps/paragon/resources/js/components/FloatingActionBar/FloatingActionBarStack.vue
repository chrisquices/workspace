<script setup lang="ts">
defineSlots<{ default: () => unknown }>();
</script>

<template>
    <div data-slot="floating-action-bar-stack" class="pointer-events-none absolute left-0 right-2 bottom-header-height-sm z-20 mb-2 flex flex-col items-end gap-2 *:pointer-events-auto *:static *:mb-0 *:translate-none">
        <slot />
    </div>
</template>
