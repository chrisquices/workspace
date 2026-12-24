<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { Caption } from "#ui/primitives/caption/index.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <Caption
        data-slot="dropdown-menu-shortcut"
        variant="muted"
        class="ml-auto normal-case text-xs"
        :class="props.class"
    >
        <slot />
    </Caption>
</template>
