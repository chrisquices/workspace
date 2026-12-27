<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { Caption } from "lib-strata/ui/primitives/caption";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>

    <!-- Section -->
    <Caption
        as="h2"
        variant="muted"
        :class="cn('min-w-0 flex-1', props.class)"
        data-slot="sidepanel-section-title">
        <span class="sr-only" aria-hidden="true">Section</span>
        <span v-if="$slots.default">
            <slot />
        </span>
    </Caption>
</template>

<style></style>
