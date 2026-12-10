<script setup lang="ts">
import { Download, Image, File } from "@lucide/vue";
import { computed, reactive, shallowRef, useTemplateRef, watch, type ComponentPublicInstance } from "vue";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import { Caption } from "workspace-packages/ui/caption";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { ContextMenu, ContextMenuContent, ContextMenuIconRow, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { toast } from "workspace-packages/ui/toast";
import { FilePreview } from "@/components/File";
import { mediaIcons } from "@/lib/media";
import ActionOpen from "@/pages/Spaces/partials/ActionOpen.vue";
import ActionRename from "@/pages/Spaces/partials/ActionRename.vue";
import ActionCopy from "@/pages/Spaces/partials/ActionCopy.vue";
import ActionPaste from "@/pages/Spaces/partials/ActionPaste.vue";
import ActionDownload from "@/pages/Spaces/partials/ActionDownload.vue";
import ActionDownloadZip from "@/pages/Spaces/partials/ActionDownloadZip.vue";
import ActionGenerateTags from "@/pages/Spaces/partials/ActionGenerateTags.vue";
import ActionSaveHash from "@/pages/Spaces/partials/ActionSaveHash.vue";
import ActionMoveToTrash from "@/pages/Spaces/partials/ActionMoveToTrash.vue";
import ActionDeletePermanently from "@/pages/Spaces/partials/ActionDeletePermanently.vue";
import type { DownloadFormat, SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    itemSize: number
    isTrash: boolean
    canPaste: boolean
    clipboardProcessing: boolean
}>();

const emit = defineEmits<{
    "open": [item: SpaceItem]
    "copy": [uids: string[]]
    "paste": [item: SpaceItem]
    "generate-tags": [uid: string]
    "save-hash": [uid: string]
    "rename": [item: SpaceItem]
    "move-to-trash": [item: Pick<SpaceItem, "uid" | "name">]
    "move-selection-to-trash": [uids: string[]]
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

            include(item: SpaceItem) { return item.type === "folder"; },
        },
        {
            label: "Files",

            include(item: SpaceItem) { return item.type !== "folder"; },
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

                        getItemKey: function (item) { return (item.uid); },
                    },
                    layout: {
                        strategy: "virtual",
                    },
                    viewport: {
                        scrollElement: element.value?.closest<HTMLElement>("[data-slot=\"scroll-area-viewport\"]") ?? undefined,
                    },
                    events: {
                        onError: function (error) { return (toast.error(error.message)); },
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
        return this.sections.filter(function (section) { return (section.items.length > 0); });
    },
});

// endregion

// region --- Selection ------------------------------------------------------------------------------------------------
const gridRoot = useTemplateRef<HTMLElement>("gridRoot");
const orderedItems = computed(() => virtualizer.sections.flatMap(function (section) { return (section.items); }));
const selectionBindings = reactive(useSelection<string>({
    element: gridRoot,

    config: function () {
        const items = orderedItems.value;

        return {
            items: {
                count: items.length,

                getItemKey: function (index) { return (items[index].uid); },

                selector: "[data-item-uid]",

                getItemIndex: function (element) { return (items.findIndex(function (item) { return (item.uid === element.getAttribute("data-item-uid")); })); },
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

        const index = orderedItems.value.findIndex(function (item) { return (item.uid === uid); });

        selectionBindings.engine?.toggle(index);
    },

    selectRange(uid: string): void {
        const items = orderedItems.value;
        const end = items.findIndex(function (item) { return (item.uid === uid); });

        if (end < 0) return;

        const anchorUid = this.anchorUid;
        const anchor = items.findIndex(function (item) { return item.uid === anchorUid; });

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
        if (!items.some(function (item) { return (item.uid === selection.anchorUid); })) {
            selection.anchorUid = null;
        }
    },
);

watch(
    function () { return (selectionBindings.state?.marqueeing); },
    function (active) {
        if (active) {
            gridRoot.value?.focus({
                preventScroll: true,
            });
        }
    },
);

defineExpose({
    get hasSelection() { return selection.uids.size > 0; },

    get copyUids(): string[] {
        if (selectionBindings.selected.length) {
            return selectionBindings.selected;
        }

        const card = gridRoot.value?.querySelector<HTMLElement>("[data-item-uid]:focus-within");

        return card?.dataset.itemUid ? [card.dataset.itemUid] : [];
    },

    focusItem(uid: string): boolean {
        for (const section of virtualizer.visibleSections) {
            const index = section.items.findIndex(function (item) { return (item.uid === uid); });

            if (index >= 0) {
                return navigation.focusAt(section, index);
            }
        }

        return false;
    },

    clearSelection: function () { return (selection.clear()); },

    selectAll: function () { return (selectionBindings.engine?.selectAll()); },
});

// endregion

// region --- Keyboard Navigation --------------------------------------------------------------------------------------
const navigation = reactive({
    pendingUid: null as string | null,

    focusOnPointerClick(section: (typeof virtualizer.sections)[number], index: number, clickCount: number): void {
        if (clickCount > 0) this.focusAt(section, index);
    },

    move(section: (typeof virtualizer.sections)[number], index: number, axis: "row" | "column", step: -1 | 1): void {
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

        this.focusAt(target, next);
    },

    focusAt(section: (typeof virtualizer.sections)[number], index: number): boolean {
        this.pendingUid = null;
        const card = section.element?.querySelector<HTMLElement>(`[data-item-index="${index}"]`);

        if (card) {
            card.focus({
                preventScroll: true,
            });
            card.scrollIntoView({
                block: "nearest",
                inline: "nearest",
            });

            return true;
        }

        if (!section.engine) return false;

        this.pendingUid = section.items[index].uid;

        section.engine.scrollToIndex(index);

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
        class="relative flex flex-1 flex-col select-none outline-none"
        tabindex="-1"
        @pointerup.capture.left.exact="!selectionBindings.marquee && gridRoot?.hasPointerCapture($event.pointerId) && selection.clear()">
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
                            class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus:ring-1 focus:ring-accent/20 focus:bg-accent/18"
                            :class="{ 'brightness-50': selection.uids.size > 0 && !selection.uids.has(item.uid) }"
                            :style="style"
                            :selected="selection.uids.has(item.uid)"
                            :data-item-index="index"
                            :data-item-uid="item.uid"
                            :data-space-folder="item.type === 'folder' && !props.isTrash ? item.uid : undefined"
                            tabindex="0"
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
                            @keydown.enter.self.exact="emit('open', item)"
                            @keydown.space.self.exact="if (item.type !== 'folder') {
                                $event.preventDefault();
                                emit('open', item);
                            }"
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

                    <ContextMenuContent data-block-hotkeys="select-all-items copy-items paste-items move-items-here">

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
                                :tooltip="true"
                                :disabled="props.isTrash && item.type === 'folder'"
                                :title="item.type === 'folder' ? 'Open folder' : 'Preview file'"
                                :aria-label="item.type === 'folder' ? 'Open folder' : 'Preview file'"
                                @trigger="emit('open', item)" />

                            <!-- Rename -->
                            <ActionRename
                                v-if="!props.isTrash && !selection.includesMultiple(item.uid)"
                                ref="actionRename"
                                :key="`action-rename-${item.uid}`"
                                type="contextMenuItem"
                                :tooltip="true"
                                title="Rename"
                                aria-label="Rename"
                                @trigger="emit('rename', item)" />

                            <!-- Copy -->
                            <ActionCopy
                                v-if="!props.isTrash"
                                ref="actionCopy"
                                :key="`action-copy-${item.uid}`"
                                type="contextMenuItem"
                                :tooltip="true"
                                :disabled="props.clipboardProcessing"
                                title="Copy"
                                aria-label="Copy"
                                @trigger="emit('copy', selection.includesMultiple(item.uid) ? [...selection.uids] : [item.uid])" />

                            <!-- Paste here -->
                            <ActionPaste
                                ref="actionPaste"
                                :key="`action-paste-${item.uid}`"
                                type="contextMenuItem"
                                :tooltip="true"
                                :disabled="!props.canPaste || props.clipboardProcessing"
                                :title="item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                                :aria-label="item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                                @trigger="emit('paste', item)" />

                            <!-- Download -->
                            <ActionDownload
                                v-if="!props.isTrash && !selection.includesMultiple(item.uid) && (item.type === 'folder' || !item.resolutions.length)"
                                ref="actionDownload"
                                :key="`action-download-${item.uid}`"
                                type="contextMenuItem"
                                :tooltip="true"
                                title="Download"
                                aria-label="Download"
                                @trigger="item.type === 'folder' ? emit('download-zip', [item.uid]) : emit('download', item.uid, 'original')" />

                            <!-- Download ZIP -->
                            <ActionDownloadZip
                                v-if="!props.isTrash && selection.includesMultiple(item.uid)"
                                ref="actionDownloadZip"
                                :key="`action-download-zip-${item.uid}`"
                                type="contextMenuItem"
                                :tooltip="true"
                                title="Download ZIP"
                                aria-label="Download ZIP"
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
                            :tooltip="false"
                            title="Generate Tags"
                            aria-label="Generate Tags"
                            @trigger="emit('generate-tags', item.uid)" />

                        <!-- Save Hash -->
                        <ActionSaveHash
                            v-if="!props.isTrash && item.type !== 'folder' && !selection.includesMultiple(item.uid)"
                            ref="actionSaveHash"
                            :key="`action-save-hash-${item.uid}`"
                            type="contextMenuItem"
                            :tooltip="false"
                            title="Save Hash"
                            aria-label="Save Hash"
                            @trigger="emit('save-hash', item.uid)" />

                        <!-- Move to Trash -->
                        <ActionMoveToTrash
                            v-if="!props.isTrash"
                            ref="actionMoveToTrash"
                            :key="`action-move-to-trash-${item.uid}`"
                            type="contextMenuItem"
                            :tooltip="false"
                            title="Move to Trash"
                            aria-label="Move to Trash"
                            @trigger="selection.includesMultiple(item.uid)
                                ? emit('move-selection-to-trash', [...selection.uids])
                                : emit('move-to-trash', { uid: item.uid, name: item.name })" />

                        <!-- Delete permanently -->
                        <ActionDeletePermanently
                            v-if="props.isTrash"
                            ref="actionDeletePermanently"
                            :key="`action-delete-permanently-${item.uid}`"
                            type="contextMenuItem"
                            :tooltip="false"
                            title="Delete permanently"
                            aria-label="Delete permanently"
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
