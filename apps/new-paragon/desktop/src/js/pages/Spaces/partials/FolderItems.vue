<script setup lang="ts">
import { computed } from "vue";
import { mediaIcons } from "@/lib/media";
import { ContextMenu, ContextMenuTrigger } from "@/components/primitives/context-menu";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "@/components/primitives/grid";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, tableSizes } from "@/components/primitives/table";
import type { SpaceItem } from "../space-browser";
import SpaceItemContextMenuContent from "./SpaceItemContextMenuContent.vue";

const props = defineProps<{ items: SpaceItem[]; mode: "grid" | "table"; size: number }>();
const emit = defineEmits<{ browse: [uid: string] }>();
const rowSizes = Object.keys(tableSizes) as (keyof typeof tableSizes)[];
const rowSize = computed(() => rowSizes[props.size]);
</script>

<template>
    <Grid v-if="mode === 'grid'" class="px-4 pb-4" :item-size="`${size}rem`">
        <ContextMenu v-for="item in items" :key="item.uid">
            <ContextMenuTrigger as-child @contextmenu.stop>
                <GridItem class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus-visible:outline-2 focus-visible:outline-ring"
                    :title="item.name" :interactive="item.type === 'folder'"
                    @click="item.type === 'folder' && emit('browse', item.uid)">
                    <GridItemContent class="flex items-center justify-center">
                        <component :is="mediaIcons[item.type]" class="size-8 text-foreground-muted" aria-hidden="true" />
                    </GridItemContent>
                    <GridItemLabel variant="below" class="flex px-0.5" :name="item.name" />
                </GridItem>
            </ContextMenuTrigger>
            <SpaceItemContextMenuContent :item="item" :targets="[item.uid]" :is-trash="false" @open="emit('browse', item.uid)" />
        </ContextMenu>
    </Grid>
    <Table v-else>
        <TableHeader>
            <TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead></TableRow>
        </TableHeader>
        <TableBody>
            <ContextMenu v-for="item in items" :key="item.uid">
                <ContextMenuTrigger as-child @contextmenu.stop>
                    <TableRow>
                        <TableCell :size="rowSize">
                            <button v-if="item.type === 'folder'" type="button" class="flex items-center gap-2" @click="emit('browse', item.uid)">
                                <component :is="mediaIcons.folder" aria-hidden="true" />{{ item.name }}
                            </button>
                            <span v-else class="flex items-center gap-2"><component :is="mediaIcons[item.type]" aria-hidden="true" />{{ item.name }}</span>
                        </TableCell>
                        <TableCell :size="rowSize" class="capitalize">{{ item.type }}</TableCell>
                    </TableRow>
                </ContextMenuTrigger>
                <SpaceItemContextMenuContent :item="item" :targets="[item.uid]" :is-trash="false" @open="emit('browse', item.uid)" />
            </ContextMenu>
        </TableBody>
    </Table>
</template>
