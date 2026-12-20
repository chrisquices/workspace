<script setup lang="ts">
import { onBeforeUnmount, reactive, shallowRef } from "vue";
import { router } from "@inertiajs/vue3";
import { useTimeoutFn } from "@vueuse/core";
import { Dropzone } from "@/components/primitives/dropzone";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, tableSizes } from "@/components/primitives/table";
import { TruncateMiddle } from "@/components/primitives/truncate-middle";
import { FilePreview } from "@/components/blocks/file";
import type { ParagonClipboard } from "@/lib/paragon";
import { ContextMenu, ContextMenuTrigger } from "@/components/primitives/context-menu";
import SpaceItemContextMenuContent from "@/pages/Spaces/partials/SpaceItemContextMenuContent.vue";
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

                <!-- Name -->
                <TableHead
                    :size="table.rowSize"
                    :class="table.columnClass('name')"
                    sortable
                    :sorted="props.sortBy === 'name'"
                    :sort-direction="props.sortDirection"
                    tabindex="0"
                    @click.exact="emit('sort', 'name')"
                    @keydown.enter.prevent="emit('sort', 'name')"
                    @keydown.space.prevent="emit('sort', 'name')">
                    Name
                </TableHead>

                <!-- Type -->
                <TableHead
                    :size="table.rowSize"
                    :class="table.columnClass('type')"
                    sortable
                    :sorted="props.sortBy === 'type'"
                    :sort-direction="props.sortDirection"
                    tabindex="0"
                    @click.exact="emit('sort', 'type')"
                    @keydown.enter.prevent="emit('sort', 'type')"
                    @keydown.space.prevent="emit('sort', 'type')">
                    Type
                </TableHead>

                <!-- Size -->
                <TableHead
                    :size="table.rowSize"
                    :class="table.columnClass('size')"
                    sortable
                    :sorted="props.sortBy === 'size'"
                    :sort-direction="props.sortDirection"
                    tabindex="0"
                    @click.exact="emit('sort', 'size')"
                    @keydown.enter.prevent="emit('sort', 'size')"
                    @keydown.space.prevent="emit('sort', 'size')">
                    Size
                </TableHead>

                <!-- Created -->
                <TableHead
                    :size="table.rowSize"
                    :class="table.columnClass('createdAt')"
                    sortable
                    :sorted="props.sortBy === 'createdAt'"
                    :sort-direction="props.sortDirection"
                    tabindex="0"
                    @click.exact="emit('sort', 'createdAt')"
                    @keydown.enter.prevent="emit('sort', 'createdAt')"
                    @keydown.space.prevent="emit('sort', 'createdAt')">
                    Created
                </TableHead>
            </TableRow>
        </TableHeader>

        <TableBody>

            <!-- Files and Folders -->
            <ContextMenu v-for="(item, index) in props.view.cards.orderedItems" :key="item.uid">
                <ContextMenuTrigger as-child :disabled="!props.clipboard" @contextmenu.stop>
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
                                    icon-class="size-[calc(50%+0.1875rem)]"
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
                </ContextMenuTrigger>

                <SpaceItemContextMenuContent
                    v-if="props.clipboard"
                    ref="spaceItemContextMenuContent"
                    :key="`space-item-context-menu-content-${item.uid}`"
                    :clipboard="props.clipboard"
                    @open="props.view.cards.open(item)"
                    :item="item"
                    :targets="props.view.selection.targets(item.uid)"
                    :is-trash="props.isTrash"
                    @rename="emit('rename', item)"
                    @delete="props.view.cards.requestDelete(item.uid)" />
            </ContextMenu>
        </TableBody>
    </Table>
</template>

<style></style>
