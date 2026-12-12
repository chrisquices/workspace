<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "workspace-packages/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div :class="cn('flex min-w-0 items-center gap-2', props.class)" data-slot="bottom-bar-side-left">
        <slot />
    </div>
</template>

<style></style>
