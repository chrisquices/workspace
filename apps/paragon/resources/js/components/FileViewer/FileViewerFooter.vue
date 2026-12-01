<template>
    <footer data-slot="file-viewer-footer" class="relative z-30 grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 h-header-height bg-topbar solid-surface noise-texture px-3 py-1.5">
        <div v-if="$slots.start || $slots.before" class="col-start-1 row-start-1 flex min-w-0 flex-wrap items-center justify-end gap-2">
            <div v-if="$slots.start" class="mr-auto min-w-control-height-sm flex-1">
                <slot name="start" />
            </div>

            <slot name="before" />
        </div>

        <div class="col-start-2 row-start-1 flex flex-wrap items-center justify-center gap-2">
            <slot />
        </div>

        <div v-if="$slots.after" class="col-start-3 row-start-1 flex min-w-0 flex-wrap items-center justify-start gap-2">
            <slot name="after" />
        </div>
    </footer>
</template>

<style></style>
