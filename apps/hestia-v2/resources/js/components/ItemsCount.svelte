<script lang="ts">
    import { Badge } from '@/components/ui/badge';

    interface Props {
        count: number;
        selected?: number;
    }

    let { count, selected = 0 }: Props = $props();
</script>

<Badge variant="ghost" class="w-24">
    {#if selected > 0}
        <span><b>{selected}</b> of <b>{count}</b></span>
    {:else}
        <span><b>{count}</b> items</span>
    {/if}
</Badge>
