<script setup lang="ts">
import { useSpaceItems } from "@/pages/Spaces/space-grid";
import { FolderInput } from "@lucide/vue";
import { reactive } from "vue";
import { router } from "@inertiajs/vue3";
import { useTimeoutFn } from "@vueuse/core";
import { Caption } from "workspace-packages/ui/caption";
import { Dropzone } from "workspace-packages/ui/dropzone";
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from "workspace-packages/ui/grid";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview } from "@/components/File";
import { mediaIcons } from "@/lib/media";
import SpaceItemContextMenu from "@/pages/Spaces/partials/SpaceItemContextMenu.vue";
import type { ParagonClipboard } from "@/lib/paragon";
import { show as spaceShow } from "@/routes/spaces";
import type { SpaceGridEvents, SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    itemSize: number
    hoveredFolderUid?: string
    moveFolderUid?: string
    isTrash: boolean
    clipboard: ParagonClipboard | null
}>();

const emit = defineEmits<SpaceGridEvents>();

const grid = reactive(useSpaceItems(props, emit, "grid"));

const prefetch = reactive(useTimeoutFn(
    function (uid: string) {
        router.prefetch(spaceShow.url(`fo-${uid}`, {
            mergeQuery: {},
        }), {}, {
            cacheTags: ["space"],
        });
    },
    75,
    {
        immediate: false,
    },
));

defineExpose({
    cards: grid.cards,
});
</script>

<template>
    <div
        ref="itemsRoot"
        class="relative flex flex-col select-none outline-none"
        :class="{ 'flex-1': props.items.length }"
        v-bind="grid.cards.rootAttrs">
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
            <Grid :ref="section.setElement" as="ul" :item-size="`${props.itemSize}rem`" class="mt-2 gap-4" :style="section.state?.containerStyle">

                <!-- Item actions -->
                <SpaceItemContextMenu
                    v-for="{ item, index, style } in section.state?.items ?? []"
                    :key="item.uid"
                    :item="item"
                    :targets="grid.selection.targets(item.uid)"
                    :clipboard="props.clipboard"
                    :is-trash="props.isTrash"
                    @open="grid.cards.open(item)"
                    @rename="emit('rename', item)"
                    @delete="grid.cards.requestDelete(item.uid)">
                    <GridItem as="li" class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus-visible:outline-2 focus-visible:outline-ring" :class="{ 'brightness-50': grid.selection.selectedCount > 1 && !grid.selection.selectedKeys.has(item.uid) && item.uid !== props.hoveredFolderUid && item.uid !== props.moveFolderUid }" :style="style" v-bind="grid.cards.itemAttrs(item, index)" :selected="grid.selection.selectedKeys.has(item.uid)" @dblclick.exact="grid.cards.open(item)" @pointerenter="item.type === 'folder' && !props.isTrash && !$event.buttons && $event.pointerType !== 'touch' && prefetch.start(item.uid)" @pointerleave="prefetch.stop()">

                        <!-- Item preview and details -->
                        <GridItemContent>
                            <FilePreview
                                ref="filePreview"
                                :key="`file-preview-${item.uid}`"
                                :item="item"
                                play-on-hover />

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
                            <Dropzone type="fullscreen" class="pointer-events-none" :icon="FolderInput" label="Move here" :visible="item.uid === props.moveFolderUid" />
                        </GridItemOverlay>

                        <!-- Item name -->
                        <GridItemLabel variant="below" class="flex items-center gap-2 px-0.5">
                            <component :is="mediaIcons[item.type]" class="size-3 shrink-0" aria-hidden="true" />

                            <!-- Item name -->
                            <TruncateMiddle class="flex-1" optimize>{{ item.name }}</TruncateMiddle>
                        </GridItemLabel>
                    </GridItem>
                </SpaceItemContextMenu>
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
