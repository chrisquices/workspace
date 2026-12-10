<script setup lang="ts">
import { computed } from "vue";
import { Caption } from "workspace-packages/ui/caption";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { FilePreview } from "@/components/File";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
}>();

const sections = computed(() => [
    {
        label: "Folders",
        items: props.items.filter(function (item) { return (item.type === "folder"); }),
    },
    {
        label: "Files",
        items: props.items.filter(function (item) { return (item.type !== "folder"); }),
    },
].filter(function (section) { return (section.items.length > 0); }));
</script>

<template>
    <section v-for="section in sections" :key="section.label" class="mx-4 mb-4">
        <div class="flex items-center gap-3">
            <Caption as="h2">{{ section.label }}</Caption>

            <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
        </div>

        <Grid
            as="ul"
            class="mt-2">
            <GridItem
                v-for="item in section.items"
                :key="item.uid"
                as="li"
                class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0">
                <GridItemContent>
                    <FilePreview
                        ref="filePreview"
                        :key="`file-preview-${item.uid}`"
                        :animated="false"
                        :item="item" />
                </GridItemContent>

                <GridItemLabel :name="item.name" variant="below" class="px-0.5" />
            </GridItem>
        </Grid>
    </section>
</template>

<style></style>
