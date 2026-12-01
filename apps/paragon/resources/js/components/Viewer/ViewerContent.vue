<template>
    <div data-slot="viewer-content" class="relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden">
        <div class="relative flex min-h-0 min-w-0 flex-1">
            <slot />
        </div>

        <div v-if="$slots.metadata" class="pointer-events-none absolute inset-y-0 right-0 z-20 flex w-full max-w-72 flex-col items-end p-2 sm:p-3">
            <slot name="metadata" />
        </div>
    </div>
</template>

<style></style>
