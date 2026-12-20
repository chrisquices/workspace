<script setup lang="ts">
import { FolderInput } from "@lucide/vue";
import { Caption } from "@/components/primitives/caption";
import { Dropzone } from "@/components/primitives/dropzone";
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from "@/components/primitives/grid";
import { TruncateMiddle } from "@/components/primitives/truncate-middle";
import { FilePreview } from "@/components/blocks/file";
import { mediaIcons } from "@/lib/media";
import { ContextMenu, ContextMenuTrigger } from "@/components/primitives/context-menu";
import SpaceItemContextMenuContent from "@/pages/Spaces/partials/SpaceItemContextMenuContent.vue";
import type { ParagonClipboard } from "@/lib/paragon";
import type { SpaceItem, SpaceItemsView } from "@/types/space";

const props = defineProps<{
    view: SpaceItemsView
    size: number
    hoveredFolderUid?: string
    moveFolderUid?: string
    isTrash: boolean
    clipboard: ParagonClipboard | null
}>();

const emit = defineEmits<{
    rename: [item: SpaceItem]
}>();
</script>

<template>
    <section v-for="section in props.view.visibleSections" :key="section.label" class="mx-4 mb-4">
        <div class="flex items-center gap-3">

            <!-- Item group -->
            <Caption as="h2">
                <span class="sr-only">Item group</span>
                <span>{{ section.label }}</span>
            </Caption>

            <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
        </div>

        <!-- Items in this group -->
        <Grid :ref="section.setElement" as="ul" :item-size="`${props.size}rem`" class="mt-2 gap-4" :style="section.state?.containerStyle">

            <!-- Item Actions -->
            <ContextMenu v-for="{ item, index, style } in section.state?.items ?? []" :key="item.uid">
                <ContextMenuTrigger as-child :disabled="!props.clipboard" @contextmenu.stop>
                    <GridItem as="li" class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus-visible:outline-2 focus-visible:outline-ring" :class="{ 'brightness-50': props.view.selection.selectedCount > 1 && !props.view.selection.selectedKeys.has(item.uid) && item.uid !== props.hoveredFolderUid && item.uid !== props.moveFolderUid }" :style="style" v-bind="props.view.cards.itemAttrs(item, index)" :selected="props.view.selection.selectedKeys.has(item.uid)" @dblclick.exact="props.view.cards.open(item)">

                        <!-- Item preview and details -->
                        <GridItemContent>
                            <FilePreview
                                ref="filePreview"
                                :key="`file-preview-${item.uid}`"
                                play-on-hover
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
                            <Dropzone type="fullscreen" class="pointer-events-none" :icon="FolderInput" label="Move here" :visible="item.uid === props.moveFolderUid" />
                        </GridItemOverlay>

                        <!-- Item name -->
                        <GridItemLabel variant="below" class="flex items-center gap-2 px-0.5">
                            <component :is="mediaIcons[item.type]" class="size-3 shrink-0" aria-hidden="true" />

                            <!-- Item name -->
                            <TruncateMiddle class="flex-1" optimize>{{ item.name }}</TruncateMiddle>
                        </GridItemLabel>
                    </GridItem>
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
        </Grid>
    </section>

    <div
        v-if="props.view.selection.marquee"
        class="pointer-events-none absolute z-30 rounded-md border border-accent/50 bg-accent/5"
        :style="{ left: props.view.selection.marquee.x + 'px', top: props.view.selection.marquee.y + 'px', width: props.view.selection.marquee.width + 'px', height: props.view.selection.marquee.height + 'px' }"
        aria-hidden="true" />
</template>

<style></style>
