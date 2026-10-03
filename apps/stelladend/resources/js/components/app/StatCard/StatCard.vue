<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { computed } from 'vue';
import { Card, CardContent } from 'escore-packages/ui/card';
import { cn } from '@/lib/utils';
import type { StatCardVariant } from './StatCardContext';
import { provideStatCardContext } from './StatCardContext';

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
interface Props {
    variant?: StatCardVariant;
    class?: HTMLAttributes['class'];
}

const props = withDefaults(defineProps<Props>(), {
    variant: 'default'
});

const variant = computed(() => props.variant);

provideStatCardContext({ variant });
// endregion
</script>

<template>

    <!-- Stat Card -->
    <Card
        :class="
            cn(
                variant === 'highlight' && 'border-primary/20 card-highlight text-primary',
                props.class,
            )
        "
    >
        <CardContent class="gap-0  text-center">
            <slot />
        </CardContent>
    </Card>
</template>
