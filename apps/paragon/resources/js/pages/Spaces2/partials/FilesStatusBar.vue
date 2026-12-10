<script setup lang="ts">
import { Files } from "@lucide/vue";

const props = defineProps<{
    itemCount: number
}>();
</script>

<template>
    <footer class="grid h-header-height-sm shrink-0 grid-cols-2 items-center gap-2 border-t border-border px-4">
        <div class="flex min-w-0 items-center gap-2">
            <span class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs text-foreground-subtle">
                <Files aria-hidden="true" />
                {{ props.itemCount }} {{ props.itemCount === 1 ? 'item' : 'items' }}
            </span>

            <div class="scrollbar-none flex min-w-0 items-center gap-1 overflow-x-auto py-1">
                <slot name="filters" />
            </div>
        </div>

        <div class="scrollbar-none flex min-w-0 items-center overflow-x-auto py-1">
            <slot />
        </div>
    </footer>
</template>

<style></style>
