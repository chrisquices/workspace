<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import { Avatar, AvatarFallback, AvatarImage } from "workspace-packages/ui/avatar";
import { Button } from "workspace-packages/ui/button";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import type { tableSizes } from "workspace-packages/ui/table";
import FileName from "@/components/FileName.vue";
import { mediaIcons } from "@/lib/media";
import type { LibraryItem } from "@/types/library";

const props = defineProps<{
    items: LibraryItem[];
    size: keyof typeof tableSizes;
    selectedUids: string[];
    recentUids: ReadonlySet<string>;
    focusedUid?: string | null;
    sortBy: "name" | "type" | "size" | "created_at";
    sortDirection: "asc" | "desc";
}>();

const emit = defineEmits<{
    sort: [field: typeof props.sortBy];
    focus: [uid: string];
    toggle: [index: number];
    "select-range": [index: number];
    "toggle-all": [];
    open: [item: LibraryItem];
    preview: [uid: string];
}>();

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

const tableBody = useTemplateRef<InstanceType<typeof TableBody>>("tableBody");
const bodyElement = computed(function (): HTMLElement | null {
    return tableBody.value?.$el ?? null;
});

defineExpose({
    bodyElement: bodyElement,
});
</script>

<template>
    <Table>
        <TableHeader>
            <TableRow>

                <TableHead :size="props.size" class="w-10">

                    <Checkbox :model-value="props.selectedUids.length === props.items.length"
                              @update:model-value="emit('toggle-all')" />
                </TableHead>

                <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'name'" @click="emit('sort', 'name')">
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Name</span>
                    </Button>
                </TableHead>

                <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'type'" @click="emit('sort', 'type')">
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Type</span>
                    </Button>
                </TableHead>

                <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'size'" @click="emit('sort', 'size')">
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Size</span>
                    </Button>
                </TableHead>

                <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'created_at'" @click="emit('sort', 'created_at')">
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Created</span>
                    </Button>
                </TableHead>
            </TableRow>
        </TableHeader>

        <TableBody ref="tableBody" tabindex="0">

            <ContextMenu v-for="(item, index) in props.items" :key="item.uid">
                <ContextMenuTrigger as-child @contextmenu.stop>
                    <TableRow class="cursor-pointer data-[state=selected]:bg-accent/10" :class="{
                                  'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 duration-300 ease-out': props.recentUids.has(item.uid),
                              }"
                              :data-state="props.selectedUids.includes(item.uid) || props.focusedUid === item.uid ? 'selected' : undefined"
                              :data-library-index="index" data-library-item :data-library-file="item.uid"
                              :data-library-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0" @click.exact="focusItem($event, item.uid)" @dblclick="emit('open', item)"
                              @click.meta.exact.stop="toggleWithMeta($event, index)"
                              @pointerdown.shift.exact="preserveRangeAnchor($event)" @click.shift.exact.stop="selectWithShift($event, index)"
                              @focusin="emit('focus', item.uid)"
                              @keydown.enter.self="emit('open', item)" @keydown.space.self.prevent.stop="emit('preview', item.uid)">

                        <TableCell :size="props.size">

                            <Checkbox :model-value="props.selectedUids.includes(item.uid)" @click.stop="focusItemFromCheckbox($event)" @dblclick.stop @update:model-value="emit('toggle', index)" />
                        </TableCell>

                        <TableCell :size="props.size" class="max-w-80">
                            <div class="flex min-w-0 items-center gap-2">

                                <Avatar class="rounded-[4px]">
                                    <AvatarImage v-if="!item.thumbnailPending && item.thumbnailUrl" :src="item.thumbnailUrl" :alt="item.name" />
                                    <AvatarFallback>
                                        <component :is="mediaIcons[item.type]" class="size-4" />
                                    </AvatarFallback>
                                </Avatar>

                                <FileName class="min-w-0 flex-1" optimize>{{ item.name }}</FileName>
                            </div>
                        </TableCell>

                        <TableCell :size="props.size" class="capitalize">
                            {{ item.type }}
                        </TableCell>

                        <TableCell :size="props.size" class="whitespace-nowrap">
                            {{ item.type === 'folder' ? '—' : item.sizeFormatted }}
                        </TableCell>

                        <TableCell :size="props.size" class="whitespace-nowrap">
                            {{ item.createdAtFormatted }}
                        </TableCell>
                    </TableRow>
                </ContextMenuTrigger>

                <slot name="context-menu" :item="item" />
            </ContextMenu>
        </TableBody>
    </Table>
</template>
