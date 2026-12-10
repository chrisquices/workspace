<script setup lang="ts">
import { X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Kbd } from "workspace-packages/ui/kbd";

const props = defineProps<{
    count: number
    processing: boolean
    disabled: boolean
    mac: boolean
}>();

const emit = defineEmits<{
    paste: []
    move: []
    clear: []
}>();
</script>

<template>
    <div class="flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg" role="group" aria-label="clipboard" :aria-busy="props.processing">
        <span class="px-2 text-xs font-medium" role="status">{{ props.count }} {{ props.count === 1 ? 'item' : 'items' }} in clipboard</span>

        <!-- Paste here -->
        <Button type="button" variant="secondary" size="sm" :disabled="props.disabled || props.processing" @click.exact="emit('paste')">
            <span class="sr-only">Paste here</span>
            <span class="inline-flex items-center gap-2">
                Paste {{ props.count }} {{ props.count === 1 ? 'item' : 'items' }} here
                <Kbd>{{ props.mac ? '⌘V' : 'Ctrl+V' }}</Kbd>
            </span>
        </Button>

        <!-- Move here -->
        <Button type="button" variant="secondary" size="sm" :disabled="props.disabled || props.processing" @click.exact="emit('move')">
            <span class="sr-only">Move here</span>
            <span class="inline-flex items-center gap-2">
                Move {{ props.count }} {{ props.count === 1 ? 'item' : 'items' }} here
                <Kbd>{{ props.mac ? '⌥⌘V' : 'Ctrl+Alt+V' }}</Kbd>
            </span>
        </Button>

        <!-- Clear clipboard -->
        <Button type="button" variant="ghost" size="icon-sm" :disabled="props.processing" title="Clear clipboard" aria-label="Clear clipboard" @click.exact="emit('clear')">
            <X />
            <span class="sr-only">Clear clipboard</span>
        </Button>
    </div>
</template>

<style></style>
