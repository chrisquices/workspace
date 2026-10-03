<script lang="ts">
    import { Command as CommandPrimitive } from "bits-ui";
    import SearchIcon from "@lucide/svelte/icons/search";
    import { cn } from '@/lib/utils';

    let {
        ref = $bindable(null),
        class: className,
        value = $bindable(""),
        ...restProps
    }: CommandPrimitive.InputProps = $props();

    let isFocused = $state(false);
</script>

<div class="flex h-10 gap-2 items-center ps-3 pe-8" data-slot="command-input-wrapper">
    <SearchIcon class="size-4 shrink-0 {isFocused && value.length > 0 ? 'text-text' : 'text-text-muted'}" />
    <CommandPrimitive.Input
            data-slot="command-input"
            class={cn(
          "text-text placeholder:text-text-muted flex h-10 w-full rounded-xl bg-transparent py-3 text-xs outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
          className
       )}
            bind:ref
            onfocus={() => isFocused = true}
            onblur={() => isFocused = false}
            {...restProps}
            bind:value
    />
</div>
