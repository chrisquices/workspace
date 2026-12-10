<script setup lang="ts">
import { computed, reactive, shallowRef, type ComponentPublicInstance } from "vue";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import { Caption } from "workspace-packages/ui/caption";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { toast } from "workspace-packages/ui/toast";
import { FilePreview } from "@/components/File";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
}>();

function useGridSection(label: string, include: (item: SpaceItem) => boolean) {
    const items = computed(() => props.items.filter(include));
    const element = shallowRef<HTMLElement | null>(null);
    const { state } = useVirtualizer<SpaceItem>({
        element,
        config: () => ({
            items: { data: items.value, getItemKey: item => item.uid },
            layout: { strategy: "virtual" },
            viewport: {
                scrollElement: element.value?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]') ?? undefined,
            },
            events: { onError: error => toast.error(error.message) },
        }),
    });

    function setElement(instance: Element | ComponentPublicInstance | null): void {
        const root = instance && "$el" in instance ? instance.$el : instance;
        element.value = root instanceof HTMLElement ? root : null;
    }

    return reactive({ label, items, state, setElement });
}

const sections = [
    useGridSection("Folders", item => item.type === "folder"),
    useGridSection("Files", item => item.type !== "folder"),
];
const visibleSections = computed(() => sections.filter(section => section.items.length > 0));
</script>

<template>
    <section v-for="section in visibleSections" :key="section.label" class="mx-4 mb-4">
        <div class="flex items-center gap-3">
            <Caption as="h2">{{ section.label }}</Caption>

            <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
        </div>

        <Grid :ref="section.setElement" as="ul" class="mt-2" :style="section.state?.containerStyle">
            <GridItem
                v-for="{ item, style } in section.state?.items ?? []"
                :key="item.uid"
                as="li"
                tabindex="0"
                class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus:ring-1 focus:ring-accent/20 focus:bg-accent/18"
                :style="style">
                <GridItemContent>
                    <FilePreview
                        ref="filePreview"
                        :key="`file-preview-${item.uid}`"
                        :item="item" />

                    <div class="pointer-events-none absolute right-2 bottom-2 flex flex-col items-end gap-1 text-2xs text-foreground text-shadow-[1px_1px_1px_#000c] group">
                        <span v-if="item.extension" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100">{{ item.extension.toUpperCase() }}</span>
                        <span v-if="item.sizeFormatted" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100">{{ item.sizeFormatted }}</span>
                        <span v-if="item.dimensions" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100">{{ item.dimensions }}</span>
                        <span v-if="item.durationFormatted" class="tabular-nums">{{ item.durationFormatted }}</span>
                    </div>
                </GridItemContent>

                <GridItemLabel :name="item.name" variant="below" class="px-0.5" />
            </GridItem>
        </Grid>
    </section>
</template>

<style></style>
