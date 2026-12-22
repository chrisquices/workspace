<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "../../utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <tr
        data-slot="table-row"
        :class="cn(
            'border-b border-border-faint transition-colors duration-0',
            'hover:bg-surface-muted/50 hover:bg-(image:--noise-texture) hover:bg-size-[180px_180px]',
            'data-[state=selected]:bg-surface-muted data-[state=selected]:bg-(image:--noise-texture) data-[state=selected]:bg-size-[180px_180px]',
            props.class,
        )"
    >
        <slot />
    </tr>
</template>
