<script lang="ts">
    import * as Dialog from '@/components/ui/dialog';

    import CheckIcon from '@lucide/svelte/icons/check';
    import Loader2Icon from '@lucide/svelte/icons/loader-2';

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
    <Dialog.Content hideCloseButton escapeKeydownBehavior="ignore" interactOutsideBehavior="ignore">
        <div class="flex flex-col items-center gap-4 w-full h-full">

            <div class="flex items-center justify-between w-full">
                <div class="flex-shrink-0 flex items-center justify-start gap-2">
                    <div class="flex-shrink-0">
                        {#if isComplete}
                            <CheckIcon size={20} />
                        {:else}
                            <Loader2Icon size={20} class="animate-spin" />
                        {/if}
                    </div>
                    <p class="flex-grow">{title}</p>
                </div>

                {#if itemsTotal !== 0}
                    <div class="text-right gap-4">
                        <span>{itemsProcessed} / {itemsTotal}</span>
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
