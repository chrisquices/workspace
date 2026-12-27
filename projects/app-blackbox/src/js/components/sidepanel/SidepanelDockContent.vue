<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div :class="cn('max-h-[42vh] space-y-6 overflow-y-auto px-4 pb-5', props.class)" data-slot="sidepanel-dock-content">
        <slot />
    </div>
</template>

<style></style>
