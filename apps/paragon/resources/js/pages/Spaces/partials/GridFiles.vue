<script setup lang="ts">
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { FilePreview } from "@/components/File";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
}>();
</script>

<template>
    <Grid as="ul" class="mx-4 mb-4">
        <GridItem v-for="item in props.items" :key="item.uid" as="li" class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0">
            <GridItemContent>
                <FilePreview
                    ref="filePreview"
                    :key="`file-preview-${item.uid}`"
                    :item="item"
                    :animated="false" />
            </GridItemContent>
            <GridItemLabel variant="below" class="px-0.5" :name="item.name" />
        </GridItem>
    </Grid>
</template>
