<script setup lang="ts">
import { reactive } from "vue";
import type { ParagonClipboard } from "@/lib/paragon";
import { useSpaceItems } from "@/pages/Spaces/space-grid";
import ItemsGrid from "@/pages/Spaces/partials/ItemsGrid.vue";
import ItemsTable from "@/pages/Spaces/partials/ItemsTable.vue";
import type { LocalPreferences } from "@/types/local-preferences";
import type { SpaceItem, SpaceItemEvents } from "@/types/space";

const props = defineProps<{
    mode: LocalPreferences["space.view-mode"]
    items: SpaceItem[]
    size: number
    clipboard: ParagonClipboard | null
    isTrash: boolean
    hoveredFolderUid?: string
    moveFolderUid?: string
    sortBy?: string
    sortDirection?: "asc" | "desc"
}>();

const emit = defineEmits<SpaceItemEvents>();

const view = reactive(useSpaceItems(props, emit));

defineExpose({
    cards: view.cards,
});
</script>

<template>
    <div ref="itemsRoot" class="relative flex flex-1 flex-col select-none outline-none" v-bind="view.cards.rootAttrs">

        <!-- Grid view -->
        <ItemsGrid
            v-if="props.mode === 'grid'"
            ref="itemsGrid"
            key="items-grid"
            :size="props.size"
            :view="view"
            :hovered-folder-uid="props.hoveredFolderUid"
            :move-folder-uid="props.moveFolderUid"
            :clipboard="props.clipboard"
            :is-trash="props.isTrash"
            @rename="emit('rename', $event)" />

        <!-- Table view -->
        <ItemsTable
            v-else
            ref="itemsTable"
            key="items-table"
            :size="props.size"
            :view="view"
            :hovered-folder-uid="props.hoveredFolderUid"
            :move-folder-uid="props.moveFolderUid"
            :clipboard="props.clipboard"
            :sort-by="props.sortBy"
            :sort-direction="props.sortDirection"
            @sort="emit('sort', $event)"
            :is-trash="props.isTrash"
            @rename="emit('rename', $event)" />
    </div>
</template>

<style></style>
