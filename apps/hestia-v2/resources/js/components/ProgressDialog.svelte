<script lang="ts">
    void [CheckIcon, Dialog];

    import CheckIcon from '@lucide/svelte/icons/check';
    import Loader2Icon from '@lucide/svelte/icons/loader-2';
    import * as Dialog from '@/components/ui/dialog';

    let props = $props<{
        title: string;
        isOpen: boolean;
        itemsProcessed: number;
        itemsTotal: number;
        currentProgressPercentage: number;
    }>();

    let {
        title = '',
        itemsProcessed = 0,
        itemsTotal = 0,
        currentProgressPercentage = 0,
        isOpen
    } = $derived(props);

    let isComplete = $derived(currentProgressPercentage === 100);
</script>

<Dialog.Root bind:open={isOpen}>
    <Dialog.Content showCloseButton={false} escapeKeydownBehavior="ignore" interactOutsideBehavior="ignore" class="z-60 h-40 bg-ultra-card">
        <div class="flex flex-col items-center justify-center gap-4 w-full h-full">

            <div class="flex items-center w-full gap-6 {itemsTotal ? 'justify-between' : 'justify-center'}">
                <div class="shrink-0 flex items-center justify-start gap-2">
                    <div class="shrink-0">
                        {#if isComplete}
                            <CheckIcon size={20} />
                        {:else}
                            <Loader2Icon size={20} class="animate-spin" />
                        {/if}
                    </div>
                    <div class="grow flex items-center gap-4">
                        <span>{title}</span>
                        {#if itemsProcessed && itemsTotal}
                            <span>{itemsProcessed} / {itemsTotal}</span>
                        {/if}
                    </div>
                </div>

                {#if itemsTotal !== 0}
                    <div class="text-right gap-4">
                        <span>{itemsTotal > 0 ? currentProgressPercentage : 0}%</span>
                    </div>
                {/if}
            </div>

            {#if itemsTotal !== 0}
                <div class="relative rounded-full bg-primary/10 transition-all duration-300 overflow-hidden w-full h-8">
                    <div
                        class="absolute inset-0 transition-all duration-300 {isComplete ? 'bg-success' : 'bg-accent'}"
                        style="width: {itemsTotal > 0 ? currentProgressPercentage : 0}%"
                    ></div>
                </div>
            {/if}
        </div>
    </Dialog.Content>
</Dialog.Root>
