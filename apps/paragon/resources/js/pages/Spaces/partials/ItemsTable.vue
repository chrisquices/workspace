<script setup lang="ts">
import { computed, reactive } from "vue";
import { Dropzone } from "workspace-packages/ui/dropzone";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, tableSizes } from "workspace-packages/ui/table";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview } from "@/components/File";
import type { ParagonClipboard } from "@/lib/paragon";
import SpaceItemContextMenu from "@/pages/Spaces/partials/SpaceItemContextMenu.vue";
import { useSpaceItems } from "@/pages/Spaces/space-grid";
import type { SpaceGridEvents, SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    clipboard: ParagonClipboard
    isTrash: boolean
    hoveredFolderUid?: string
    moveFolderUid?: string
    size: number
    sortBy: string
    sortDirection: "asc" | "desc"
}>();

const columns = {
    name: "Name",
    type: "Type",
    size: "Size",
    createdAt: "Created",
};

const emit = defineEmits<SpaceGridEvents & {
    sort: [column: keyof typeof columns]
}>();

const table = reactive(useSpaceItems(props, emit, "table"));
const sizes = Object.keys(tableSizes) as (keyof typeof tableSizes)[];
const rowSize = computed(() => sizes[props.size]);

defineExpose({
    cards: table.cards,
});
</script>

<template>
    <div ref="itemsRoot" class="relative flex-1 select-none outline-none" v-bind="table.cards.rootAttrs">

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
                    v-for="(item, index) in props.items"
                    :key="item.uid"
                    :item="item"
                    :targets="table.selection.targets(item.uid)"
                    :clipboard="props.clipboard"
                    :is-trash="props.isTrash"
                    @open="table.cards.open(item)"
                    @rename="emit('rename', item)"
                    @delete="table.cards.requestDelete(item.uid)">
                    <TableRow
                        v-bind="table.cards.itemAttrs(item, index)"
                        class="relative cursor-pointer data-[state=selected]:bg-accent/10"
                        :data-state="table.selection.selectedKeys.has(item.uid) ? 'selected' : undefined"
                        @dblclick.exact="table.cards.open(item)">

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
    </div>
</template>

<style></style>
