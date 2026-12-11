<script setup lang="ts">
import { cn } from "workspace-packages/ui/utils";
import type { HTMLAttributes } from "vue";

// region --- Floating Action Bar --------------------------------------------------------------------------------------
const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();

defineSlots<{
    default?: () => unknown
}>();
// endregion

</script>

<template>
    <div
        data-slot="floating-action-bar"
        role="group"
        :class="cn(
            'absolute bottom-header-height-sm left-1/2 z-20 mb-2 w-max max-w-full -translate-x-1/2',
            'flex shrink-0 flex-wrap items-center justify-center gap-2 rounded-lg border border-border bg-surface p-4 text-foreground shadow-lg',
            props.class,
        )">
        <slot />
    </div>
</template>

<style></style>
