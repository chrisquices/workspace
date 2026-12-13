<script setup lang="ts">
defineSlots<{ default: () => unknown }>();
</script>

<template>
    <TransitionGroup
        tag="div"
        name="floating-bars"
        data-slot="floating-action-bar-stack"
        class="pointer-events-none absolute left-0 right-2 bottom-header-height-sm z-20 mb-2 flex max-h-[calc(100%-var(--header-height-sm)-1rem)] flex-col items-end gap-2 *:pointer-events-auto [&>[data-slot=floating-action-bar]]:static *:mb-0 *:translate-none">
        <slot />
    </TransitionGroup>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
    :deep(.floating-bars-move),
    :deep(.floating-bars-enter-active),
    :deep(.floating-bars-leave-active) {
        transition: transform 50ms ease, opacity 50ms ease;
    }

    :deep(.floating-bars-enter-from),
    :deep(.floating-bars-leave-to) {
        opacity: 0;
        transform: translateY(12px);
    }

    :deep(.floating-bars-leave-active) {
        position: absolute;
        right: 0;
        bottom: 0;
        left: auto;
    }
}
</style>
