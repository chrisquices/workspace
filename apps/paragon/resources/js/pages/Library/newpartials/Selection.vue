<script setup lang="ts">
import { computed, nextTick, reactive, toRef, watch } from "vue";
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

        events: {
            async onFocusRequest({index}: {index: number}): Promise<void> {
                const element = props.element;
                if (props.viewMode !== "grid" || !element || element.querySelector(`[data-library-index="${index}"]`)) return;

                props.virtualizer?.scrollToIndex(index);
                await new Promise<void>(function (resolve) {
                    requestAnimationFrame(function () {
                        requestAnimationFrame(function () { resolve(); });
                    });
                });
                await nextTick();

                if (props.element !== element || selectionEngine.engine.value?.getState().focused !== index) return;
                element.querySelector<HTMLElement>(`[data-library-index="${index}"]`)?.focus();
            },
        },
    }),
});

let initialFocusHandled = false;

watch(function () {
    return props.element;
}, function (element) {
    if (!element || initialFocusHandled) return;
    initialFocusHandled = true;

    const document = element.ownerDocument;
    if (document.activeElement === document.body && !document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) {
        element.focus({preventScroll: true});
    }
}, {immediate: true, flush: "post"});

defineExpose({
    engine: selectionEngine.engine,
    selected: selectionEngine.selected,
});
</script>

<template>
    <div v-if="selectionEngine.marquee.value" class="pointer-events-none absolute z-30 border border-primary bg-primary/15" :style="{left: `${selectionEngine.marquee.value.x}px`, top: `${selectionEngine.marquee.value.y}px`, width: `${selectionEngine.marquee.value.width}px`, height: `${selectionEngine.marquee.value.height}px`}" />
</template>
