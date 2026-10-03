<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import { useStatCardContext } from './StatCardContext';

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const { variant } = useStatCardContext();
const variantClass = computed(() => (variant.value === 'highlight' ? 'text-primary' : 'text-foreground-subtle'));
// endregion
</script>

<template>
    <p :class="cn('mt-1 font-mono text-xs leading-tight font-semibold tracking-widest', variantClass, props.class)">
        <slot />
    </p>
</template>
