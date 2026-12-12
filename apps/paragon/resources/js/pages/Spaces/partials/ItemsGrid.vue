<script setup lang="ts">
import { useSpaceGrid } from "@/pages/Spaces/space-grid";
import { blockedHotkeys, useFolderHover } from "@/pages/Spaces/space-navigation";
import { Files, FolderInput } from "@lucide/vue";
import { computed, reactive, watch } from "vue";
import { router } from "@inertiajs/vue3";
import { useTimeoutFn } from "@vueuse/core";
import { useDroppable } from "workspace-packages/ui-engines/droppable/vue";
import { Caption } from "workspace-packages/ui/caption";
import { ContextMenu, ContextMenuContent, ContextMenuIconRow, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Dropzone } from "workspace-packages/ui/dropzone";
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from "workspace-packages/ui/grid";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { toast } from "workspace-packages/ui/toast";
import { CardFan } from "workspace-packages/ui/card-fan";
import { FilePreview } from "@/components/File";
import { mediaIcons } from "@/lib/media";
import ActionOpenFolder from "@/components/Actions/ActionOpenFolder.vue";
import ActionOpenPreview from "@/components/Actions/ActionOpenPreview.vue";
import ActionRename from "@/components/Actions/ActionRename.vue";
import ActionCopy from "@/components/Actions/ActionCopy.vue";
import ActionPasteHere from "@/components/Actions/ActionPasteHere.vue";
import ActionDownload from "@/components/Actions/ActionDownload.vue";
import ActionGenerateTags from "@/components/Actions/ActionGenerateTags.vue";
import ActionSaveHash from "@/components/Actions/ActionSaveHash.vue";
import ActionDelete from "@/components/Actions/ActionDelete.vue";
import ActionDeletePermanently from "@/components/Actions/ActionDeletePermanently.vue";
import { download, type ParagonClipboard } from "@/lib/paragon";
import { show as spaceShow } from "@/routes/spaces";
import type { GridMovePayload, SpaceGridEvents, SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    itemSize: number
    hoveredFolderUid?: string
    selectedFolder: SpaceItem | null
    isTrash: boolean
    clipboard: ParagonClipboard
    processing: boolean
    canMove: (uids: string[], target: string) => boolean
}>();

const emit = defineEmits<SpaceGridEvents>();
const grid = reactive(useSpaceGrid(props, emit));
const prefetch = useTimeoutFn(function (uid: string) {
    router.prefetch(spaceShow.url(`fo-${uid}`, {
        mergeQuery: {},
    }), {}, {
        cacheTags: ["space"],
    });
}, 75, {
    immediate: false,
});

function pasteDestination(item: SpaceItem): string | null {
    return item.type === "folder" ? item.uid : props.selectedFolder?.uid ?? null;
}

defineExpose({
    deleteSelection: grid.cards.requestDelete,
    get hoveredSidebarFolderUid(): string | undefined {
        return sidebarMoveRow.value?.dataset.treeId;
    },

    get dragging(): boolean {
        return dragMove.state?.dragging === true;
    },

    get movingToBackground(): boolean {
        return enteredFolderUid.value !== null && moveFolderUid.value === enteredFolderUid.value;
    },

    cards: grid.cards,
});

// region --- Drag to Move ---------------------------------------------------------------------------------------------
const dropTarget = reactive({
    destination(row: HTMLElement): string | undefined {
        if (row.dataset.spaceCollection) {
            return `co-${row.dataset.spaceCollection}`;
        }

        if (row.dataset.slot === "scroll-area-viewport") {
            return props.selectedFolder?.uid;
        }

        return row.dataset.treeId ?? row.dataset.spaceFolder;
    },
});

const dragMove = reactive(useDroppable<GridMovePayload, HTMLElement>({
    element: function () { return (grid.gridRoot?.closest<HTMLElement>("[data-slot=page]")); },

    config: {
        getPayload(event) {
            if (props.processing || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) {
                return null;
            }

            if (!grid.gridRoot?.contains(event.target)) {
                return null;
            }

            if (event.target.closest("button, input, a")) {
                return null;
            }

            const uid = event.target.closest<HTMLElement>("[data-item-uid]")?.dataset.itemUid;

            if (!uid) return null;

            const items = grid.dragItems(uid);
            const item = items[0];

            if (!item) return null;

            return {
                items: items,
                uids: items.map(function (candidate) { return (candidate.uid); }),
                sourceTarget: props.isTrash ? "" : props.selectedFolder?.uid ?? `co-${item.collectionUid}`,
            };
        },

        canDrop(payload, row) {
            const target = dropTarget.destination(row);

            return !!target && target !== payload.sourceTarget && props.canMove(payload.uids, target);
        },

        drag: {
            suppressClick: true,
            autoScroll: true,
        },
        events: {
            onDrop(payload, row) {
                const target = dropTarget.destination(row);

                if (target) {
                    emit("move", payload.uids, target);
                }
            },

            onError: function (error) { return (toast.error(error.message)); },
        },
    },
}));

watch(
    function () { return (dragMove.engine); },
    function (engine, _, onCleanup) {
        if (!engine) return;

        onCleanup(engine.bindTargets({
            selector: "[data-slot=grid] [data-space-folder], [data-space-folder-tree] [data-tree-id], [data-space-folder-tree] [data-space-collection]",
            attributes: ["data-space-folder", "data-tree-id", "data-space-collection"],

            getData: function (element) { return (element); },
        }));
    },
);

const moveRow = computed(() => dragMove.state?.canDropHere ? dragMove.state.activeTarget : null);
const sidebarMoveRow = computed(() => moveRow.value?.closest("[data-space-folder-tree]") ? moveRow.value : null);
const moveFolderUid = computed(() => moveRow.value && !sidebarMoveRow.value ? dropTarget.destination(moveRow.value) : null);
const enteredFolderUid = computed(() => {
    const payload = dragMove.state?.payload;
    const uid = props.selectedFolder?.uid;

    return payload && uid && uid !== payload.sourceTarget ? uid : null;
});

watch(
    enteredFolderUid,
    function (uid, _, onCleanup) {
        const viewport = grid.gridRoot?.closest<HTMLElement>("[data-slot=scroll-area-viewport]");

        if (uid && viewport && dragMove.engine) {
            onCleanup(dragMove.engine.registerTarget(viewport, viewport));
        }
    },
    {
        flush: "post",
    },
);

useFolderHover(
    function () {
        const uid = moveFolderUid.value;

        return uid && uid !== props.selectedFolder?.uid && props.items.some(function (item) { return (item.type === "folder" && item.uid === uid); }) ? uid : null;
    },
    grid.cards.enterFolder,
);
// endregion

</script>

<template>
    <div
        ref="gridRoot"
        class="relative flex flex-col select-none outline-none"
        :class="{ 'flex-1': props.items.length }"
        v-bind="grid.cards.rootAttrs">
        <Teleport v-if="sidebarMoveRow" :to="sidebarMoveRow">
            <Dropzone type="fullscreen" class="pointer-events-none" :icon="null" label="Move here" />
        </Teleport>

        <Teleport to="body">
            <Transition
                enter-active-class="transition-[opacity,scale] duration-200 ease-out motion-reduce:transition-none"
                enter-from-class="opacity-0 scale-95"
                leave-active-class="transition-[opacity,scale] duration-200 ease-in motion-reduce:transition-none"
                leave-to-class="opacity-0 scale-95">
                <div
                    v-if="dragMove.state?.point && dragMove.state.payload"
                    class="pointer-events-none fixed top-0 left-0 z-overlay w-24"
                    :style="{ transform: `translate(${dragMove.state.point.x + 12}px, ${dragMove.state.point.y + 12}px)` }"
                    aria-hidden="true">
                    <CardFan
                        v-slot="{ item }"
                        :items="dragMove.state.payload.items"
                        :item-key="item => item.uid"
                        :show-item-count="dragMove.state.payload.items.length > 1">
                        <FilePreview :item="item" />
                    </CardFan>

                    <div v-if="dragMove.state.payload.items.length === 1" class="absolute inset-x-0 bottom-0 rounded-b-lg bg-linear-to-t from-black/80 to-transparent px-2 pb-2 pt-6 text-white">

                        <!-- File name -->
                        <TruncateMiddle class="block text-xs font-medium">{{ dragMove.state.payload.items[0].name }}</TruncateMiddle>
                    </div>
                </div>
            </Transition>
        </Teleport>

        <section v-for="section in grid.visibleSections" :key="section.label" class="mx-4 mb-4">
            <div class="flex items-center gap-3">

                <!-- Item group -->
                <Caption as="h2">
                    <span class="sr-only">Item group</span>
                    <span>{{ section.label }}</span>
                </Caption>

                <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
            </div>

            <!-- Items in this group -->
            <Grid
                :ref="section.setElement"
                as="ul"
                :item-size="`${props.itemSize}rem`"
                class="mt-2 gap-4"
                :style="section.state?.containerStyle">

                <!-- Item actions -->
                <ContextMenu
                    v-for="{ item, index, style } in section.state?.items ?? []"
                    :key="item.uid">
                    <ContextMenuTrigger as-child>
                        <GridItem
                            as="li"
                            class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus-visible:outline-2 focus-visible:outline-ring"
                            :class="{
                                'brightness-50': grid.selection.selectedCount > 1 && !grid.selection.selectedKeys.has(item.uid) && item.uid !== props.hoveredFolderUid && item.uid !== moveFolderUid,
                            }"
                            :style="style"
                            v-bind="grid.cards.itemAttrs(item, index)"
                            :selected="grid.selection.selectedKeys.has(item.uid)"
                            :data-space-folder="item.type === 'folder' && !props.isTrash ? item.uid : undefined"
                            @pointerenter="item.type === 'folder' && !props.isTrash && !$event.buttons && $event.pointerType !== 'touch' && prefetch.start(item.uid)"
                            @pointerleave="prefetch.stop()"
                            @dblclick.exact="grid.cards.open(item)"
                            @contextmenu.stop>

                            <!-- Item preview and details -->
                            <GridItemContent>
                                <FilePreview
                                    ref="filePreview"
                                    :key="`file-preview-${item.uid}`"
                                    :item="item" />

                                <div class="pointer-events-none absolute right-2 bottom-2 flex flex-col items-end gap-1 text-2xs text-foreground text-shadow-[1px_1px_1px_#000c] group">
                                    <span v-if="item.extension" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100">{{ item.extension.toUpperCase() }}</span>
                                    <span v-if="item.sizeFormatted" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100">{{ item.sizeFormatted }}</span>
                                    <span v-if="item.dimensions" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100">{{ item.dimensions }}</span>
                                    <span v-if="item.durationFormatted" class="tabular-nums">{{ item.durationFormatted }}</span>
                                </div>
                            </GridItemContent>

                            <!-- Folder drop targets -->
                            <GridItemOverlay v-if="item.type === 'folder'" class="contents pointer-events-none">
                                <Dropzone type="fullscreen" class="pointer-events-none" :visible="item.uid === props.hoveredFolderUid" />
                                <Dropzone type="fullscreen" class="pointer-events-none" :icon="FolderInput" label="Move here" :visible="item.uid === moveFolderUid" />
                            </GridItemOverlay>

                            <!-- Item name -->
                            <GridItemLabel variant="below" class="flex items-center gap-2 px-0.5">
                                <component :is="mediaIcons[item.type]" class="size-3 shrink-0" aria-hidden="true" />

                                <!-- Item name -->
                                <TruncateMiddle class="flex-1" optimize>{{ item.name }}</TruncateMiddle>
                            </GridItemLabel>
                        </GridItem>
                    </ContextMenuTrigger>

                    <ContextMenuContent :data-block-hotkeys="blockedHotkeys.overlay" @close-auto-focus.prevent>

                        <!-- Labels -->
                        <ContextMenuLabelContainer>

                            <!-- Label -->
                            <ContextMenuLabel v-if="grid.selection.includesMultiple(item.uid)">
                                <Files />
                                <span>{{ grid.selection.selectedCount }} selected items</span>
                            </ContextMenuLabel>

                            <!-- Label -->
                            <ContextMenuLabel v-if="!grid.selection.includesMultiple(item.uid)">
                                <component :is="mediaIcons[item.type]" />
                                <TruncateMiddle>{{ item.name }}</TruncateMiddle>
                            </ContextMenuLabel>
                        </ContextMenuLabelContainer>

                        <!-- Separator -->
                        <ContextMenuSeparator />

                        <ContextMenuIconRow
                            ref="contextMenuIconRow"
                            :key="`context-menu-icon-row-${item.uid}`">

                            <!-- Open Folder -->
                            <ActionOpenFolder
                                v-if="item.type === 'folder' && !grid.selection.includesMultiple(item.uid)"
                                ref="actionOpenFolder"
                                :key="`action-open-folder-${item.uid}`"
                                type="contextMenuItem"
                                title="Open Folder"
                                :tooltip="true"
                                :disabled="props.isTrash"
                                @trigger="grid.cards.open(item)" />

                            <!-- Open Preview -->
                            <ActionOpenPreview
                                v-if="item.type !== 'folder' && !grid.selection.includesMultiple(item.uid)"
                                ref="actionOpenPreview"
                                :key="`action-open-preview-${item.uid}`"
                                type="contextMenuItem"
                                title="Open Preview"
                                :tooltip="true"
                                @trigger="grid.cards.open(item)" />

                            <!-- Rename -->
                            <ActionRename
                                v-if="!grid.selection.includesMultiple(item.uid)"
                                ref="actionRename"
                                :key="`action-rename-${item.uid}`"
                                type="contextMenuItem"
                                title="Rename"
                                aria-label="Rename"
                                :tooltip="true"
                                @trigger="emit('rename', item)" />

                            <!-- Copy -->
                            <ActionCopy
                                v-if="!props.isTrash"
                                ref="actionCopy"
                                :key="`action-copy-${item.uid}`"
                                type="contextMenuItem"
                                title="Copy"
                                aria-label="Copy"
                                :tooltip="true"
                                :disabled="!props.clipboard.canCopy"
                                @trigger="props.clipboard.copy(grid.selection.targets(item.uid))" />

                            <!-- Paste here -->
                            <ActionPasteHere
                                ref="actionPasteHere"
                                :key="`action-paste-here-${item.uid}`"
                                type="contextMenuItem"
                                :title="item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                                :aria-label="item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                                :tooltip="true"
                                :disabled="!props.clipboard.canPasteInto(pasteDestination(item))"
                                @trigger="props.clipboard.pasteInto(pasteDestination(item))" />

                            <!-- Download -->
                            <ActionDownload
                                v-if="!props.isTrash"
                                ref="actionDownload"
                                :key="`action-download-${item.uid}`"
                                type="contextMenuItem"
                                title="Download"
                                aria-label="Download"
                                :tooltip="true"
                                @trigger="download(grid.selection.includesMultiple(item.uid) ? grid.selection.selected : item)" />
                        </ContextMenuIconRow>

                        <!-- Separator -->
                        <ContextMenuSeparator />

                        <!-- Generate Tags -->
                        <ActionGenerateTags
                            v-if="!props.isTrash && (item.type === 'image' || item.type === 'video') && !grid.selection.includesMultiple(item.uid)"
                            ref="actionGenerateTags"
                            :key="`action-generate-tags-${item.uid}`"
                            type="contextMenuItem"
                            title="Generate Tags"
                            aria-label="Generate Tags"
                            :tooltip="false"
                            @trigger="emit('generate-tags', item.uid)" />

                        <!-- Save Hash -->
                        <ActionSaveHash
                            v-if="!props.isTrash && item.type !== 'folder' && !grid.selection.includesMultiple(item.uid)"
                            ref="actionSaveHash"
                            :key="`action-save-hash-${item.uid}`"
                            type="contextMenuItem"
                            title="Save Hash"
                            aria-label="Save Hash"
                            :tooltip="false"
                            @trigger="emit('save-hash', item.uid)" />

                        <!-- Delete -->
                        <ActionDelete
                            v-if="!props.isTrash"
                            ref="actionDelete"
                            :key="`action-delete-${item.uid}`"
                            type="contextMenuItem"
                            title="Delete"
                            aria-label="Delete"
                            :tooltip="false"
                            @trigger="grid.cards.requestDelete(item.uid)" />

                        <!-- Delete Permanently -->
                        <ActionDeletePermanently
                            v-if="props.isTrash"
                            ref="actionDeletePermanently"
                            :key="`action-delete-permanently-${item.uid}`"
                            type="contextMenuItem"
                            title="Delete Permanently"
                            aria-label="Delete Permanently"
                            :tooltip="false"
                            @trigger="grid.cards.requestDelete(item.uid)" />
                    </ContextMenuContent>
                </ContextMenu>
            </Grid>
        </section>

        <div
            v-if="grid.selection.marquee"
            class="pointer-events-none absolute z-30 rounded-md border border-accent/50 bg-accent/5"
            :style="{ left: grid.selection.marquee.x + 'px', top: grid.selection.marquee.y + 'px', width: grid.selection.marquee.width + 'px', height: grid.selection.marquee.height + 'px' }"
            aria-hidden="true" />
    </div>
</template>

<style></style>
