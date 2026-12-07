<script setup lang="ts">
import { cn } from "workspace-packages/ui/utils";
import type { FloatingActionBarProps } from "@/components/FloatingActionBar/types";

// region --- Floating Action Bar --------------------------------------------------------------------------------------
const props = defineProps<FloatingActionBarProps>();

defineSlots<{
    default?: () => unknown
}>();
// endregion

</script>

<template>
    <div :class="[cn('flex p-3 shrink-0 items-center gap-2 rounded-lg border border-border bg-surface text-foreground', props.class)]" data-slot="floating-action-bar" role="group">
        <slot />
    </div>
</template>

<style></style>
