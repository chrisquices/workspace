<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { computed } from 'vue';
import { Caption } from 'escore-packages/ui/caption';
import { cn } from '@/lib/utils';
import { useStatCardContext } from './StatCardContext';

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const { variant } = useStatCardContext();
const captionVariant = computed(() => (variant.value === 'highlight' ? 'inherit' : 'muted'));
// endregion
</script>

<template>

    <!-- Stat Card Label -->
    <Caption as="p" :variant="captionVariant" :class="cn(props.class)" class="flex items-center justify-center">
        <slot />
    </Caption>
</template>
