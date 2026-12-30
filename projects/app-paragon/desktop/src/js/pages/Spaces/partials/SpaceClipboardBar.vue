<script setup lang="ts">
import { FloatingActionBar } from "@/components/blocks/floating-action-bar";
import ActionPasteHere from "@/components/blocks/actions/ActionPasteHere.vue";
import ActionMoveHere from "@/components/blocks/actions/ActionMoveHere.vue";
import ActionClearClipboard from "@/components/blocks/actions/ActionClearClipboard.vue";
import type { SpaceActions } from "@/types/space";

const props = defineProps<{
    clipboard: SpaceActions
    shortcuts: {
        paste: string | undefined
        move: string | undefined
    }
}>();
</script>

<template>
    <FloatingActionBar ref="floatingActionBar" key="floating-action-bar" aria-label="Clipboard">
        <span class="px-2 text-xs tabular-nums" role="status">{{ props.clipboard.count }} {{ props.clipboard.count === 1 ? 'item' : 'items' }} copied</span>
        <span v-if="clipboard.restriction" class="text-xs text-foreground-muted" role="status">{{ clipboard.restriction }}</span>

        <!-- Paste Here -->
        <ActionPasteHere
            ref="actionPasteHereClipboard"
            key="action-paste-here-clipboard"
            type="button"
            variant="secondary"
            size="sm"
            :shortcut="props.shortcuts.paste"
            :tooltip="false"
            :disabled="!props.clipboard.canPasteHere"
            title="Paste Here"
            @trigger="props.clipboard.pasteHere" />

        <!-- Move Here -->
        <ActionMoveHere
            ref="actionMoveHereClipboard"
            key="action-move-here-clipboard"
            type="button"
            variant="secondary"
            size="sm"
            :shortcut="props.shortcuts.move"
            :tooltip="false"
            :disabled="!props.clipboard.canMoveHere"
            title="Move Here"
            @trigger="props.clipboard.moveHere" />

        <!-- Clear Clipboard -->
        <ActionClearClipboard
            ref="actionClearClipboardFloating"
            key="action-clear-clipboard-floating"
            type="button"
            variant="ghost"
            size="sm"
            :tooltip="false"
            :disabled="props.clipboard.processing"
            title="Clear Clipboard"
            @trigger="props.clipboard.clear" />
    </FloatingActionBar>
</template>

<style></style>
