<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "workspace-packages/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div :class="cn('ms-auto flex shrink-0 items-center gap-2', props.class)" data-slot="bottom-bar-side-right">
        <slot />
    </div>
</template>

<style></style>
