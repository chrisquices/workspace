<script setup lang="ts">
import { Clipboard, X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Kbd } from "workspace-packages/ui/kbd";

const props = defineProps<{
    count: number;
    processing: boolean;
    disabled: boolean;
    mac: boolean;
}>();

const emit = defineEmits<{
    paste: [];
    move: [];
    clear: [];
}>();
</script>

<template>
    <div class="flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg" role="group" aria-label="Paragon Clipboard" :aria-busy="props.processing">
        <Clipboard class="size-4 shrink-0" />
        <span class="px-2 text-xs font-medium" role="status">{{ props.count }} {{ props.count === 1 ? 'item' : 'items' }} in Paragon Clipboard</span>

        <!-- Paste -->
        <Button type="button" variant="ghost" size="sm" :disabled="props.disabled || props.processing" @click="emit('paste')">
            <span class="sr-only">Paste</span>
            <span class="inline-flex items-center gap-2">Paste {{ props.count }} {{ props.count === 1 ? 'item' : 'items' }} <Kbd>{{ props.mac ? '⌘V' : 'Ctrl+V' }}</Kbd></span>
        </Button>

        <!-- Move here -->
        <Button type="button" variant="ghost" size="sm" :disabled="props.disabled || props.processing" @click="emit('move')">
            <span class="sr-only">Move here</span>
            <span class="inline-flex items-center gap-2">Move {{ props.count }} {{ props.count === 1 ? 'item' : 'items' }} here <Kbd>{{ props.mac ? '⌥⌘V' : 'Ctrl+Alt+V' }}</Kbd></span>
        </Button>

        <!-- Clear clipboard -->
        <Button type="button" variant="ghost" size="icon-sm" :disabled="props.processing" title="Clear clipboard" aria-label="Clear clipboard" @click="emit('clear')">
            <X />
            <span class="sr-only">Clear clipboard</span>
        </Button>
    </div>
</template>
