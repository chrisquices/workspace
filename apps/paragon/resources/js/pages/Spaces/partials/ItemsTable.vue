<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef } from "vue";
import { router } from "@inertiajs/vue3";
import { useTimeoutFn } from "@vueuse/core";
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

function columnClass(column: keyof typeof columns): string {
    return props.sortBy === column
        ? "text-foreground hover:text-foreground"
        : "text-foreground-muted hover:text-foreground-muted";
}

const transferred = shallowRef<Set<string>>();
const { start: clearTransferred } = useTimeoutFn(
    function () {
        transferred.value = undefined;
    },
    350,
    {
        immediate: false,
    },
);

onBeforeUnmount(router.on(
    "flash",
    function ({ detail }) {
        const uids = detail.flash.affectedItemUids;

        if (!uids?.length) return;

        transferred.value = new Set(uids);

        clearTransferred();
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
                    v-for="(label, column) in columns"
                    :key="column"
                    :size="rowSize"
                    :class="columnClass(column)"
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
                    :class="{ 'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 duration-300 ease-out': transferred?.has(item.uid) }"
                    :data-state="props.view.selection.selectedKeys.has(item.uid) ? 'selected' : undefined"
                    @dblclick.exact="props.view.cards.open(item)">

                    <!-- Name -->
                    <TableCell :size="rowSize" class="max-w-80" :class="columnClass('name')">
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
                    <TableCell :size="rowSize" class="capitalize" :class="columnClass('type')">
                        {{ item.type }}
                    </TableCell>

                    <!-- Size -->
                    <TableCell :size="rowSize" :class="columnClass('size')">
                        {{ item.type === 'folder' ? '—' : item.sizeFormatted }}
                    </TableCell>

                    <!-- Created -->
                    <TableCell :size="rowSize" :class="columnClass('createdAt')">
                        {{ item.createdAtFormatted }}
                    </TableCell>
                </TableRow>
            </SpaceItemContextMenu>
        </TableBody>
    </Table>
</template>

<style></style>
