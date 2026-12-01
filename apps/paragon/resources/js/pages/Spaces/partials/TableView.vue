<script setup lang="ts">
import { Button } from "workspace-packages/ui/button";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import type { tableSizes } from "workspace-packages/ui/table";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview } from "@/components/File";
import ItemSectionHeading from "@/components/ItemSectionHeading.vue";
import type { SpaceItem, SpaceItemSection } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    sections: SpaceItemSection[]
    size: keyof typeof tableSizes
    selectedUids: string[]
    recentlyCopiedOrMovedItemUids: ReadonlySet<string>
    focusedUid?: string | null
    sortBy: "name" | "type" | "size" | "created_at"
    sortDirection: "asc" | "desc"
}>();

const emit = defineEmits<{
    "sort": [field: typeof props.sortBy]
    "focus": [uid: string]
    "toggle": [index: number]
    "select-range": [index: number]
    "toggle-all": []
    "open": [item: SpaceItem]
    "open-file-viewer": [uid: string]
}>();

function focusItem(event: MouseEvent, uid: string): void {
    emit("focus", uid);

    if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.focus();
    }
}

function focusItemFromCheckbox(event: MouseEvent): void {
    if (!event.detail || !(event.currentTarget instanceof HTMLElement)) {
        return;
    }

    event.currentTarget
        .closest<HTMLElement>("[data-space-item]")
        ?.focus({
            preventScroll: true,
        });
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
    if (event.target instanceof Element && event.target.closest("button, input, [role=\"checkbox\"]")) {
        return;
    }

    event.preventDefault();
}

</script>

<template>
    <div class="relative flex-1 focus:outline-none" tabindex="0">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead :size="props.size" class="w-10">
                        <Checkbox :model-value="props.selectedUids.length === props.items.length"
                                  @update:model-value="emit('toggle-all')" />
                    </TableHead>

                    <!-- Name -->
                    <TableHead :size="props.size" sortable :sorted="props.sortBy === 'name'" :sort-direction="props.sortDirection" @click.exact="emit('sort', 'name')">

                        <!-- Name -->
                        <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                            <span>Name</span>
                        </Button>
                    </TableHead>

                    <!-- Type -->
                    <TableHead :size="props.size" sortable :sorted="props.sortBy === 'type'" :sort-direction="props.sortDirection" @click.exact="emit('sort', 'type')">

                        <!-- Type -->
                        <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                            <span>Type</span>
                        </Button>
                    </TableHead>

                    <!-- Size -->
                    <TableHead :size="props.size" sortable :sorted="props.sortBy === 'size'" :sort-direction="props.sortDirection" @click.exact="emit('sort', 'size')">

                        <!-- Size -->
                        <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                            <span>Size</span>
                        </Button>
                    </TableHead>

                    <!-- Created -->
                    <TableHead :size="props.size" sortable :sorted="props.sortBy === 'created_at'" :sort-direction="props.sortDirection" @click.exact="emit('sort', 'created_at')">

                        <!-- Created -->
                        <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                            <span>Created</span>
                        </Button>
                    </TableHead>
                </TableRow>
            </TableHeader>

            <TableBody>
                <template v-for="section in props.sections" :key="section.label">
                    <TableRow class="border-0 hover:bg-transparent">
                        <TableCell colspan="5">
                            <ItemSectionHeading :label="section.label" />
                        </TableCell>
                    </TableRow>

                    <ContextMenu v-for="(item, index) in section.items" :key="item.uid">
                        <ContextMenuTrigger as-child @contextmenu.stop>
                            <TableRow class="cursor-pointer data-[state=selected]:bg-accent/10" :class="{
                                          'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 duration-300 ease-out': props.recentlyCopiedOrMovedItemUids.has(item.uid),
                                      }"
                                      :data-state="props.selectedUids.includes(item.uid) || props.focusedUid === item.uid ? 'selected' : undefined"
                                      :data-space-index="section.offset + index" data-space-item :data-space-file="item.uid"
                                      :data-space-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0" @click.exact="focusItem($event, item.uid)" @dblclick="emit('open', item)"
                                      @click.meta.exact.stop="toggleWithMeta($event, section.offset + index)"
                                      @pointerdown.shift.exact="preserveRangeAnchor($event)" @click.shift.exact.stop="selectWithShift($event, section.offset + index)"
                                      @focusin="emit('focus', item.uid)"
                                      @keydown.enter.self="emit('open', item)" @keydown.space.self.prevent.stop="emit('open-file-viewer', item.uid)">
                                <TableCell :size="props.size">
                                    <Checkbox :model-value="props.selectedUids.includes(item.uid)" @click.stop="focusItemFromCheckbox($event)" @dblclick.stop @update:model-value="emit('toggle', section.offset + index)" />
                                </TableCell>

                                <!-- Name -->
                                <TableCell :size="props.size" class="max-w-80">
                                    <div class="flex min-w-0 items-center gap-2">
                                        <FilePreview class="size-10 max-h-(--table-cell-avatar-size) max-w-(--table-cell-avatar-size) rounded-[4px]" icon-class="size-4" :item="item" :animated="false" cover />
                                        <!-- File name -->
                                        <TruncateMiddle class="min-w-0 flex-1" optimize>{{ item.name }}</TruncateMiddle>
                                    </div>
                                </TableCell>

                                <!-- Type -->
                                <TableCell :size="props.size" class="capitalize">
                                    {{ item.type }}
                                </TableCell>

                                <!-- Size -->
                                <TableCell :size="props.size" class="whitespace-nowrap">
                                    {{ item.type === 'folder' ? '—' : item.sizeFormatted }}
                                </TableCell>

                                <!-- Created -->
                                <TableCell :size="props.size" class="whitespace-nowrap">
                                    {{ item.createdAtFormatted }}
                                </TableCell>
                            </TableRow>
                        </ContextMenuTrigger>

                        <slot name="context-menu" :item="item" />
                    </ContextMenu>
                </template>
            </TableBody>
        </Table>
    </div>
</template>

<style></style>
