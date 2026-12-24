<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "#ui/utils.js";
import { Input } from "#ui/primitives/input/index.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <Input
        data-slot="sidebar-input"
        data-sidebar="input"
        :class="cn(
            'bg-background h-control-height w-full shadow-none',
            props.class,
        )"
    >
        <slot />
    </Input>
</template>
