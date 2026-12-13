<script setup lang="ts">
import { Separator } from "workspace-packages/ui/separator";
import ActionDeleteCollection from "@/components/Actions/ActionDeleteCollection.vue";
import ActionMoveCollectionDown from "@/components/Actions/ActionMoveCollectionDown.vue";
import ActionMoveCollectionUp from "@/components/Actions/ActionMoveCollectionUp.vue";
import ActionNewFolder from "@/components/Actions/ActionNewFolder.vue";
import ActionRenameCollection from "@/components/Actions/ActionRenameCollection.vue";
import type { SpaceCollection } from "@/types/space";

const props = defineProps<{
    type: "dropdownMenuItem" | "contextMenuItem"
    collection: SpaceCollection
    index: number
    count: number
    moving: boolean
}>();

const emit = defineEmits<{
    "new-folder": []
    "rename": []
    "move": [direction: "up" | "down"]
    "delete": []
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
            title="Move Up"
            aria-label="Move Up"
            :tooltip="false"
            :disabled="props.index === 0 || props.moving"
            @trigger="emit('move', 'up')" />

        <!-- Separator -->
        <Separator orientation="vertical" class="data-[orientation=vertical]:h-4" />

        <!-- Move Down -->
        <ActionMoveCollectionDown
            ref="actionMoveCollectionDown"
            :key="`action-move-collection-down-${props.collection.uid}`"
            :type="props.type"
            title="Move Down"
            aria-label="Move Down"
            :tooltip="false"
            :disabled="props.index === props.count - 1 || props.moving"
            @trigger="emit('move', 'down')" />
    </div>

    <!-- New Folder -->
    <ActionNewFolder
        ref="actionNewFolder"
        :key="`action-new-folder-${props.collection.uid}`"
        :type="props.type"
        title="New Folder"
        aria-label="New Folder"
        :tooltip="false"
        @trigger="emit('new-folder')" />

    <!-- Rename Collection -->
    <ActionRenameCollection
        ref="actionRenameCollection"
        :key="`action-rename-collection-${props.collection.uid}`"
        :type="props.type"
        title="Rename Collection"
        aria-label="Rename Collection"
        :tooltip="false"
        @trigger="emit('rename')" />

    <!-- Delete Collection -->
    <ActionDeleteCollection
        ref="actionDeleteCollection"
        :key="`action-delete-collection-${props.collection.uid}`"
        :type="props.type"
        title="Delete Collection"
        aria-label="Delete Collection"
        :tooltip="false"
        :disabled="!props.collection.empty"
        @trigger="emit('delete')" />
</template>

<style></style>
