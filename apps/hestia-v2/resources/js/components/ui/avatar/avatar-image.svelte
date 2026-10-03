<script lang="ts">
    import { Avatar as AvatarPrimitive } from "bits-ui";
    import { cn } from "@/lib/utils.js";
    import { getContext } from 'svelte';

    let {
        ref = $bindable(null),
        class: className,
        ...restProps
    }: AvatarPrimitive.ImageProps = $props();

    const mini = getContext<boolean>('avatar-mini');
</script>

<AvatarPrimitive.Image
    bind:ref
    data-slot="avatar-image"
    class={cn(
        "aspect-square size-full object-cover",
        mini ? "rounded-sm" : "rounded-md",
        className
    )}
    {...restProps}
/>
