<script lang="ts">
    import { cn, type WithElementRef } from "@/lib/utils.js";
    import type { HTMLAttributes } from "svelte/elements";

    let {
        ref = $bindable(null),
        class: className,
        children,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLElement>> = $props();
</script>

<main
    bind:this={ref}
    data-slot="sidebar-inset"
    class={cn("bg-background rounded-xl m-4 p-4 md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:rounded-md md:peer-data-[variant=inset]:shadow-sm md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-2 relative flex w-full flex-1 flex-col overflow-hidden", className)}
    {...restProps}
>
    {@render children?.()}
</main>


<style>
    .bg-cube-pattern {
        position: absolute;
        inset: 0;
        z-index: 0;
        opacity: 0.1;
        pointer-events: none;

        --s: 256px;
        --color1: #191919;
        --color2: #131313;
        --color3: #0a0a0a;

        --_g: var(--color2) 0 120deg,#0000 0;
        background:
            conic-gradient(from -60deg at 50% calc(100%/3),var(--_g)),
            conic-gradient(from 120deg at 50% calc(200%/3),var(--_g)),
            conic-gradient(from  60deg at calc(200%/3),var(--color2) 60deg,var(--color1) 0 120deg,#0000 0),
            conic-gradient(from 180deg at calc(100%/3),var(--color3) 60deg,var(--_g)),
            linear-gradient(90deg,var(--color3) calc(100%/6),var(--color1) 0 50%,
            var(--color3) 0 calc(500%/6),var(--color1) 0);
        background-size: calc(1.732*var(--s)) var(--s);
    }
</style>
