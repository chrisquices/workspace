<script lang="ts">
    interface Props {
        count: number;
        selected?: number;
    }

    let { count, selected = 0 }: Props = $props();
</script>

<div
    class="hidden lg:block absolute right-0 bottom-3 h-10 text-center rounded-l-lg z-10 transition-all duration-300 bg-sidebar/50 border-y border-l border-border/25"
>
    <div class="flex items-center px-4 h-full text-text-muted">
        {#if selected > 0}
            <p>
                Selected <b>{selected}</b> of <b>{count}</b>
            </p>
        {:else}
            <p>
                <b>{count}</b> items
            </p>
        {/if}
    </div>
</div>
