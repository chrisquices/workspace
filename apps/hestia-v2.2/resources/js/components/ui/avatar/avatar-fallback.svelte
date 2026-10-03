<script lang="ts">
    import { Avatar as AvatarPrimitive } from "bits-ui";
    import { cn } from "@/lib/utils.js";
    import { getContext } from 'svelte';

    let {
        ref = $bindable(null),
        class: className,
        ...restProps
    }: AvatarPrimitive.FallbackProps = $props();

    const mini = getContext<boolean>('avatar-mini');
</script>

<AvatarPrimitive.Fallback
    bind:ref
    data-slot="avatar-fallback"
    class={cn(
        "text-muted aspect-square flex size-full items-center justify-center group-data-[size=sm]/avatar:p-1.5",
        mini ? "rounded-sm" : "rounded-md",
        className
    )}
    {...restProps}
/>
