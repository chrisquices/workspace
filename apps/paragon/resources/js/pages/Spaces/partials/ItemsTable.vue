<script setup lang="ts">
import { computed } from "vue";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, tableSizes } from "workspace-packages/ui/table";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview } from "@/components/File";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    size: number
}>();

const sizes = Object.keys(tableSizes) as (keyof typeof tableSizes)[];
const rowSize = computed(() => sizes[props.size]);
</script>

<template>

    <!-- File table -->
    <Table class="text-foreground-muted">
        <TableHeader>
            <TableRow>
                <TableHead :size="rowSize">Name</TableHead>
                <TableHead :size="rowSize">Type</TableHead>
                <TableHead :size="rowSize">Size</TableHead>
                <TableHead :size="rowSize">Created</TableHead>
            </TableRow>
        </TableHeader>

        <TableBody>
            <TableRow v-for="item in props.items" :key="item.uid">

                <!-- Name -->
                <TableCell :size="rowSize" class="max-w-80">
                    <div class="flex min-w-0 items-center gap-2">
                        <FilePreview
                            ref="filePreview"
                            :key="`file-preview-${item.uid}`"
                            class="size-10 max-h-(--table-cell-avatar-size) max-w-(--table-cell-avatar-size) rounded-[4px]"
                            icon-class="size-full"
                            :item="item"
                            play-on-hover />

                        <TruncateMiddle class="min-w-0 flex-1" optimize>{{ item.name }}</TruncateMiddle>
                    </div>
                </TableCell>

                <TableCell :size="rowSize" class="capitalize">{{ item.type }}</TableCell>
                <TableCell :size="rowSize">{{ item.type === 'folder' ? '—' : item.sizeFormatted }}</TableCell>
                <TableCell :size="rowSize">{{ item.createdAtFormatted }}</TableCell>
            </TableRow>
        </TableBody>
    </Table>
</template>

<style></style>
