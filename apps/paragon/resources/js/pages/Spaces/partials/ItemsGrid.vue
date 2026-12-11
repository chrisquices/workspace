<script setup lang="ts">
import { Download, FolderInput, Image, File } from "@lucide/vue";
import { computed, nextTick, reactive, shallowRef, useTemplateRef, watch, type ComponentPublicInstance } from "vue";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import { useDroppable } from "workspace-packages/ui-engines/droppable/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import { Caption } from "workspace-packages/ui/caption";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { ContextMenu, ContextMenuContent, ContextMenuIconRow, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Dropzone } from "workspace-packages/ui/dropzone";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { toast } from "workspace-packages/ui/toast";
import { FilePreview, FileSelectionPreview } from "@/components/File";
import { mediaIcons } from "@/lib/media";
import ActionOpen from "@/pages/Spaces/partials/ActionOpen.vue";
import ActionRename from "@/pages/Spaces/partials/ActionRename.vue";
import ActionCopy from "@/pages/Spaces/partials/ActionCopy.vue";
import ActionPaste from "@/pages/Spaces/partials/ActionPaste.vue";
import ActionDownload from "@/pages/Spaces/partials/ActionDownload.vue";
import ActionGenerateTags from "@/pages/Spaces/partials/ActionGenerateTags.vue";
import ActionSaveHash from "@/pages/Spaces/partials/ActionSaveHash.vue";
import ActionDelete from "@/pages/Spaces/partials/ActionDelete.vue";
import ActionDeletePermanently from "@/pages/Spaces/partials/ActionDeletePermanently.vue";
import type { DownloadFormat, SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    itemSize: number
    hoveredFolderUid?: string
    selectedFolder: SpaceItem | null
    isTrash: boolean
    canPaste: boolean
    canMove: (uids: string[], target: string) => boolean
    clipboardProcessing: boolean
}>();

const emit = defineEmits<{
    "open": [item: SpaceItem]
    "enter-folder": [uid: string]
    "copy": [uids: string[]]
    "move": [uids: string[], target: string]
    "paste": [item: SpaceItem]
    "generate-tags": [uid: string]
    "save-hash": [uid: string]
    "rename": [item: SpaceItem]
    "delete": [item: Pick<SpaceItem, "uid" | "name">]
    "delete-selection": [uids: string[]]
    "delete-permanently": [item: Pick<SpaceItem, "uid" | "name">]
    "delete-selection-permanently": [uids: string[]]
    "download": [uid: string, format: DownloadFormat]
    "download-zip": [uids: string[]]
}>();

// region --- Grid Virtualization --------------------------------------------------------------------------------------
const virtualizer = reactive({
    sections: [
        {
            label: "Folders",

            include(item: SpaceItem) {
                return item.type === "folder";
            },
        },
        {
            label: "Files",

            include(item: SpaceItem) {
                return item.type !== "folder";
            },
        },
    ].map(function ({ label, include }) {
        const items = computed(() => props.items.filter(include));
        const element = shallowRef<HTMLElement | null>(null);
        const { state, engine } = useVirtualizer<SpaceItem>({
            element: element,

            config: function () {
                return (({
                    items: {
                        data: items.value,

                        getItemKey: function (item) {
                            return (item.uid);
                        },
                    },
                    layout: {
                        strategy: "virtual",
                    },
                    viewport: {
                        scrollElement: element.value?.closest<HTMLElement>("[data-slot=\"scroll-area-viewport\"]") ?? undefined,
                    },
                    events: {
                        onError: function (error) {
                            return (toast.error(error.message));
                        },
                    },
                }));
            },
        });

        function setElement(instance: Element | ComponentPublicInstance | null): void {
            const root = instance && "$el" in instance ? instance.$el : instance;

            element.value = root instanceof HTMLElement ? root : null;
        }

        return reactive({
            label: label,
            items: items,
            state: state,
            engine: engine,
            element: element,
            setElement: setElement,
        });
    }),

    get visibleSections() {
        return this.sections.filter(function (section) {
            return (section.items.length > 0);
        });
    },
});

// endregion

// region --- Selection ------------------------------------------------------------------------------------------------
const gridRoot = useTemplateRef<HTMLElement>("gridRoot");
const orderedItems = computed(() => virtualizer.sections.flatMap(function (section) {
    return (section.items);
}));
const selectionBindings = reactive(useSelection<string>({
    element: gridRoot,

    config: function () {
        const items = orderedItems.value;

        return {
            items: {
                count: items.length,

                getItemKey: function (index) {
                    return (items[index].uid);
                },

                selector: "[data-item-uid]",

                getItemIndex: function (element) {
                    return (items.findIndex(function (item) {
                        return (item.uid === element.getAttribute("data-item-uid"));
                    }));
                },
            },
            shortcuts: {
                enabled: false,
                page: {
                    enabled: false,
                },
            },
            marquee: {
                collectIndicesInRect(rect: SelectionRect): number[] {
                    const root = gridRoot.value;

                    if (!root) return [];

                    const bounds = root.getBoundingClientRect();
                    const hits: number[] = [];
                    let offset = 0;

                    for (const section of virtualizer.sections) {
                        if (section.element && section.engine) {
                            const grid = section.element.getBoundingClientRect();
                            const indices = section.engine.getIndicesInRect({
                                x: rect.x + bounds.left + root.clientLeft - root.scrollLeft - grid.left,
                                y: rect.y + bounds.top + root.clientTop - root.scrollTop - grid.top,
                                width: rect.width,
                                height: rect.height,
                            });

                            for (const index of indices) hits.push(offset + index);
                        }

                        offset += section.items.length;
                    }

                    return hits;
                },
            },
        };
    },
}));

const selection = reactive({
    uids: computed(() => new Set(selectionBindings.selected)),
    anchorUid: null as string | null,

    includesMultiple(uid: string): boolean {
        return this.uids.size > 1 && this.uids.has(uid);
    },

    anchor(uid: string): void {
        this.anchorUid = uid;
    },

    toggle(uid: string, clickCount = 1): void {
        if (clickCount > 1) return;

        this.anchor(uid);

        const index = orderedItems.value.findIndex(function (item) {
            return (item.uid === uid);
        });

        selectionBindings.engine?.toggle(index);
    },

    selectRange(uid: string): void {
        const items = orderedItems.value;
        const end = items.findIndex(function (item) {
            return (item.uid === uid);
        });

        if (end < 0) return;

        const anchorUid = this.anchorUid;
        const anchor = items.findIndex(function (item) {
            return item.uid === anchorUid;
        });

        if (anchor < 0) this.anchor(uid);

        selectionBindings.engine?.clear();
        selectionBindings.engine?.selectRange(anchor < 0 ? end : anchor, end);
    },

    clear(): void {
        this.anchorUid = null;

        selectionBindings.engine?.clear();
    },
});

watch(
    orderedItems,
    function (items) {
        if (!items.some(function (item) {
            return (item.uid === selection.anchorUid);
        })) {
            selection.anchorUid = null;
        }
    },
);

watch(
    function () {
        return (selectionBindings.state?.marqueeing);
    },
    function (active) {
        if (active) {
            gridRoot.value?.focus({
                preventScroll: true,
            });
        }
    },
);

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

    get hasSelection() {
        return selection.uids.size > 0;
    },

    selectionSummary: computed(() => ({
        count: selection.uids.size,
        bytes: props.items.reduce(function (total, item) { return (total + (selection.uids.has(item.uid) ? item.size : 0)); }, 0),
    })),

    get copyUids(): string[] {
        if (selectionBindings.selected.length) {
            return selectionBindings.selected;
        }

        const uid = navigation.focusedUid();
        return uid ? [uid] : [];
    },

    openFocused(): void {
        const uid = navigation.focusedUid();
        if (uid) {
            const item = props.items.find(item => item.uid === uid);
            if (item) emit("open", item);
            return;
        }

        const first = virtualizer.visibleSections[0];
        if (first) navigation.focusAt(first, 0);
    },

    focusItem,
    orderedItems,

    clearSelection: function () {
        return (selection.clear());
    },

    selectAll: function () {
        return (selectionBindings.engine?.selectAll());
    },
});

// endregion

// region --- Drag to Move ---------------------------------------------------------------------------------------------
type GridMovePayload = {
    items: SpaceItem[]
    uids: string[]
    sourceTarget: string
};

function moveDestination(row: HTMLElement): string | undefined {
    if (row.dataset.spaceCollection) {
        return `co-${row.dataset.spaceCollection}`;
    }

    if (row.dataset.slot === "scroll-area-viewport") {
        return props.selectedFolder?.uid;
    }

    return row.dataset.treeId ?? row.dataset.spaceFolder;
}

const dragMove = reactive(useDroppable<GridMovePayload, HTMLElement>({
    element: function () { return (gridRoot.value?.closest<HTMLElement>("[data-slot=page]")); },

    config: {
        getPayload(event) {
            if (props.isTrash || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) {
                return null;
            }

            if (!gridRoot.value?.contains(event.target)) {
                return null;
            }

            if (event.target.closest("button, input, a, [role=checkbox]")) {
                return null;
            }

            const uid = event.target.closest<HTMLElement>("[data-item-uid]")?.dataset.itemUid;

            if (!uid) return null;

            const item = props.items.find(function (candidate) { return (candidate.uid === uid); });

            if (!item) return null;

            const items = selection.includesMultiple(item.uid)
                ? [item, ...props.items.filter(function (candidate) { return (candidate.uid !== item.uid && selection.uids.has(candidate.uid)); })]
                : [item];

            return {
                items: items,
                uids: items.map(function (candidate) { return (candidate.uid); }),
                sourceTarget: props.selectedFolder?.uid ?? `co-${item.collectionUid}`,
            };
        },

        canDrop(payload, row) {
            const target = moveDestination(row);

            return !!target && target !== payload.sourceTarget && props.canMove(payload.uids, target);
        },

        drag: {
            suppressClick: true,
            autoScroll: true,
        },
        events: {
            onDrop(payload, row) {
                const target = moveDestination(row);

                if (target) emit("move", payload.uids, target);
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
const moveFolderUid = computed(() => moveRow.value && !sidebarMoveRow.value ? moveDestination(moveRow.value) : null);
const enteredFolderUid = computed(() => {
    const payload = dragMove.state?.payload;
    const uid = props.selectedFolder?.uid;

    return payload && uid && uid !== payload.sourceTarget ? uid : null;
});

watch(
    enteredFolderUid,
    function (uid, _, onCleanup) {
        const viewport = gridRoot.value?.closest<HTMLElement>("[data-slot=scroll-area-viewport]");

        if (uid && viewport && dragMove.engine) {
            onCleanup(dragMove.engine.registerTarget(viewport, viewport));
        }
    },
    {
        flush: "post",
    },
);

watch(
    moveFolderUid,
    function (uid, _, onCleanup) {
        if (!uid || uid === props.selectedFolder?.uid) return;

        const timer = setTimeout(
            function () {
                const folder = props.items.find(function (item) { return (item.uid === uid && item.type === "folder"); });

                if (folder && uid !== props.selectedFolder?.uid && dragMove.state?.canDropHere) {
                    emit("enter-folder", folder.uid);
                }
            },
            2000,
        );

        onCleanup(function () { return (clearTimeout(timer)); });
    },
);

// endregion

// region --- Keyboard Navigation --------------------------------------------------------------------------------------
function focusItem(uid: string): boolean {
    for (const section of virtualizer.visibleSections) {
        const index = section.items.findIndex(item => item.uid === uid);
        if (index >= 0) return navigation.focusAt(section, index);
    }
    return false;
}

const lastFocusedUid = shallowRef<string | null>(null);
const tabUid = computed(() => {
    const uid = lastFocusedUid.value;
    return uid && props.items.some(item => item.uid === uid) ? uid : orderedItems.value[0]?.uid;
});
const tabOnRoot = computed(() => !!tabUid.value && !virtualizer.visibleSections.some(section =>
    section.state?.items.some(({ item }) => item.uid === tabUid.value),
));

const navigation = reactive({
    pendingUid: null as string | null,

    focusedUid(): string | undefined {
        return gridRoot.value?.querySelector<HTMLElement>("[data-item-uid]:focus-within")?.dataset.itemUid;
    },

    focusOnPointerClick(section: (typeof virtualizer.sections)[number], index: number, clickCount: number): void {
        if (clickCount > 0) this.focusAt(section, index);
    },

    move(section: (typeof virtualizer.sections)[number], index: number, axis: "row" | "column", step: -1 | 1, extendSelection = false): void {
        const columns = section.state?.columns ?? 1;
        const column = index % columns;
        const rowStart = index - column + step * columns;
        let target = section;
        let next = axis === "row" ? rowStart : index + step;

        if (next < 0 || next >= section.items.length) {
            const sections = virtualizer.visibleSections;
            const adjacent = sections[sections.indexOf(section) + step];

            if (!adjacent) return;

            target = adjacent;
            const last = target.items.length - 1;
            const width = target.state?.columns ?? 1;

            next = step > 0 ? 0 : last;
            if (axis === "row") next -= next % width;
        }

        if (axis === "row") {
            const width = target.state?.columns ?? 1;

            next = Math.min(next + Math.min(column, width - 1), target.items.length - 1);
        }

        if (this.focusAt(target, next) && extendSelection) {
            if (selection.anchorUid === null) selection.anchor(section.items[index].uid);
            selection.selectRange(target.items[next].uid);
        }
    },

    focusAt(section: (typeof virtualizer.sections)[number], index: number): boolean {
        this.pendingUid = null;
        const uid = section.items[index].uid;
        const card = section.element?.querySelector<HTMLElement>(`[data-item-index="${index}"]`);

        if (card?.dataset.itemUid === uid) {
            card.focus({
                preventScroll: true,
            });
            card.scrollIntoView({
                block: "nearest",
                inline: "nearest",
            });

            return true;
        }

        this.pendingUid = uid;
        if (section.engine) {
            section.engine.scrollToIndex(index);
        } else {
            void nextTick(() => {
                if (this.pendingUid === uid && section.items[index]?.uid === uid) {
                    section.engine?.scrollToIndex(index);
                }
            });
        }

        return true;
    },

    focusOnMount(uid: string, element: unknown): void {
        if (uid !== this.pendingUid || !(element instanceof HTMLElement)) {
            return;
        }

        this.pendingUid = null;

        element.focus({
            preventScroll: true,
        });
    },
});
// endregion

</script>

<template>
    <div
        ref="gridRoot"
        class="relative flex flex-col select-none outline-none"
        :class="{ 'flex-1': props.items.length }"
        :tabindex="tabOnRoot ? 0 : -1"
        @focus.self="tabOnRoot && tabUid && !selectionBindings.state?.marqueeing && focusItem(tabUid)"
        @blur.self="navigation.pendingUid = null"
        @pointerup.capture.left.exact="!dragMove.state?.dragging && !selectionBindings.marquee && gridRoot?.hasPointerCapture($event.pointerId) && selection.clear()"
        @dragstart.prevent>
        <Teleport v-if="sidebarMoveRow" :to="sidebarMoveRow">
            <Dropzone type="fullscreen" :icon="null" label="Move here" class="pointer-events-none" />
        </Teleport>

        <Teleport to="body">
            <div v-if="dragMove.state?.point && dragMove.state.payload" class="pointer-events-none fixed top-0 left-0 z-overlay w-24"
                 :style="{ transform: `translate(${dragMove.state.point.x + 12}px, ${dragMove.state.point.y + 12}px)` }"
                 aria-hidden="true">
                <FileSelectionPreview :items="dragMove.state.payload.items" :show-item-count="dragMove.state.payload.items.length > 1" />
            </div>
        </Teleport>

        <section v-for="section in virtualizer.visibleSections" :key="section.label" class="mx-4 mb-4">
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
                                'brightness-50': selection.uids.size > 0 && !selection.uids.has(item.uid) && item.uid !== props.hoveredFolderUid && item.uid !== moveFolderUid,
                            }"
                            :style="style"
                            :selected="selection.uids.has(item.uid)"
                            :data-item-index="index"
                            :data-item-uid="item.uid"
                            :data-space-folder="item.type === 'folder' && !props.isTrash ? item.uid : undefined"
                            :tabindex="item.uid === tabUid ? 0 : -1"
                            @focusin="lastFocusedUid = item.uid"
                            @click.exact="selection.anchor(item.uid)"
                            @click.shift.exact="selection.selectRange(item.uid)"
                            @click.meta.exact="selection.toggle(item.uid, $event.detail)"
                            @dblclick.exact="emit('open', item)"
                            @contextmenu.stop
                            @vue:mounted="navigation.focusOnMount(item.uid, $event.el)"
                            @keydown.left.self.exact.prevent="navigation.move(section, index, 'column', -1)"
                            @keydown.right.self.exact.prevent="navigation.move(section, index, 'column', 1)"
                            @keydown.up.self.exact.prevent="navigation.move(section, index, 'row', -1)"
                            @keydown.down.self.exact.prevent="navigation.move(section, index, 'row', 1)"
                            @keydown.left.self.shift.exact.prevent="navigation.move(section, index, 'column', -1, true)"
                            @keydown.right.self.shift.exact.prevent="navigation.move(section, index, 'column', 1, true)"
                            @keydown.up.self.shift.exact.prevent="navigation.move(section, index, 'row', -1, true)"
                            @keydown.down.self.shift.exact.prevent="navigation.move(section, index, 'row', 1, true)"
                            @keydown.enter.self.exact="emit('open', item)"
                            @keydown.space.self.shift.exact.prevent="selection.toggle(item.uid)"
                            @keydown.space.self.exact="if (item.type !== 'folder') {
                                $event.preventDefault();
                                emit('open', item);
                            }"
                            @pointerdown.stop
                            @mousedown.shift.exact.prevent>
                            <Dropzone v-if="item.type === 'folder'" type="fullscreen" :visible="item.uid === props.hoveredFolderUid" class="pointer-events-none" />
                            <Dropzone v-if="item.type === 'folder'" type="fullscreen" :visible="item.uid === moveFolderUid" :icon="FolderInput" label="Move here" class="pointer-events-none" />

                            <!-- Item preview and details -->
                            <GridItemContent>
                                <FilePreview
                                    ref="filePreview"
                                    :key="`file-preview-${item.uid}`"
                                    :item="item" />

                                <!-- Select item -->
                                <Checkbox
                                    tabindex="-1"
                                    class="absolute top-2 right-2 z-10 size-5 rounded-full"
                                    :class="{ '[@media(hover:hover)]:opacity-0 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100': !selection.uids.size }"
                                    :model-value="selection.uids.has(item.uid)"
                                    :aria-label="`Select ${item.name}`"
                                    @click.stop="navigation.focusOnPointerClick(section, index, $event.detail)"
                                    @dblclick.stop
                                    @update:model-value="selection.toggle(item.uid)" />

                                <div class="pointer-events-none absolute right-2 bottom-2 flex flex-col items-end gap-1 text-2xs text-foreground text-shadow-[1px_1px_1px_#000c] group">
                                    <span v-if="item.extension" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100">{{ item.extension.toUpperCase() }}</span>
                                    <span v-if="item.sizeFormatted" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100">{{ item.sizeFormatted }}</span>
                                    <span v-if="item.dimensions" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100">{{ item.dimensions }}</span>
                                    <span v-if="item.durationFormatted" class="tabular-nums">{{ item.durationFormatted }}</span>
                                </div>
                            </GridItemContent>

                            <!-- Item name -->
                            <GridItemLabel variant="below" class="flex items-center gap-2 px-0.5">
                                <component :is="mediaIcons[item.type]" class="size-3 shrink-0" aria-hidden="true" />

                                <!-- Item name -->
                                <TruncateMiddle class="flex-1" optimize>{{ item.name }}</TruncateMiddle>
                            </GridItemLabel>
                        </GridItem>
                    </ContextMenuTrigger>

                    <ContextMenuContent data-block-hotkeys="open-parent-folder open-focused-item select-all-items copy-items delete-items paste-items move-items-here focus-item-search">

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

                            <!-- Open -->
                            <ActionOpen
                                ref="actionOpen"
                                :key="`action-open-${item.uid}`"
                                type="contextMenuItem"
                                :title="item.type === 'folder' ? 'Open folder' : 'Preview file'"
                                :aria-label="item.type === 'folder' ? 'Open folder' : 'Preview file'"
                                :tooltip="true"
                                :disabled="props.isTrash && item.type === 'folder'"
                                @trigger="emit('open', item)" />

                            <!-- Rename -->
                            <ActionRename
                                v-if="!props.isTrash && !selection.includesMultiple(item.uid)"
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
                                :disabled="props.clipboardProcessing"
                                @trigger="emit('copy', selection.includesMultiple(item.uid) ? [...selection.uids] : [item.uid])" />

                            <!-- Paste here -->
                            <ActionPaste
                                ref="actionPaste"
                                :key="`action-paste-${item.uid}`"
                                type="contextMenuItem"
                                :title="item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                                :aria-label="item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                                :tooltip="true"
                                :disabled="!props.canPaste || props.clipboardProcessing"
                                @trigger="emit('paste', item)" />

                            <!-- Download -->
                            <ActionDownload
                                v-if="!props.isTrash && !selection.includesMultiple(item.uid) && (item.type === 'folder' || !item.resolutions.length)"
                                ref="actionDownload"
                                :key="`action-download-${item.uid}`"
                                type="contextMenuItem"
                                title="Download"
                                aria-label="Download"
                                :tooltip="true"
                                @trigger="item.type === 'folder' ? emit('download-zip', [item.uid]) : emit('download', item.uid, 'original')" />

                            <!-- Download -->
                            <ActionDownload
                                v-if="!props.isTrash && selection.includesMultiple(item.uid)"
                                ref="actionDownloadSelection"
                                :key="`action-download-selection-${item.uid}`"
                                type="contextMenuItem"
                                title="Download"
                                aria-label="Download"
                                :tooltip="true"
                                @trigger="emit('download-zip', [...selection.uids])" />
                        </ContextMenuIconRow>

                        <!-- Separator -->
                        <ContextMenuSeparator />

                        <!-- Download -->
                        <ContextMenuSub v-if="!props.isTrash && !selection.includesMultiple(item.uid) && item.type !== 'folder' && item.resolutions.length">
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
                            v-if="!props.isTrash && (item.type === 'image' || item.type === 'video') && !selection.includesMultiple(item.uid)"
                            ref="actionGenerateTags"
                            :key="`action-generate-tags-${item.uid}`"
                            type="contextMenuItem"
                            title="Generate Tags"
                            aria-label="Generate Tags"
                            :tooltip="false"
                            @trigger="emit('generate-tags', item.uid)" />

                        <!-- Save Hash -->
                        <ActionSaveHash
                            v-if="!props.isTrash && item.type !== 'folder' && !selection.includesMultiple(item.uid)"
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
                            @trigger="selection.includesMultiple(item.uid)
                                ? emit('delete-selection', [...selection.uids])
                                : emit('delete', { uid: item.uid, name: item.name })" />

                        <!-- Delete Permanently -->
                        <ActionDeletePermanently
                            v-if="props.isTrash"
                            ref="actionDeletePermanently"
                            :key="`action-delete-permanently-${item.uid}`"
                            type="contextMenuItem"
                            title="Delete Permanently"
                            aria-label="Delete Permanently"
                            :tooltip="false"
                            @trigger="selection.includesMultiple(item.uid)
                                ? emit('delete-selection-permanently', [...selection.uids])
                                : emit('delete-permanently', { uid: item.uid, name: item.name })" />
                    </ContextMenuContent>
                </ContextMenu>
            </Grid>
        </section>

        <div
            v-if="selectionBindings.marquee"
            class="pointer-events-none absolute z-30 rounded-md border border-accent/50 bg-accent/5"
            :style="{ left: selectionBindings.marquee.x + 'px', top: selectionBindings.marquee.y + 'px', width: selectionBindings.marquee.width + 'px', height: selectionBindings.marquee.height + 'px' }"
            aria-hidden="true" />
    </div>
</template>

<style></style>
