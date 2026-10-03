<script lang="ts">
    import * as Empty from '@/components/ui/empty';

    let { icon, title, description } = $props();
</script>

<div class="h-full flex pb-24">
    <Empty.Root>
        <Empty.Header>
            <Empty.Media>
                {#if icon}
                    <svelte:component this={icon} size={40} />
                {/if}
            </Empty.Media>
            <Empty.Title>{title}</Empty.Title>
            <Empty.Description>{description}</Empty.Description>
        </Empty.Header>
    </Empty.Root>
</div>
