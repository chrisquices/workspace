<script setup lang="ts">
import { computed } from "vue";
import { Dropzone } from "workspace-packages/ui/dropzone";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, tableSizes } from "workspace-packages/ui/table";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview } from "@/components/File";
import type { ParagonClipboard } from "@/lib/paragon";
import SpaceItemContextMenu from "@/pages/Spaces/partials/SpaceItemContextMenu.vue";
import type { SpaceItemsView } from "@/pages/Spaces/space-grid";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    view: SpaceItemsView
    clipboard: ParagonClipboard | null
    isTrash: boolean
    hoveredFolderUid?: string
    moveFolderUid?: string
    size: number
    sortBy?: string
    sortDirection?: "asc" | "desc"
}>();

const columns = {
    name: "Name",
    type: "Type",
    size: "Size",
    createdAt: "Created",
};

const emit = defineEmits<{
    rename: [item: SpaceItem]
    sort: [column: keyof typeof columns]
}>();

const sizes = Object.keys(tableSizes) as (keyof typeof tableSizes)[];
const rowSize = computed(() => sizes[props.size]);
</script>

<template>
    <!-- File table -->
    <Table class="text-foreground-muted">
        <TableHeader>
            <TableRow>

                <!-- Sort columns -->
                <TableHead
                    v-for="(label, column) in columns"
                    :key="column"
                    :size="rowSize"
                    sortable
                    :sorted="props.sortBy === column"
                    :sort-direction="props.sortDirection"
                    tabindex="0"
                    @click.exact="emit('sort', column)"
                    @keydown.enter.prevent="emit('sort', column)"
                    @keydown.space.prevent="emit('sort', column)">
                    {{ label }}
                </TableHead>
            </TableRow>
        </TableHeader>

        <TableBody>

            <!-- Files and folders -->
            <SpaceItemContextMenu
                v-for="(item, index) in props.view.cards.orderedItems"
                :key="item.uid"
                :item="item"
                :targets="props.view.selection.targets(item.uid)"
                :clipboard="props.clipboard"
                :is-trash="props.isTrash"
                @open="props.view.cards.open(item)"
                @rename="emit('rename', item)"
                @delete="props.view.cards.requestDelete(item.uid)">
                <TableRow
                    v-bind="props.view.cards.itemAttrs(item, index)"
                    class="relative cursor-pointer data-[state=selected]:bg-accent/10"
                    :data-state="props.view.selection.selectedKeys.has(item.uid) ? 'selected' : undefined"
                    @dblclick.exact="props.view.cards.open(item)">

                    <!-- Name -->
                    <TableCell :size="rowSize" class="max-w-80">
                        <Dropzone
                            v-if="item.type === 'folder'"
                            type="fullscreen"
                            class="pointer-events-none"
                            :icon="null"
                            :label="item.uid === props.moveFolderUid ? 'Move here' : 'Drop files here'"
                            :visible="item.uid === props.moveFolderUid || item.uid === props.hoveredFolderUid" />

                        <div class="flex min-w-0 items-center gap-2">
                            <FilePreview
                                ref="filePreview"
                                :key="`file-preview-${item.uid}`"
                                class="size-10 max-h-(--table-cell-avatar-size) max-w-(--table-cell-avatar-size) rounded-[4px]"
                                icon-class="size-full"
                                :item="item"
                                play-on-hover />

                            <!-- File name -->
                            <TruncateMiddle class="min-w-0 flex-1" optimize>{{ item.name }}</TruncateMiddle>
                        </div>
                    </TableCell>

                    <!-- Type -->
                    <TableCell :size="rowSize" class="capitalize">
                        {{ item.type }}
                    </TableCell>

                    <!-- Size -->
                    <TableCell :size="rowSize">
                        {{ item.type === 'folder' ? '—' : item.sizeFormatted }}
                    </TableCell>

                    <!-- Created -->
                    <TableCell :size="rowSize">
                        {{ item.createdAtFormatted }}
                    </TableCell>
                </TableRow>
            </SpaceItemContextMenu>
        </TableBody>
    </Table>
</template>

<style></style>
