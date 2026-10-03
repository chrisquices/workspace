<script lang="ts">
    import { Avatar as AvatarPrimitive } from "bits-ui";
    import { cn } from "@/lib/utils.js";
    import { setContext } from 'svelte';

    let {
        ref = $bindable(null),
        loadingStatus = $bindable("loading"),
        size = "default",
        mini = false,
        class: className,
        ...restProps
    }: AvatarPrimitive.RootProps & {
        size?: "default" | "sm" | "lg";
        mini?: boolean;
    } = $props();

    setContext('avatar-mini', mini);
</script>

<AvatarPrimitive.Root
    bind:ref
    bind:loadingStatus
    data-slot="avatar"
    data-size={size}
    class={cn(
        "size-8 border-border border data-[size=lg]:size-8 data-[size=sm]:size-4 after:border-border group/avatar relative flex shrink-0 select-none after:absolute after:inset-0 after:border after:mix-blend-darken",
        mini ? "rounded-sm after:rounded-sm" : "rounded-md after:rounded-md",
        className
    )}
    {...restProps}
/>
