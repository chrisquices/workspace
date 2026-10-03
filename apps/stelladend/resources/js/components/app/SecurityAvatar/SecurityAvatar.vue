<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { Avatar, AvatarFallback, AvatarImage } from 'escore-packages/ui/avatar';
import { Caption } from 'escore-packages/ui/caption';
import { cn } from '@/lib/utils';

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
interface Props {
    class?: HTMLAttributes['class'];
    src?: string;
    ticker: string;
    name?: string;
    showLabel?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
    showLabel: true
});

defineOptions({
    inheritAttrs: false
});

// endregion
</script>

<template>
    <div v-bind="$attrs" class="flex min-w-0 items-center gap-3">
        <Avatar :class="cn('size-8 shrink-0 rounded-sm', props.class)">
            <AvatarImage v-if="src" :src="src" :alt="name ?? ticker" />
            <AvatarFallback class="font-bold text-foreground-muted text-2xs tracking-tighter">{{ ticker }}</AvatarFallback>
        </Avatar>

        <div v-if="showLabel" class="min-w-0 flex-1">
            <p class="truncate text-sm font-bold">{{ ticker }}</p>
            <Caption v-if="name" class="block truncate">{{ name }}</Caption>
        </div>
    </div>
</template>
