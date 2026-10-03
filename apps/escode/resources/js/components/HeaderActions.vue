<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from 'workspace-packages/ui/utils';

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div :class="[cn('ml-auto flex shrink-0 items-center gap-1', props.class)]">
        <slot />
    </div>
</template>
