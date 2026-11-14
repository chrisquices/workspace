<script setup lang="ts">
import { Folder, Image, Music, Video } from "@lucide/vue";
import { reactive } from "vue";
import type { VirtualizerState } from "workspace-packages/ui-engines/virtualize";
import { Badge } from "workspace-packages/ui/badge";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DotLoader } from "workspace-packages/ui/dot-loader";
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from "workspace-packages/ui/grid";
import FileName from "@/components/FileName.vue";
import { mediaIcons } from "@/lib/media";
import type { LibraryItem } from "@/types/library";

const props = defineProps<{
    state: VirtualizerState<LibraryItem> | null
    itemSize: number
    selectedUids: string[]
    recentUids: ReadonlySet<string>
    focusedUid?: string | null
    animatedUid?: string | null
    animatedLoadedUrl?: string | null
}>();

const emit = defineEmits<{
    "focus": [uid: string]
    "clear-focus": []
    "toggle": [index: number]
    "select-range": [index: number]
    "hover": [item: LibraryItem, event: PointerEvent]
    "hover-end": []
    "animation-error": []
    "animation-load": [item: LibraryItem]
    "open": [item: LibraryItem]
    "preview": [uid: string]
}>();

const emptyArea = reactive({
    startX: 0,
    startY: 0,

    start(event: PointerEvent): void {
        this.startX = event.clientX;
        this.startY = event.clientY;
    },

    click(event: MouseEvent): void {
        if (event.detail === 0 || Math.abs(event.clientX - this.startX) >= 4 || Math.abs(event.clientY - this.startY) >= 4) return;
        emit("clear-focus");
        if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
    },
});

function focusItem(event: MouseEvent, uid: string): void {
    emit("focus", uid);
    if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
}

function focusItemFromCheckbox(event: MouseEvent): void {
    if (!event.detail || !(event.currentTarget instanceof HTMLElement)) return;

    event.currentTarget.closest<HTMLElement>("[data-library-item]")?.focus({preventScroll: true});
}

function toggleWithMeta(event: MouseEvent, index: number): void {
    if (event.detail > 1) return;
    emit("toggle", index);
}

function selectWithShift(event: MouseEvent, index: number): void {
    if (event.detail > 1) return;
    emit("select-range", index);
}

function preserveRangeAnchor(event: PointerEvent): void {
    if (event.target instanceof Element && event.target.closest('button, input, [role="checkbox"]')) return;
    event.preventDefault();
}
</script>

<template>
    <Grid
        as="ul"
        :item-size="`${props.itemSize}rem`"
        class="relative flex-1 content-start select-none"
        :style="props.state?.containerStyle"
        tabindex="0"
        @pointerdown.self="emptyArea.start($event)"
        @click.self.exact="emptyArea.click($event)">

        <ContextMenu v-for="{item, index, style} in props.state?.items ?? []" :key="item.uid">
            <ContextMenuTrigger as-child @contextmenu.stop>
                <GridItem
                    as="li"
                    :class="{'brightness-50': props.selectedUids.length > 0 && !props.selectedUids.includes(item.uid) && item.type !== 'folder'}"
                    :style="style"
                    interactive
                    :selected="props.selectedUids.includes(item.uid)"
                    :highlighted="props.focusedUid === item.uid"
                    :data-library-index="index"
                    data-library-item
                    :data-library-file="item.uid"
                    :data-library-folder="item.type === 'folder' ? item.uid : undefined"
                    role="button"
                    tabindex="0"
                    @click.exact="focusItem($event, item.uid)"
                    @click.meta.exact.stop="toggleWithMeta($event, index)"
                    @pointerdown.shift.exact="preserveRangeAnchor($event)"
                    @click.shift.exact.stop="selectWithShift($event, index)"
                    @dblclick="emit('open', item)"
                    @focusin="emit('focus', item.uid)"
                    @keydown.enter.self="emit('open', item)"
                    @keydown.space.self.prevent.stop="emit('preview', item.uid)"
                    @pointerenter="emit('hover', item, $event)"
                    @pointerleave="emit('hover-end')">

                    <GridItemContent>

                        <Transition
                            mode="out-in"
                            enter-active-class="transition-opacity duration-200 motion-reduce:transition-none"
                            enter-from-class="opacity-0"
                            leave-active-class="transition-opacity duration-200 motion-reduce:transition-none"
                            leave-to-class="opacity-0">
                            <img v-if="item.thumbnailUrl && !item.thumbnailPending" :src="item.thumbnailUrl" alt="" decoding="async" width="500" height="500"
                                 class="size-full object-cover" draggable="false" loading="lazy">

                            <div v-else class="flex size-full items-center justify-center bg-surface-muted text-foreground-muted">
                                <DotLoader v-if="item.thumbnailPending" label="Generating thumbnail" />
                                <div v-else class="relative flex size-28 items-center justify-center">
                                    <component :is="mediaIcons[item.type]" class="size-10" />
                                </div>
                            </div>
                        </Transition>

                        <img
                            v-if="!item.thumbnailPending && props.animatedUid === item.uid && item.thumbnailAnimatedUrl"
                            :key="item.thumbnailAnimatedUrl"
                            :src="item.thumbnailAnimatedUrl"
                            alt=""
                            decoding="async"
                            class="pointer-events-none absolute inset-0 size-full object-cover"
                            :class="{'opacity-0': props.animatedLoadedUrl !== item.thumbnailAnimatedUrl}"
                            draggable="false"
                            @load="emit('animation-load', item)"
                            @error="emit('animation-error')">

                    </GridItemContent>

                    <GridItemOverlay class="pointer-events-none rounded-lg group-data-[drop-active]/grid-item:z-30 group-data-[drop-active]/grid-item:ring-2 group-data-[drop-active]/grid-item:ring-accent group-data-[drop-active]/grid-item:ring-inset"
                                     :class="{'library-item-pulse': props.recentUids.has(item.uid)}">

                        <Badge v-if="item.durationFormatted" variant="ghost" class="absolute left-2 top-2">
                            {{ item.durationFormatted }}
                        </Badge>

                        <Checkbox :class="[
                            'pointer-events-auto absolute top-3 right-3 size-5 rounded-full transition-all duration-200',
                            'data-[state=checked]:bg-accent data-[state=checked]:border-accent data-[state=checked]:text-accent-foreground',
                            {'opacity-75': props.selectedUids.length > 0},
                            {'opacity-0 group-hover/grid-item:opacity-75 transition-opacity': !props.selectedUids.length},
                        ]" :model-value="props.selectedUids.includes(item.uid)" @click.stop="focusItemFromCheckbox($event)" @dblclick.stop @update:model-value="emit('toggle', index)" />
                    </GridItemOverlay>

                    <GridItemLabel class="flex items-center gap-2 w-full" truncate>
                        <Folder v-if="item.type === 'folder'" class="size-3 shrink-0" />
                        <Image v-if="item.type === 'image'" class="size-3 shrink-0" />
                        <Video v-if="item.type === 'video'" class="size-3 shrink-0" />
                        <Music v-if="item.type === 'audio'" class="size-3 shrink-0" />
                        <FileName class="w-full" optimize>{{ item.name }}</FileName>
                    </GridItemLabel>
                </GridItem>
            </ContextMenuTrigger>

            <slot name="context-menu" :item="item" />
        </ContextMenu>
    </Grid>
</template>

<style></style>
