<script lang="ts">
    import { Command as CommandPrimitive, useId } from "bits-ui";
    import { cn } from '@/lib/utils';

    let {
        ref = $bindable(null),
        class: className,
        children,
        heading,
        value,
        ...restProps
    }: CommandPrimitive.GroupProps & {
        heading?: string;
    } = $props();
</script>

<CommandPrimitive.Group
        bind:ref
        data-slot="command-group"
        class={cn("text-text overflow-hidden p-1", className)}
        value={value ?? heading ?? `----${useId()}`}
        {...restProps}
>
    {#if heading}
        <CommandPrimitive.GroupHeading
                class="text-text-muted px-2 py-1.5 text-xs font-medium"
        >
            {heading}
        </CommandPrimitive.GroupHeading>
    {/if}
    <CommandPrimitive.GroupItems {children} class="[&_[data-command-item]]:mb-1" />
</CommandPrimitive.Group>
