<script lang="ts">
    import type { Snippet } from 'svelte';
    import { cn } from '@/lib/utils';
    import * as Table from '@/components/ui/table';

    interface Props {
        mode: 'table' | 'grid-media' | 'grid-cards';
        itemSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
        children?: Snippet;
    }

    let { mode, itemSize = 'md', children }: Props = $props();

    const sizeMap: Record<string, string> = {
        xs: '96px',
        sm: '128px',
        md: '160px',
        lg: '200px',
        xl: '256px',
    };

    const minWidth = sizeMap[itemSize];
</script>

{#if mode === 'table'}
    <div class={cn()}>
        <Table.Root class="table-fixed">
            <Table.Body>
                {@render children?.()}
            </Table.Body>
        </Table.Root>
    </div>
{/if}

{#if mode === 'grid-media'}
    <div data-grid class="grid gap-4" style="grid-template-columns: repeat(auto-fill, minmax({minWidth}, 1fr))">
        {@render children?.()}
    </div>
{/if}

{#if mode === 'grid-cards'}
    <div data-grid class="grid gap-4" style="grid-template-columns: repeat(auto-fill, minmax({minWidth}, 1fr))">
        {@render children?.()}
    </div>
{/if}
