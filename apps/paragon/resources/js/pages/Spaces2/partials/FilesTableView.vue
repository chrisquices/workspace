<script setup lang="ts">
import { reactive } from "vue";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import type { tableSizes } from "workspace-packages/ui/table";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview } from "@/components/File";
import type { SpaceItem } from "@/types/space";
import ContextMenuFileItems from "@/pages/Spaces/partials/ContextMenuFileItems.vue";

const props = defineProps<{
    config: Omit<InstanceType<typeof ContextMenuFileItems>["$props"], "item">
    items: SpaceItem[]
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

const columns = reactive({
    textClass(column: typeof props.sortBy): string {
        return props.sortBy === column
            ? "text-foreground hover:text-foreground"
            : "text-foreground-muted hover:text-foreground-muted";
    },
});

const tableItems = reactive({
    focusItem(event: MouseEvent, uid: string): void {
        emit("focus", uid);

        if (event.currentTarget instanceof HTMLElement) {
            event.currentTarget.focus();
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

    toggleWithMeta(event: MouseEvent, index: number): void {
        if (event.detail > 1) return;

        emit("toggle", index);
    },

    selectWithShift(event: MouseEvent, index: number): void {
        if (event.detail > 1) return;

        emit("select-range", index);
    },

    preserveRangeAnchor(event: PointerEvent): void {
        if (event.target instanceof Element && event.target.closest("button, input, [role=\"checkbox\"]")) {
            return;
        }

        event.preventDefault();
    },
});
</script>

<template>
    <div class="relative flex-1 focus:outline-none" tabindex="0">

        <!-- File table -->
        <Table class="text-foreground-muted">
            <TableHeader>
                <TableRow>

                    <!-- Selection column -->
                    <TableHead :size="props.size" class="w-10">

                        <!-- Select files -->
                        <Checkbox :model-value="props.selectedUids.length === props.items.length"
                                  @update:model-value="emit('toggle-all')" />
                    </TableHead>

                    <!-- Name -->
                    <TableHead
                        :size="props.size"
                        :class="columns.textClass('name')"
                        sortable
                        :sorted="props.sortBy === 'name'"
                        :sort-direction="props.sortDirection"
                        tabindex="0"
                        @click.exact="emit('sort', 'name')"
                        @keydown.enter.prevent="emit('sort', 'name')"
                        @keydown.space.prevent="emit('sort', 'name')">
                        Name
                    </TableHead>

                    <!-- Type -->
                    <TableHead
                        :size="props.size"
                        :class="columns.textClass('type')"
                        sortable
                        :sorted="props.sortBy === 'type'"
                        :sort-direction="props.sortDirection"
                        tabindex="0"
                        @click.exact="emit('sort', 'type')"
                        @keydown.enter.prevent="emit('sort', 'type')"
                        @keydown.space.prevent="emit('sort', 'type')">
                        Type
                    </TableHead>

                    <!-- Size -->
                    <TableHead
                        :size="props.size"
                        :class="columns.textClass('size')"
                        sortable
                        :sorted="props.sortBy === 'size'"
                        :sort-direction="props.sortDirection"
                        tabindex="0"
                        @click.exact="emit('sort', 'size')"
                        @keydown.enter.prevent="emit('sort', 'size')"
                        @keydown.space.prevent="emit('sort', 'size')">
                        Size
                    </TableHead>

                    <!-- Created -->
                    <TableHead
                        :size="props.size"
                        :class="columns.textClass('created_at')"
                        sortable
                        :sorted="props.sortBy === 'created_at'"
                        :sort-direction="props.sortDirection"
                        tabindex="0"
                        @click.exact="emit('sort', 'created_at')"
                        @keydown.enter.prevent="emit('sort', 'created_at')"
                        @keydown.space.prevent="emit('sort', 'created_at')">
                        Created
                    </TableHead>
                </TableRow>
            </TableHeader>

            <TableBody>

                <!-- File context menu -->
                <ContextMenu v-for="(item, index) in props.items" :key="item.uid">
                    <ContextMenuTrigger as-child @contextmenu.stop>
                        <TableRow class="cursor-pointer data-[state=selected]:bg-accent/10" :class="{
                                      'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 duration-300 ease-out': props.recentlyCopiedOrMovedItemUids.has(item.uid),
                                  }"
                                  :data-state="props.selectedUids.includes(item.uid) || props.focusedUid === item.uid ? 'selected' : undefined"
                                  :data-space-index="index" data-space-item :data-space-file="item.uid"
                                  :data-space-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0" @click.exact="tableItems.focusItem($event, item.uid)"
                                  @click.shift.exact.stop="tableItems.selectWithShift($event, index)" @click.meta.exact.stop="tableItems.toggleWithMeta($event, index)"
                                  @dblclick="emit('open', item)"
                                  @focusin="emit('focus', item.uid)"
                                  @keydown.enter.self="emit('open', item)" @keydown.space.self.prevent.stop="emit('open-file-viewer', item.uid)"
                                  @pointerdown.shift.exact="tableItems.preserveRangeAnchor($event)">

                            <!-- Selection column -->
                            <TableCell :size="props.size">

                                <!-- Select files -->
                                <Checkbox :model-value="props.selectedUids.includes(item.uid)" @click.stop="tableItems.focusItemFromCheckbox($event)" @dblclick.stop @update:model-value="emit('toggle', index)" />
                            </TableCell>

                            <!-- Name -->
                            <TableCell :size="props.size" class="max-w-80" :class="columns.textClass('name')">
                                <div class="flex min-w-0 items-center gap-2">
                                    <FilePreview class="size-10 max-h-(--table-cell-avatar-size) max-w-(--table-cell-avatar-size) rounded-[4px]" icon-class="" cover :animated="false" :item="item" />

                                    <!-- File name -->
                                    <TruncateMiddle class="min-w-0 flex-1" optimize>{{ item.name }}</TruncateMiddle>
                                </div>
                            </TableCell>

                            <!-- Type -->
                            <TableCell :size="props.size" class="capitalize" :class="columns.textClass('type')">
                                {{ item.type }}
                            </TableCell>

                            <!-- Size -->
                            <TableCell :size="props.size" class="whitespace-nowrap" :class="columns.textClass('size')">
                                {{ item.type === 'folder' ? '—' : item.sizeFormatted }}
                            </TableCell>

                            <!-- Created -->
                            <TableCell :size="props.size" class="whitespace-nowrap" :class="columns.textClass('created_at')">
                                {{ item.createdAtFormatted }}
                            </TableCell>
                        </TableRow>
                    </ContextMenuTrigger>

                    <ContextMenuFileItems v-bind="props.config" @close-auto-focus.prevent :item="item" />
                </ContextMenu>
            </TableBody>
        </Table>
    </div>
</template>

<style></style>
