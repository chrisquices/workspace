<script setup lang="ts">
import { Clock, Folder, Image, Music, Video } from "@lucide/vue";
import { computed, reactive, useTemplateRef } from "vue";
import type { VirtualizerRect } from "workspace-packages/ui-engines/virtualize";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Spinner } from "workspace-packages/ui/spinner";
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from "workspace-packages/ui/grid";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview } from "@/components/File";
import FilesSectionHeading from "@/components/FilesSectionHeading.vue";
import FilesGridVirtualizer from "@/pages/Spaces/partials/FilesGridVirtualizer.vue";
import type { SpaceItem, SpaceItemSection } from "@/types/space";
import ContextMenuFileItems from "@/pages/Spaces/partials/ContextMenuFileItems.vue";

const props = defineProps<{
    config: Omit<InstanceType<typeof ContextMenuFileItems>["$props"], "item">
    sections: SpaceItemSection[]
    itemSize: number
    selectedUids: string[]
    recentlyCopiedOrMovedItemUids: ReadonlySet<string>
    focusedUid?: string | null
    animatedUid?: string | null
}>();

const emit = defineEmits<{
    "focus": [uid: string]
    "clear-focus": []
    "toggle": [index: number, previouslyFocusedUid?: string | null]
    "select-range": [index: number]
    "hover": [item: SpaceItem, event: PointerEvent]
    "hover-end": []
    "open": [item: SpaceItem]
    "open-file-viewer": [uid: string]
}>();

const gridRoot = useTemplateRef<HTMLElement>("gridRoot");
const columns = computed(function () {
    return gridNavigation.sections?.find(function (section) {
        return section.state !== null;
    })?.state?.columns ?? 1;
});
const gridNavigation = reactive({
    sections: useTemplateRef<InstanceType<typeof FilesGridVirtualizer>[]>("sectionViews"),

    getIndicesInRect(rect: VirtualizerRect): number[] {
        const root = gridRoot.value;

        if (!root) return [];

        const rootRect = root.getBoundingClientRect();

        return gridNavigation.sections?.flatMap(function (section) {
            if (!section.element || !section.engine) {
                return [];
            }

            const sectionRect = section.element.getBoundingClientRect();
            const x = rect.x - (sectionRect.left - rootRect.left - root.clientLeft + root.scrollLeft);
            const y = rect.y - (sectionRect.top - rootRect.top - root.clientTop + root.scrollTop);

            return section.engine
                .getIndicesInRect({
                    x: x,
                    y: y,
                    width: rect.width,
                    height: rect.height,
                })
                .map(function (index) {
                    return section.offset + index;
                });
        }) ?? [];
    },

    scrollToIndex(index: number): void {
        const section = gridNavigation.sections?.find(function (view) {
            return view.state && index >= view.offset && index < view.offset + view.state.count;
        });

        section?.engine?.scrollToIndex(index - section.offset);
    },

    getVerticalTarget(index: number, direction: -1 | 1, columns: number): number | undefined {
        if (props.sections.length < 2) return undefined;

        const sectionIndex = props.sections.findIndex(function (section) {
            return index >= section.offset && index < section.offset + section.items.length;
        });
        const section = props.sections[sectionIndex];

        if (!section) return undefined;

        const localIndex = index - section.offset;
        const column = localIndex % columns;
        const rowStart = (Math.floor(localIndex / columns) + direction) * columns;

        if (rowStart >= 0 && rowStart < section.items.length) {
            return section.offset + Math.min(rowStart + column, section.items.length - 1);
        }

        const adjacent = props.sections[sectionIndex + direction];

        if (!adjacent) return index;

        const adjacentRow = direction === 1 ? 0 : Math.floor((adjacent.items.length - 1) / columns) * columns;

        return adjacent.offset + Math.min(adjacentRow + column, adjacent.items.length - 1);
    },
});

defineExpose({
    columns: columns,
    getIndicesInRect: gridNavigation.getIndicesInRect,
    scrollToIndex: gridNavigation.scrollToIndex,
    getVerticalTarget: gridNavigation.getVerticalTarget,
});

const emptyArea = reactive({
    startX: 0,
    startY: 0,

    start(event: PointerEvent): void {
        this.startX = event.clientX;
        this.startY = event.clientY;
    },

    click(event: MouseEvent): void {
        if (event.detail === 0 || Math.abs(event.clientX - this.startX) >= 4 || Math.abs(event.clientY - this.startY) >= 4) {
            return;
        }

        emit("clear-focus");
        gridRoot.value?.focus({
            preventScroll: true,
        });
    },
});

const gridItems = reactive({
    focusItem(event: MouseEvent, uid: string): void {
        emit("focus", uid);

        if (event.currentTarget instanceof HTMLElement) {
            event.currentTarget.focus({
                preventScroll: true,
            });
        }
    },

    focusItemFromCheckbox(event: MouseEvent): void {
        if (!event.detail || !(event.currentTarget instanceof HTMLElement)) {
            return;
        }

        event.currentTarget
            .closest<HTMLElement>("[data-space-item]")
            ?.focus({
                preventScroll: true,
            });
    },

    toggleWithMeta(event: MouseEvent, index: number, uid: string): void {
        if (event.detail > 1) return;

        emit("toggle", index, props.focusedUid);
        gridItems.focusItem(event, uid);
    },

    selectWithShift(event: MouseEvent, index: number): void {
        if (event.detail > 1) return;

        emit("select-range", index);
    },

    preserveItemFocus(event: PointerEvent): void {
        if (event.target instanceof Element && event.target.closest("button, input, [role=\"checkbox\"]")) {
            return;
        }

        event.preventDefault();
    },
});
</script>

<template>
    <div
        ref="gridRoot"
        class="relative mt-2 mx-4 mb-4 flex flex-1 flex-col gap-3 outline-none select-none"
        tabindex="0"
        @click.self.exact="emptyArea.click($event)"
        @pointerdown.self="emptyArea.start($event)">
        <FilesGridVirtualizer
            v-for="section in props.sections"
            ref="sectionViews"
            :key="section.label"
            :offset="section.offset"
            :items="section.items">
            <template #default="{state, setElement}">
                <FilesSectionHeading :label="section.label" />

                <!-- File grid -->
                <Grid
                    :ref="setElement"
                    as="ul"
                    :item-size="`${props.itemSize}rem`"
                    class="relative content-start"
                    :style="state?.containerStyle"
                    @click.self.exact="emptyArea.click($event)"
                    @pointerdown.self="emptyArea.start($event)">

                    <!-- File context menu -->
                    <ContextMenu v-for="{item, index, style} in state?.items ?? []" :key="item.uid">
                        <ContextMenuTrigger as-child @contextmenu.stop>
                            <GridItem
                                as="li"
                                class="pt-1.5 px-1.5 pb-0"
                                :class="{
                                    'brightness-50': props.selectedUids.length > 0 && !props.selectedUids.includes(item.uid),
                                    'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 duration-150 ease-out': props.recentlyCopiedOrMovedItemUids.has(item.uid),
                                }"
                                :style="style"
                                interactive
                                :selected="props.selectedUids.includes(item.uid)"
                                :highlighted="props.focusedUid === item.uid"
                                :data-space-index="section.offset + index"
                                data-space-item
                                :data-space-file="item.uid"
                                :data-space-folder="item.type === 'folder' ? item.uid : undefined"
                                role="button"
                                tabindex="0"
                                @click.exact="gridItems.focusItem($event, item.uid)"
                                @click.shift.exact.stop="gridItems.selectWithShift($event, section.offset + index)"
                                @click.meta.exact.stop="gridItems.toggleWithMeta($event, section.offset + index, item.uid)"
                                @dblclick="emit('open', item)"
                                @focusin="emit('focus', item.uid)"
                                @keydown.enter.self="emit('open', item)"
                                @keydown.space.self.prevent.stop="emit('open-file-viewer', item.uid)"
                                @pointerdown.shift.exact="gridItems.preserveItemFocus($event)"
                                @pointerdown.meta.exact="gridItems.preserveItemFocus($event)"
                                @pointerenter="emit('hover', item, $event)"
                                @pointerleave="emit('hover-end')">

                                <!-- File preview -->
                                <GridItemContent>
                                    <FilePreview :animated="props.animatedUid === item.uid" :item="item" />
                                </GridItemContent>

                                <!-- File selection -->
                                <GridItemOverlay
                                    class="etched-surface pointer-events-none rounded-lg group-hover/grid-item:bg-transparent group-data-[drop-active]/grid-item:z-30 group-data-[drop-active]/grid-item:ring-2 group-data-[drop-active]/grid-item:ring-accent group-data-[drop-active]/grid-item:ring-inset">

                                    <!-- Generating tags -->
                                    <Spinner v-if="item.tagStatus === 'generating'" class="absolute top-3 z-20 size-4 text-blue" :class="props.selectedUids.length ? 'right-10' : 'right-3 group-hover/grid-item:right-10'" aria-label="Generating tags" />
                                    <Clock v-else-if="item.tagStatus === 'queued'" class="absolute top-3 z-20 size-4 text-blue" :class="props.selectedUids.length ? 'right-10' : 'right-3 group-hover/grid-item:right-10'" role="img" aria-label="Queued to generate tags" />

                                    <!-- Select files -->
                                    <Checkbox :class="[
                                        'pointer-events-auto absolute top-3 right-3 size-5 rounded-full',
                                        'data-[state=checked]:bg-accent data-[state=checked]:border-accent data-[state=checked]:text-accent-foreground',
                                        {'opacity-75': props.selectedUids.length > 0},
                                        {'opacity-0 group-hover/grid-item:opacity-75': !props.selectedUids.length},
                                    ]" :model-value="props.selectedUids.includes(item.uid)" @click.stop="gridItems.focusItemFromCheckbox($event)" @dblclick.stop @update:model-value="emit('toggle', section.offset + index)" />

                                    <div v-if="item.extension || item.sizeFormatted || item.dimensions || item.durationFormatted" class="pointer-events-none absolute inset-x-2 top-2 z-10 flex aspect-square flex-col items-end justify-end gap-1 p-2">
                                        <div v-if="item.extension || item.sizeFormatted || item.dimensions" class="flex flex-col items-end gap-1 opacity-0 transition-opacity duration-100 group-hover/grid-item:opacity-100 motion-reduce:transition-none">
                                            <span v-if="item.extension" class="text-2xs text-shadow-[1px_1px_1px_#000c]">{{ item.extension.toUpperCase() }}</span>
                                            <span v-if="item.sizeFormatted" class="text-2xs text-shadow-[1px_1px_1px_#000c]">{{ item.sizeFormatted }}</span>
                                            <span v-if="item.dimensions" class="text-2xs text-shadow-[1px_1px_1px_#000c]">{{ item.dimensions }}</span>
                                        </div>

                                        <span v-if="item.durationFormatted" class="text-2xs tabular-nums text-shadow-[1px_1px_1px_#000c]">{{ item.durationFormatted }}</span>
                                    </div>
                                </GridItemOverlay>

                                <!-- File name -->
                                <GridItemLabel variant="below" class="flex items-center gap-2 w-full" truncate>
                                    <Folder v-if="item.type === 'folder'" class="size-3" />
                                    <Image v-if="item.type === 'image'" class="size-3" />
                                    <Video v-if="item.type === 'video'" class="size-3" />
                                    <Music v-if="item.type === 'audio'" class="size-3" />

                                    <!-- File name -->
                                    <TruncateMiddle class="w-full" optimize>{{ item.name }}</TruncateMiddle>
                                </GridItemLabel>
                            </GridItem>
                        </ContextMenuTrigger>

                        <ContextMenuFileItems v-bind="props.config" @close-auto-focus.prevent :item="item" />
                    </ContextMenu>
                </Grid>
            </template>
        </FilesGridVirtualizer>
    </div>
</template>

<style></style>
