<script setup lang="ts">
import { onBeforeUnmount, reactive, shallowRef } from "vue";
import { router } from "@inertiajs/vue3";
import { useTimeoutFn } from "@vueuse/core";
import { Dropzone } from "workspace-packages/ui/dropzone";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, tableSizes } from "workspace-packages/ui/table";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview } from "@/components/File";
import type { ParagonClipboard } from "@/lib/paragon";
import SpaceItemContextMenu from "@/pages/Spaces/partials/SpaceItemContextMenu.vue";
import type { SpaceItem, SpaceItemEvents, SpaceItemsView } from "@/types/space";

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

const emit = defineEmits<{
    rename: [item: SpaceItem]
    sort: SpaceItemEvents["sort"]
}>();

const table = reactive({
    columns: {
        name: "Name",
        type: "Type",
        size: "Size",
        createdAt: "Created",
    },

    sizes: Object.keys(tableSizes) as (keyof typeof tableSizes)[],

    get rowSize(): keyof typeof tableSizes {
        return table.sizes[props.size];
    },

    columnClass(column: SpaceItemEvents["sort"][0]): string {
        return props.sortBy === column
            ? "text-foreground hover:text-foreground"
            : "text-foreground-muted hover:text-foreground-muted";
    },
});

const transfer = reactive({
    uids: shallowRef<Set<string>>(),

    timer: useTimeoutFn(
        function () {
            transfer.uids = undefined;
        },
        350,
        {
            immediate: false,
        },
    ),
});

onBeforeUnmount(router.on(
    "flash",
    function ({ detail }) {
        const uids = detail.flash.affectedItemUids;

        if (!uids?.length) return;

        transfer.uids = new Set(uids);

        transfer.timer.start();
    },
));
</script>

<template>

    <!-- File table -->
    <Table>
        <TableHeader>
            <TableRow>

                <!-- Sort columns -->
                <TableHead
                    v-for="(label, column) in table.columns"
                    :key="column"
                    :size="table.rowSize"
                    :class="table.columnClass(column)"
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
                    class="relative cursor-pointer data-[state=selected]:bg-accent/10"
                    :class="{ 'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 duration-300 ease-out': transfer.uids?.has(item.uid) }"
                    v-bind="props.view.cards.itemAttrs(item, index)"
                    :data-state="props.view.selection.selectedKeys.has(item.uid) ? 'selected' : undefined"
                    @dblclick.exact="props.view.cards.open(item)">

                    <!-- Name -->
                    <TableCell :size="table.rowSize" class="max-w-80" :class="table.columnClass('name')">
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
                                play-on-hover
                                class="size-10 max-h-(--table-cell-avatar-size) max-w-(--table-cell-avatar-size) rounded-[4px]"
                                icon-class="size-full"
                                :item="item" />

                            <!-- File name -->
                            <TruncateMiddle class="min-w-0 flex-1" optimize>{{ item.name }}</TruncateMiddle>
                        </div>
                    </TableCell>

                    <!-- Type -->
                    <TableCell :size="table.rowSize" class="capitalize" :class="table.columnClass('type')">
                        {{ item.type }}
                    </TableCell>

                    <!-- Size -->
                    <TableCell :size="table.rowSize" :class="table.columnClass('size')">
                        {{ item.type === 'folder' ? '—' : item.sizeFormatted }}
                    </TableCell>

                    <!-- Created -->
                    <TableCell :size="table.rowSize" :class="table.columnClass('createdAt')">
                        {{ item.createdAtFormatted }}
                    </TableCell>
                </TableRow>
            </SpaceItemContextMenu>
        </TableBody>
    </Table>
</template>

<style></style>
