<script lang="ts">
    import Upload from '@lucide/svelte/icons/upload';

    let props = $props<{
        visible: boolean;
    }>();
</script>

{#if props.visible}
    <div
        class="backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/1 transition-all duration-300"
    >
        <!-- Drop Zone -->
        <div class="absolute inset-0 flex flex-col gap-8 items-center justify-center">
            <Upload size={44} />

            <div>Drop to Upload</div>
        </div>
    </div>
{/if}
