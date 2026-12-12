<script setup lang="ts">
import type { ParagonClipboard } from "@/lib/paragon";
import { FloatingActionBar } from "@/components/FloatingActionBar";
import ActionPasteHere from "@/components/Actions/ActionPasteHere.vue";
import ActionMoveHere from "@/components/Actions/ActionMoveHere.vue";
import ActionClearClipboard from "@/components/Actions/ActionClearClipboard.vue";

const props = defineProps<{
    clipboard: ParagonClipboard
    shortcuts: {
        paste: string | undefined
        move: string | undefined
    }
}>();
</script>

<template>
    <FloatingActionBar ref="floatingActionBar" key="floating-action-bar" aria-label="Clipboard">
        <span class="px-2 text-xs tabular-nums" role="status">{{ props.clipboard.count }} {{ props.clipboard.count === 1 ? 'item' : 'items' }} copied</span>

        <!-- Paste here -->
        <ActionPasteHere
            ref="actionPasteHereClipboard"
            key="action-paste-here-clipboard"
            type="button"
            variant="secondary"
            size="sm"
            title="Paste here"
            :shortcut="props.shortcuts.paste"
            :tooltip="false"
            :disabled="!props.clipboard.canPasteHere"
            @trigger="props.clipboard.pasteHere" />

        <!-- Move here -->
        <ActionMoveHere
            ref="actionMoveHereClipboard"
            key="action-move-here-clipboard"
            type="button"
            variant="secondary"
            size="sm"
            title="Move here"
            :shortcut="props.shortcuts.move"
            :tooltip="false"
            :disabled="!props.clipboard.canPasteHere"
            @trigger="props.clipboard.moveHere" />

        <!-- Clear clipboard -->
        <ActionClearClipboard
            ref="actionClearClipboardFloating"
            key="action-clear-clipboard-floating"
            type="button"
            variant="ghost"
            size="sm"
            title="Clear clipboard"
            :tooltip="false"
            :disabled="props.clipboard.processing"
            @trigger="props.clipboard.clear" />
    </FloatingActionBar>
</template>

<style></style>
