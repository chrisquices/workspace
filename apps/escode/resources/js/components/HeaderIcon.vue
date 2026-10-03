<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from 'workspace-packages/ui/utils';

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div
        :class="[
            cn(
                'flex size-6 shrink-0 items-center justify-center text-accent [&_svg:not([class*=\'size-\'])]:size-4',
                props.class,
            ),
        ]">
        <slot />
    </div>
</template>
