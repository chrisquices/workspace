<script setup lang="ts">
import { useSpaceActions } from "@/lib/file-actions";
import ActionCopy from "@/components/blocks/actions/ActionCopy.vue";
import { Separator } from "@/components/primitives/separator";
import ActionDeleteCollection from "@/components/blocks/actions/ActionDeleteCollection.vue";
import ActionMoveCollectionDown from "@/components/blocks/actions/ActionMoveCollectionDown.vue";
import ActionMoveCollectionUp from "@/components/blocks/actions/ActionMoveCollectionUp.vue";
import ActionNewFolder from "@/components/blocks/actions/ActionNewFolder.vue";
import ActionRenameCollection from "@/components/blocks/actions/ActionRenameCollection.vue";
import type { SpaceCollection } from "@/types/space";

const actions = useSpaceActions();

const props = defineProps<{
    type: "dropdownMenuItem" | "contextMenuItem"
    collection: SpaceCollection
    index: number
    count: number
    moving: boolean
}>();

const emit = defineEmits<{
    move: [direction: "up" | "down"]
}>();
</script>

<template>

    <!-- Move Collection -->
    <div class="grid grid-cols-[1fr_auto_auto] items-center whitespace-nowrap" role="group" aria-label="Move Collection">

        <!-- Move Up -->
        <ActionMoveCollectionUp
            ref="actionMoveCollectionUp"
            :key="`action-move-collection-up-${props.collection.uid}`"
            :type="props.type"
            :tooltip="false"
            :disabled="props.moving || props.index === 0"
            title="Move Up"
            aria-label="Move Up"
            @trigger="emit('move', 'up')" />

        <!-- Separator -->
        <Separator orientation="vertical" class="data-[orientation=vertical]:h-4" />

        <!-- Move Down -->
        <ActionMoveCollectionDown
            ref="actionMoveCollectionDown"
            :key="`action-move-collection-down-${props.collection.uid}`"
            :type="props.type"
            :tooltip="false"
            :disabled="props.moving || props.index === props.count - 1"
            title="Move Down"
            aria-label="Move Down"
            @trigger="emit('move', 'down')" />
    </div>

    <!-- New Folder -->
    <ActionNewFolder
        ref="actionNewFolder"
        :key="`action-new-folder-${props.collection.uid}`"
        :type="props.type"
        :tooltip="false"
        :disabled="actions.processing"
        title="New Folder"
        aria-label="New Folder"
        @trigger="actions.create(collection.uid)" />

    <!-- Copy -->
    <ActionCopy
        :type="props.type"
        :tooltip="false"
        :disabled="actions.processing"
        title="Copy"
        @trigger="actions.copy([collection.uid])" />

    <!-- Rename Collection -->
    <ActionRenameCollection
        ref="actionRenameCollection"
        :key="`action-rename-collection-${props.collection.uid}`"
        :type="props.type"
        :tooltip="false"
        :disabled="actions.processing"
        title="Rename Collection"
        aria-label="Rename Collection"
        @trigger="actions.rename(collection.uid)" />

    <!-- Delete Collection -->
    <ActionDeleteCollection
        ref="actionDeleteCollection"
        :key="`action-delete-collection-${props.collection.uid}`"
        :type="props.type"
        :tooltip="false"
        :disabled="actions.processing"
        title="Delete Collection"
        aria-label="Delete Collection"
        @trigger="actions.remove([collection.uid])" />
</template>

<style></style>
