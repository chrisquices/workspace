<script setup lang="ts">
import { useSpaceGrid } from "@/pages/Spaces/space-grid";
import { blockedHotkeys, useFolderHover } from "@/pages/Spaces/space-navigation";
import { Download, FolderInput, Image, File } from "@lucide/vue";
import { computed, reactive, watch } from "vue";
import { useDroppable } from "workspace-packages/ui-engines/droppable/vue";
import { Caption } from "workspace-packages/ui/caption";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { ContextMenu, ContextMenuContent, ContextMenuIconRow, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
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
import ActionPaste from "@/components/Actions/ActionPaste.vue";
import ActionDownload from "@/components/Actions/ActionDownload.vue";
import ActionGenerateTags from "@/components/Actions/ActionGenerateTags.vue";
import ActionSaveHash from "@/components/Actions/ActionSaveHash.vue";
import ActionDelete from "@/components/Actions/ActionDelete.vue";
import ActionDeletePermanently from "@/components/Actions/ActionDeletePermanently.vue";
import type { ParagonClipboard } from "@/lib/paragon";
import type { DownloadFormat, GridMovePayload, SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    itemSize: number
    hoveredFolderUid?: string
    selectedFolder: SpaceItem | null
    isTrash: boolean
    clipboard: ParagonClipboard
    canMove: (uids: string[], target: string) => boolean
}>();

const emit = defineEmits<{
    "move": [uids: string[], target: string]
    "generate-tags": [uid: string]
    "save-hash": [uid: string]
    "download": [uid: string, format: DownloadFormat]
    "download-zip": [uids: string[]]
}>();

const grid = reactive(useSpaceGrid(props));

function pasteDestination(item: SpaceItem): string | null {
    return item.type === "folder" ? item.uid : props.selectedFolder?.uid ?? null;
}

const downloads = reactive({
    original(item: SpaceItem): void {
        const targets = grid.selection.targets(item.uid);

        if (item.type === "folder" || targets.length > 1) {
            emit("download-zip", targets);
        } else {
            emit("download", item.uid, "original");
        }
    },
});

defineExpose({
    get hoveredSidebarFolderUid(): string | undefined {
        return dragMove.state?.activeTarget?.dataset.treeId;
    },

    get dragging(): boolean {
        return dragMove.state?.dragging === true;
    },

    get movingToBackground(): boolean {
        return enteredFolderUid.value !== null && moveFolderUid.value === enteredFolderUid.value;
    },

    cards: grid.cards,
    downloadOriginal: downloads.original,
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
            if (props.isTrash || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) {
                return null;
            }

            if (!grid.gridRoot?.contains(event.target)) {
                return null;
            }

            if (event.target.closest("button, input, a, [role=checkbox]")) {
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
                sourceTarget: props.selectedFolder?.uid ?? `co-${item.collectionUid}`,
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
        v-bind="grid.cards.rootAttrs"
        @dragstart.prevent>
        <Teleport v-if="sidebarMoveRow" :to="sidebarMoveRow">
            <Dropzone type="fullscreen" class="pointer-events-none" :icon="null" label="Move here" />
        </Teleport>

        <Teleport to="body">
            <div v-if="dragMove.state?.point && dragMove.state.payload" class="pointer-events-none fixed top-0 left-0 z-overlay w-24"
                 :style="{ transform: `translate(${dragMove.state.point.x + 12}px, ${dragMove.state.point.y + 12}px)` }"
                 aria-hidden="true">
                <CardFan
                    v-slot="{ item }"
                    :items="dragMove.state.payload.items"
                    :item-key="item => item.uid"
                    :show-item-count="dragMove.state.payload.items.length > 1">
                    <FilePreview :item="item" />
                </CardFan>
            </div>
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
                class="mt-2"
                :style="section.state?.containerStyle">

                <!-- Item actions -->
                <ContextMenu
                    v-for="{ item, index, style } in section.state?.items ?? []"
                    :key="item.uid">
                    <ContextMenuTrigger as-child>
                        <GridItem
                            as="li"
                            class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus:bg-accent/10 outline-none"
                            :class="{
                                'focus:ring-1 focus:ring-accent/20': item.uid !== props.hoveredFolderUid,
                                'brightness-50': grid.cards.hasSelection && !grid.selection.selectedKeys.has(item.uid) && item.uid !== props.hoveredFolderUid && item.uid !== moveFolderUid,
                            }"
                            :style="style"
                            v-bind="grid.cards.itemAttrs(item, index)"
                            :selected="grid.selection.selectedKeys.has(item.uid)"
                            :data-space-folder="item.type === 'folder' && !props.isTrash ? item.uid : undefined"
                            @dblclick.exact="grid.cards.open(item)"
                            @contextmenu.stop
                            @pointerdown.stop
                            @mousedown.shift.exact.prevent>

                            <!-- Item preview and details -->
                            <GridItemContent>
                                <FilePreview
                                    ref="filePreview"
                                    :key="`file-preview-${item.uid}`"
                                    :item="item" />

                                <!-- Select item -->
                                <Checkbox
                                    class="absolute top-2 right-2 z-10 size-5 rounded-full"
                                    :class="{ '[@media(hover:hover)]:opacity-0 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100': !grid.cards.hasSelection }"
                                    v-bind="grid.cards.checkboxAttrs(item)" />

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

                    <ContextMenuContent :data-block-hotkeys="blockedHotkeys.overlay">

                        <!-- Labels -->
                        <ContextMenuLabelContainer>

                            <!-- Label -->
                            <ContextMenuLabel>
                                <component :is="mediaIcons[item.type]" />
                                <span>{{ item.name }}</span>
                            </ContextMenuLabel>
                        </ContextMenuLabelContainer>

                        <!-- Separator -->
                        <ContextMenuSeparator />

                        <ContextMenuIconRow
                            ref="contextMenuIconRow"
                            :key="`context-menu-icon-row-${item.uid}`">

                            <!-- Open Folder -->
                            <ActionOpenFolder
                                v-if="item.type === 'folder'"
                                ref="actionOpenFolder"
                                :key="`action-open-folder-${item.uid}`"
                                type="contextMenuItem"
                                title="Open Folder"
                                :tooltip="true"
                                :disabled="props.isTrash"
                                @trigger="grid.cards.open(item)" />

                            <!-- Open Preview -->
                            <ActionOpenPreview
                                v-if="item.type !== 'folder'"
                                ref="actionOpenPreview"
                                :key="`action-open-preview-${item.uid}`"
                                type="contextMenuItem"
                                title="Open Preview"
                                :tooltip="true"
                                @trigger="grid.cards.open(item)" />

                            <!-- Rename -->
                            <ActionRename
                                v-if="!props.isTrash && !grid.selection.includesMultiple(item.uid)"
                                ref="actionRename"
                                :key="`action-rename-${item.uid}`"
                                type="contextMenuItem"
                                title="Rename"
                                aria-label="Rename"
                                :tooltip="true"
                                @trigger="grid.cards.rename(item)" />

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
                            <ActionPaste
                                ref="actionPaste"
                                :key="`action-paste-${item.uid}`"
                                type="contextMenuItem"
                                :title="item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                                :aria-label="item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                                :tooltip="true"
                                :disabled="!props.clipboard.canPasteInto(pasteDestination(item))"
                                @trigger="props.clipboard.pasteInto(pasteDestination(item))" />

                            <!-- Download -->
                            <ActionDownload
                                v-if="!props.isTrash && (grid.selection.includesMultiple(item.uid) || item.type === 'folder' || !item.resolutions.length)"
                                ref="actionDownload"
                                :key="`action-download-${item.uid}`"
                                type="contextMenuItem"
                                title="Download"
                                aria-label="Download"
                                :tooltip="true"
                                @trigger="downloads.original(item)" />
                        </ContextMenuIconRow>

                        <!-- Separator -->
                        <ContextMenuSeparator />

                        <!-- Download -->
                        <ContextMenuSub v-if="!props.isTrash && !grid.selection.includesMultiple(item.uid) && item.type !== 'folder' && item.resolutions.length">
                            <ContextMenuSubTrigger title="Download options" aria-label="Download options">
                                <Download aria-hidden="true" />
                                <span>Download</span>
                            </ContextMenuSubTrigger>

                            <ContextMenuSubContent>

                                <!-- Source -->
                                <ContextMenuItem @select="emit('download', item.uid, 'original')">
                                    <File aria-hidden="true" />
                                    <span class="sr-only">Source</span>
                                    <span>Source · {{ item.extension }}</span>
                                    <span class="ml-auto text-xs text-foreground-muted">{{ item.sizeFormatted }}</span>
                                </ContextMenuItem>

                                <!-- Separator -->
                                <ContextMenuSeparator />

                                <!-- Source resolution -->
                                <ContextMenuItem v-for="resolution in item.resolutions" :key="`${resolution.value}-source`" @select="emit('download', item.uid, `${resolution.value}-source`)">
                                    <Image aria-hidden="true" />
                                    <span class="sr-only">Source resolution</span>
                                    <span>{{ resolution.value }} · {{ resolution.width }} × {{ resolution.height }} · {{ item.extension }}</span>
                                </ContextMenuItem>

                                <!-- Separator -->
                                <template v-if="!['jpg', 'jpeg'].includes(item.extension.toLowerCase())">
                                    <ContextMenuSeparator />

                                    <!-- Label -->
                                    <ContextMenuLabel>
                                        <Image aria-hidden="true" />
                                        <span>JPG variants</span>
                                    </ContextMenuLabel>

                                    <!-- JPG resolution -->
                                    <ContextMenuItem v-for="resolution in item.resolutions" :key="`${resolution.value}-jpg`" @select="emit('download', item.uid, `${resolution.value}-jpg`)">
                                        <Image aria-hidden="true" />
                                        <span class="sr-only">JPG resolution</span>
                                        <span>{{ resolution.value }} · {{ resolution.width }} × {{ resolution.height }} · JPG</span>
                                    </ContextMenuItem>
                                </template>
                            </ContextMenuSubContent>
                        </ContextMenuSub>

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
                            @trigger="grid.cards.delete(item.uid)" />

                        <!-- Delete Permanently -->
                        <ActionDeletePermanently
                            v-if="props.isTrash"
                            ref="actionDeletePermanently"
                            :key="`action-delete-permanently-${item.uid}`"
                            type="contextMenuItem"
                            title="Delete Permanently"
                            aria-label="Delete Permanently"
                            :tooltip="false"
                            @trigger="grid.cards.delete(item.uid)" />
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
