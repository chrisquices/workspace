<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useEventListener } from "@vueuse/core";
import { files, useSpaceActions } from "@/lib/file-actions";
import { FolderInput } from "@lucide/vue";
import { Dropzone } from "@/components/primitives/dropzone";
import { mediaIcons } from "@/lib/media";
import { ContextMenu, ContextMenuTrigger } from "@/components/primitives/context-menu";
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from "@/components/primitives/grid";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, tableSizes } from "@/components/primitives/table";
import type { SpaceItem } from "../space-browser";
import SpaceItemContextMenuContent from "./SpaceItemContextMenuContent.vue";

const props = defineProps<{ items: SpaceItem[]; mode: "grid" | "table"; size: number; moveFolderUid?: string; hoveredFolderUid?: string }>();
const emit = defineEmits<{ browse: [uid: string] }>();
// region --- Table layout
const rowSizes = Object.keys(tableSizes) as (keyof typeof tableSizes)[];
const rowSize = computed(() => rowSizes[props.size]);
// endregion

// region --- Selection and file actions
const actions = useSpaceActions();
const selected = ref(new Set<string>());
watch(() => props.items, items => {
    const visible = new Set(items.map(item => item.uid));
    for (const id of selected.value) if (!visible.has(id)) selected.value.delete(id);
});

function select(event: MouseEvent, item: SpaceItem) {
    if (event.metaKey || event.shiftKey) {
        if (selected.value.has(item.uid)) selected.value.delete(item.uid);
        else selected.value.add(item.uid);
    } else if (item.type === "folder") {
        emit("browse", item.uid);
    } else {
        selected.value = new Set([item.uid]);
    }
}

function targets(uid: string) {
    return selected.value.has(uid) ? [...selected.value] : [uid];
}

useEventListener(window, "keydown", event => {
    if (event.repeat || files.prompt || files.trash.length || files.processing) return;
    if (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable], [role=dialog], [role=menu]")) return;
    if (event.key === "Escape") selected.value.clear();
    if (!event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key === "a") {
        event.preventDefault();
        selected.value = new Set(props.items.map(item => item.uid));
    } else if (selected.value.size && key === "c") {
        event.preventDefault();
        actions.copy([...selected.value]);
    } else if (selected.value.size && key === "backspace") {
        event.preventDefault();
        actions.remove([...selected.value]);
    }
});
// endregion

// region --- Drag selection and folder targets
function itemAttrs(item: SpaceItem) {
    return {
        "data-item-uid": item.uid,
        "data-space-folder": item.type === "folder" ? item.uid : undefined,
    };
}

defineExpose({
    dragItems(target: Element): SpaceItem[] {
        const uid = target.closest<HTMLElement>("[data-item-uid]")?.dataset.itemUid;
        const item = props.items.find(candidate => candidate.uid === uid);
        if (!item) return [];
        if (!selected.value.has(item.uid) || selected.value.size < 2) return [item];

        return [item, ...props.items.filter(candidate => candidate.uid !== item.uid && selected.value.has(candidate.uid))];
    },
});
// endregion
</script>

<template>
    <Grid v-if="mode === 'grid'" class="px-4 pb-4" :item-size="`${size}rem`">
        <ContextMenu v-for="item in items" :key="item.uid">
            <ContextMenuTrigger as-child @contextmenu.stop>
                <GridItem v-bind="itemAttrs(item)" class="relative select-none bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus-visible:outline-2 focus-visible:outline-ring"
                    :title="item.name" :interactive="true" :selected="selected.has(item.uid)"
                    @click="select($event, item)">
                    <GridItemContent class="flex items-center justify-center">
                        <component :is="mediaIcons[item.type]" class="size-8 text-foreground-muted" aria-hidden="true" />
                    </GridItemContent>
                    <!-- Folder drop targets -->
                    <GridItemOverlay v-if="item.type === 'folder'" class="contents pointer-events-none">
                        <Dropzone type="fullscreen" class="pointer-events-none" :visible="item.uid === props.hoveredFolderUid" />
                        <Dropzone type="fullscreen" class="pointer-events-none" :icon="FolderInput" label="Move here" :visible="item.uid === props.moveFolderUid" />
                    </GridItemOverlay>
                    <GridItemLabel variant="below" class="flex px-0.5" :name="item.name" />
                </GridItem>
            </ContextMenuTrigger>
            <SpaceItemContextMenuContent :item="item" :targets="targets(item.uid)" :is-trash="false" @open="emit('browse', item.uid)" />
        </ContextMenu>
    </Grid>
    <Table v-else>
        <TableHeader>
            <TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead></TableRow>
        </TableHeader>
        <TableBody>
            <ContextMenu v-for="item in items" :key="item.uid">
                <ContextMenuTrigger as-child @contextmenu.stop>
                    <TableRow v-bind="itemAttrs(item)" class="relative select-none" :data-state="selected.has(item.uid) ? 'selected' : undefined" @click="select($event, item)">
                        <TableCell :size="rowSize">
                            <Dropzone v-if="item.type === 'folder'" type="fullscreen" class="pointer-events-none"
                                :icon="null" :label="item.uid === props.moveFolderUid ? 'Move here' : 'Drop files here'"
                                :visible="item.uid === props.moveFolderUid || item.uid === props.hoveredFolderUid" />
                            <button type="button" class="flex items-center gap-2" :aria-pressed="selected.has(item.uid)">
                                <component :is="mediaIcons[item.type]" aria-hidden="true" />{{ item.name }}
                            </button>
                        </TableCell>
                        <TableCell :size="rowSize" class="capitalize">{{ item.type }}</TableCell>
                    </TableRow>
                </ContextMenuTrigger>
                <SpaceItemContextMenuContent :item="item" :targets="targets(item.uid)" :is-trash="false" @open="emit('browse', item.uid)" />
            </ContextMenu>
        </TableBody>
    </Table>
</template>
