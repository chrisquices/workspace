<script setup lang="ts">
import { computed, reactive, shallowRef, watch, type ComponentPublicInstance } from "vue";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import { Caption } from "workspace-packages/ui/caption";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { toast } from "workspace-packages/ui/toast";
import { FilePreview } from "@/components/File";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
}>();

// region --- Selection ------------------------------------------------------------------------------------------------
const selection = reactive({
    uids: new Set<string>(),

    set(uid: string, checked: boolean): void {
        if (checked) this.uids.add(uid);
        else this.uids.delete(uid);
    },

    toggle(uid: string): void {
        this.set(uid, !this.uids.has(uid));
    },

    prune(items: SpaceItem[]): void {
        if (!this.uids.size) return;

        const currentUids = new Set(items.map(item => item.uid));
        for (const uid of this.uids) {
            if (!currentUids.has(uid)) this.uids.delete(uid);
        }
    },
});

watch(() => props.items, items => selection.prune(items));
// endregion

// region --- Grid Virtualization --------------------------------------------------------------------------------------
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

const virtualizer = reactive({
    sections: [
        useGridSection("Folders", item => item.type === "folder"),
        useGridSection("Files", item => item.type !== "folder"),
    ],

    get visibleSections() {
        return this.sections.filter(section => section.items.length > 0);
    },
});
// endregion
</script>

<template>
    <section v-for="section in virtualizer.visibleSections" :key="section.label" class="mx-4 mb-4">
        <div class="flex items-center gap-3">
            <Caption as="h2">{{ section.label }}</Caption>

            <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
        </div>

        <Grid :ref="section.setElement" as="ul" class="mt-2" :style="section.state?.containerStyle">
            <GridItem
                v-for="{ item, style } in section.state?.items ?? []"
                :key="item.uid"
                as="li"
                :selected="selection.uids.has(item.uid)"
                tabindex="0"
                class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus:ring-1 focus:ring-accent/20 focus:bg-accent/18"
                :style="style"
                @click.meta.exact="selection.toggle(item.uid)">
                <GridItemContent>
                    <FilePreview
                        ref="filePreview"
                        :key="`file-preview-${item.uid}`"
                        :item="item" />

                    <Checkbox
                        class="absolute top-2 right-2 z-10 size-5 rounded-full"
                        :class="{ '[@media(hover:hover)]:opacity-0 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100': !selection.uids.size }"
                        :model-value="selection.uids.has(item.uid)"
                        :aria-label="`Select ${item.name}`"
                        @click.meta.exact.stop
                        @update:model-value="selection.set(item.uid, $event === true)" />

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
