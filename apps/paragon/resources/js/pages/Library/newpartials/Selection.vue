<script setup lang="ts">
import { computed, reactive, toRef } from "vue";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import type { VirtualizerEngine } from "workspace-packages/ui-engines/virtualize";
import type { LibraryItem } from "@/types/library";

const props = defineProps<{
    element: HTMLElement | null;
    items: LibraryItem[];
    viewMode: "grid" | "table";
    virtualizer: VirtualizerEngine<LibraryItem> | null;
    columns: number;
}>();

// region --- Selection -----------------------------------------------------------------------------------------------
const selectionEngine = useSelection<string>({
    element: toRef(props, "element"),
    config: reactive({
        items: {
            count: computed(function () {
                return props.items.length;
            }),
            getItemKey: computed(function () {
                const loadedItems = props.items;

                return function (index: number) {
                    return loadedItems[index].uid;
                };
            }),
            selector: "[data-library-item]",

            getItemIndex: function (element: Element) {
                return Number((element as HTMLElement).dataset.libraryIndex);
            },

            calculateColumnCount: function () {
                return props.viewMode === "grid" ? props.columns : 1;
            },
        },

        mode: "multi" as const,

        click: {
            delegate: true,
        },

        marquee: {
            enabled: computed(function () {
                return props.viewMode === "grid";
            }),

            collectIndicesInRect: function (rect: SelectionRect) {
                return props.virtualizer?.getIndicesInRect(rect) ?? [];
            },
        },
    }),
});

defineExpose({
    engine: selectionEngine.engine,
    selected: selectionEngine.selected,
});
// endregion
</script>

<template>
    <div v-if="selectionEngine.marquee.value" class="pointer-events-none absolute z-30 border border-primary bg-primary/15" :style="{left: `${selectionEngine.marquee.value.x}px`, top: `${selectionEngine.marquee.value.y}px`, width: `${selectionEngine.marquee.value.width}px`, height: `${selectionEngine.marquee.value.height}px`}" />
</template>
