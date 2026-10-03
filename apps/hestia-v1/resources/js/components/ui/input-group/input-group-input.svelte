<script lang="ts">
    import type { ComponentProps } from "svelte";

    import { Input } from "@/components/ui/input/index.js";
    import { cn } from '@/lib/utils';

    type Props = Omit<ComponentProps<typeof Input>, 'size'> & {
        size?: "default" | "sm" | "xs";
    };

    let {
        ref = $bindable(null),
        value = $bindable(),
        size,
        class: className,
        ...props
    }: Props = $props();
</script>

<Input
        bind:ref
        data-slot="input-group-control"
        class={cn(
       "flex-1 border-0 shadow-none focus-visible:ring-0 !bg-transparent",
       className
    )}
        {size}
        bind:value
        {...props}
/>
