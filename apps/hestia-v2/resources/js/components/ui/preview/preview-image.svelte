<script lang="ts">
    let { src, title }: { src: string; title: string } = $props();
</script>

<div class="flex items-center justify-center h-[calc(100vh-8rem)]">
    <img
        {src}
        alt={`Image of ${title}`}
        class="max-w-[calc(100vw-4rem)] max-h-full object-contain rounded-md"
        draggable="false"
    />
</div>

<!-- Fixed filename position at bottom -->
<div class="fixed bottom-6 left-0 right-0 flex justify-center px-8">
    <p class="truncate max-w-full">{title}</p>
</div>
