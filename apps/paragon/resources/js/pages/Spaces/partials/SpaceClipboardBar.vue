<script setup lang="ts">
import { FloatingActionBar } from "@/components/FloatingActionBar";
import ActionPaste from "@/pages/Spaces/partials/ActionPaste.vue";
import ActionMoveHere from "@/pages/Spaces/partials/ActionMoveHere.vue";
import ActionClearClipboard from "@/pages/Spaces/partials/ActionClearClipboard.vue";

const props = defineProps<{
    count: number
    canPaste: boolean
    processing: boolean
}>();

const emit = defineEmits<{
    paste: []
    move: []
    clear: []
}>();
</script>

<template>
    <FloatingActionBar ref="floatingActionBar" key="floating-action-bar" aria-label="Clipboard">
        <span class="px-2 text-xs tabular-nums" role="status">{{ props.count }} {{ props.count === 1 ? 'item' : 'items' }} copied</span>

        <!-- Paste here -->
        <ActionPaste
            ref="actionPasteClipboard"
            key="action-paste-clipboard"
            type="button"
            variant="secondary"
            size="sm"
            title="Paste here"
            :tooltip="false"
            :disabled="!props.canPaste"
            @trigger="emit('paste')" />

        <!-- Move here -->
        <ActionMoveHere
            ref="actionMoveHereClipboard"
            key="action-move-here-clipboard"
            type="button"
            variant="secondary"
            size="sm"
            title="Move here"
            :tooltip="false"
            :disabled="!props.canPaste"
            @trigger="emit('move')" />

        <!-- Clear clipboard -->
        <ActionClearClipboard
            ref="actionClearClipboardFloating"
            key="action-clear-clipboard-floating"
            type="button"
            variant="ghost"
            size="sm"
            title="Clear clipboard"
            :tooltip="false"
            :disabled="props.processing"
            @trigger="emit('clear')" />
    </FloatingActionBar>
</template>

<style></style>
