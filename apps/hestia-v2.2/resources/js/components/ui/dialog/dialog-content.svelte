<script lang="ts">
    import { Dialog as DialogPrimitive } from "bits-ui";
    import DialogPortal from "./dialog-portal.svelte";
    import type { Snippet } from "svelte";
    import * as Dialog from "./index.js";
    import { cn, type WithoutChildrenOrChild } from "@/lib/utils.js";
    import type { ComponentProps } from "svelte";
    import { Button } from "@/components/ui/button/index.js";
    import XIcon from '@lucide/svelte/icons/x';
    import Loader2Icon from '@lucide/svelte/icons/loader-2';
    import { loading } from "@/lib/stores/loading.svelte";
    import { fade } from 'svelte/transition';

    let {
        ref = $bindable(null),
        class: className,
        portalProps,
        children,
        showCloseButton = true,
        withLoading = false,
        ...restProps
    }: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
        portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DialogPortal>>;
        children: Snippet;
        showCloseButton?: boolean;
        withLoading?: boolean;
    } = $props();
</script>

<DialogPortal {...portalProps}>
    <Dialog.Overlay />
    <DialogPrimitive.Content
        bind:ref
        data-slot="dialog-content"
        interactOutsideBehavior={loading.isLoading ? "ignore" : "close"}
        class={cn(
          "bg-popover border border-border max-h-[calc(100vh-10rem)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed start-[50%] top-[50%] z-50 flex flex-col w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] rounded-md duration-300 sm:max-w-lg px-6",
          className
       )}
        {...restProps}
    >
        {@render children?.()}

        {#if showCloseButton}
            <DialogPrimitive.Close data-slot="dialog-close">
                {#snippet child({ props })}
                    <Button variant="ghost" class="absolute top-4 right-4" size="icon-sm" {...props}>
                        <XIcon />
                        <span class="sr-only">Close</span>
                    </Button>
                {/snippet}
            </DialogPrimitive.Close>
        {/if}

        <!--{#if withLoading && loading.isLoading}-->
        <!--    <div transition:fade={{ duration: 200 }} data-slot="dialog-loading" class="absolute inset-0 rounded-md bg-black/80 z-10 select-none">-->
        <!--        <div class="flex items-center justify-center gap-2 animate-pulse h-full w-full">-->
        <!--            <Loader2Icon class="animate-spin size-4 text-foreground" />-->
        <!--            <p class="text-foreground font-medium">{loading.text}</p>-->
        <!--        </div>-->
        <!--    </div>-->
        <!--{/if}-->
    </DialogPrimitive.Content>
</DialogPortal>
