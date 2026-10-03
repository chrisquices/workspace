<script lang="ts">
    import { cn, type WithElementRef } from "@/lib/utils.js";
    import type { HTMLAttributes } from "svelte/elements";
    import { PlayIcon } from "lucide-svelte";
    import { FolderIcon } from "lucide-svelte";

    let {
        ref = $bindable(null),
        class: className,
        src,
        alt = '',
        isFolder = false,
        isVideo = false,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLImageElement>> & {
        src: string;
        alt?: string;
        isFolder?: boolean;
        isVideo?: boolean;
    } = $props();
</script>

{#if src}
    <img
        bind:this={ref}
        {src}
        {alt}
        class={cn(
            "absolute inset-0 w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05]",
            className
        )}
        {...restProps}
    />
{/if}

{#if isFolder}
    <div class="absolute inset-0 flex items-center justify-center z-20 bg-ultra-card/10 group-hover:bg-ultra-card/20 transition-colors duration-300">
        <div class="w-10 h-10 rounded-full bg-ultra-card/20 backdrop-blur-md flex items-center justify-center shadow-2xl transition-transform duration-300 group-hover:scale-110">
            <FolderIcon class="ml-0.5" />
        </div>
    </div>
{/if}

{#if isVideo}
    <div class="absolute inset-0 flex items-center justify-center z-20 bg-ultra-card/10 group-hover:bg-ultra-card/20 transition-colors duration-300">
        <div class="w-10 h-10 rounded-full bg-ultra-card/20 backdrop-blur-md flex items-center justify-center shadow-2xl transition-transform duration-300 group-hover:scale-110">
            <PlayIcon class="ml-0.5" />
        </div>
    </div>
{/if}
