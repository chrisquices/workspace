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
    focusedUid?: string | null;
    sortBy: "name" | "type" | "size" | "created_at";
    sortDirection: "asc" | "desc";
}>();

const emit = defineEmits<{
    sort: [field: typeof props.sortBy];
    focus: [uid: string];
    toggle: [index: number];
    "toggle-all": [];
    open: [item: LibraryItem];
}>();

// region --- Table Body -----------------------------------------------------------------------------------------------
const tableBody = useTemplateRef<InstanceType<typeof TableBody>>("tableBody");
const bodyElement = computed(function (): HTMLElement | null {
    return tableBody.value?.$el ?? null;
});

defineExpose({
    bodyElement: bodyElement,
});
// endregion
</script>

<template>
    <Table>
        <TableHeader>
            <TableRow>

                <!-- Selection -->
                <TableHead :size="props.size" class="w-10">

                    <!-- Select all -->
                    <Checkbox :model-value="props.selectedUids.length === props.items.length"
                              @update:model-value="emit('toggle-all')" />
                </TableHead>

                <!-- Name -->
                <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'name'" @click="emit('sort', 'name')">
                    <!-- Name -->
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Name</span>
                    </Button>
                </TableHead>

                <!-- Type -->
                <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'type'" @click="emit('sort', 'type')">
                    <!-- Type -->
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Type</span>
                    </Button>
                </TableHead>

                <!-- Size -->
                <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'size'" @click="emit('sort', 'size')">
                    <!-- Size -->
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Size</span>
                    </Button>
                </TableHead>

                <!-- Created -->
                <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'created_at'" @click="emit('sort', 'created_at')">
                    <!-- Created -->
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Created</span>
                    </Button>
                </TableHead>
            </TableRow>
        </TableHeader>

        <TableBody ref="tableBody" tabindex="0">

            <!-- Files -->
            <!-- File context menu -->
            <ContextMenu v-for="(item, index) in props.items" :key="item.uid">
                <ContextMenuTrigger as-child>
                    <TableRow class="cursor-pointer" :data-state="props.selectedUids.includes(item.uid) || props.focusedUid === item.uid ? 'selected' : undefined"
                              :data-library-index="index" data-library-item :data-library-file="item.uid"
                              :data-library-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0" @dblclick="emit('open', item)"
                              @focusin="emit('focus', item.uid)"
                              @keydown.enter.self="emit('open', item)">

                        <!-- Selection -->
                        <TableCell :size="props.size">

                            <!-- Select file -->
                            <Checkbox :model-value="props.selectedUids.includes(item.uid)" @click.stop @dblclick.stop @update:model-value="emit('toggle', index)" />
                        </TableCell>

                        <!-- Name -->
                        <TableCell :size="props.size" class="max-w-80">
                            <div class="flex min-w-0 items-center gap-2">

                                <!-- File thumbnail -->
                                <Avatar class="rounded-[4px]">
                                    <AvatarImage v-if="!item.thumbnailPending && item.thumbnailUrl" :src="item.thumbnailUrl" :alt="item.name" />
                                    <AvatarFallback>
                                        <component :is="mediaIcons[item.type]" class="size-4" />
                                    </AvatarFallback>
                                </Avatar>

                                <FileName class="min-w-0 flex-1" optimize>{{ item.name }}</FileName>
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
        </TableBody>
    </Table>
</template>
