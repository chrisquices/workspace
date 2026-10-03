<script lang="ts">
    import type { Component } from 'svelte';
    import { cn } from '@/lib/utils';

    interface Props {
        size?: 'full' | 'table' | 'sidebar' | 'music-player';
        src?: string | null;
        alt?: string | null;
        backgroundIcon?: Component;
        aspectRatio?: 'aspect-square' | 'aspect-[3/4]' | 'aspect-[4/3]' | 'aspect-video';
        class?: string;
    }

    let { size = 'full', src, alt = '', backgroundIcon, aspectRatio = 'aspect-square', class: className = '' }: Props = $props();

    const sizeClasses = {
        full: {
            container: 'w-full',
            border: 'border',
            radius: 'rounded-2xl',
            icon: 44
        },
        'sidebar': {
            container: 'w-24 h-24',
            border: 'border',
            radius: 'rounded-xl',
            icon: 32
        },
        'music-player': {
            container: 'w-36 h-36',
            border: 'border',
            radius: 'rounded-xl',
            icon: 32
        },
        'table': {
            container: 'w-6 h-6',
            border: 'border-0',
            radius: 'rounded-xl',
            icon: 16
        },
    } as const;

    const s = $derived(sizeClasses[size]);
</script>

<div class={cn('flex items-center justify-center', size === 'full' ? 'w-full' : '', className)}>
    <div class={cn('relative flex-shrink-0 group', s.container, s.border, s.radius, 'border-border', size === 'full' ? aspectRatio : '')}>
        <div class={cn('absolute inset-0 bg-card/30 flex items-center justify-center', s.radius)}>
            {#if backgroundIcon}
                <svelte:component this={backgroundIcon} size={s.icon} class="text-text-muted" />
            {/if}
        </div>
        {#if src}
            <img
                {src}
                {alt}
                class={cn('absolute inset-0 w-full h-full object-cover duration-300 transition-all group-hover:scale-105', s.radius)}
            />
        {/if}
    </div>
</div>
