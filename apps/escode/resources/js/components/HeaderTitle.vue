<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { TruncateMiddle } from 'workspace-packages/ui/truncate-middle';
import { cn } from 'workspace-packages/ui/utils';

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>

    <!-- Window title -->
    <TruncateMiddle :class="[cn('text-sm', props.class)]"><slot /></TruncateMiddle>
</template>
