<template>
    <footer data-slot="viewer-footer" class="relative z-30 grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-t border-border bg-surface-muted/60 px-3 py-1.5">
        <div v-if="$slots.start" class="col-start-1 row-start-1 min-w-0">
            <slot name="start" />
        </div>

        <div class="col-start-2 row-start-1 flex flex-wrap items-center justify-center gap-2">
            <slot />
        </div>
    </footer>
</template>

<style></style>
