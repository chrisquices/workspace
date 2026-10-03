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
const variantClass = computed(() => (variant.value === 'highlight' ? 'text-primary' : 'text-foreground-muted'));
// endregion
</script>

<template>
    <p :class="cn('mt-3 text-xs leading-tight tracking-wide', variantClass, props.class)">
        <slot />
    </p>
</template>
