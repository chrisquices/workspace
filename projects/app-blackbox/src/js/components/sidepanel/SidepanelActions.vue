<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div
        :class="cn(
            'flex shrink-0 items-center justify-end gap-2',
            props.class,
        )"
        data-slot="sidepanel-actions">
        <slot />
    </div>
</template>

<style></style>
