<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "../../utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div
        data-slot="sidebar-header"
        data-sidebar="header"
        :class="cn('flex items-center gap-2 justify-between h-header-height px-4 font-medium tracking-wide [&_svg]:size-4 [&_svg]:shrink-0', props.class)"
    >
        <slot />
    </div>
</template>
