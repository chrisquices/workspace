<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <p :class="cn('mt-3 font-mono text-xl leading-tight tracking-wide font-semibold text-foreground', props.class)">
        <slot />
    </p>
</template>
