<script setup lang="ts">
import { computed, nextTick, reactive, toRef, watch } from "vue";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import type { VirtualizerEngine } from "workspace-packages/ui-engines/virtualize";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    element: HTMLElement | null
    items: SpaceItem[]
    viewMode: "grid" | "table"
    virtualizer: VirtualizerEngine<SpaceItem> | null
    columns: number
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
            selector: "[data-space-item]",

            getItemIndex: function (element: Element) {
                return Number((element as HTMLElement).dataset.spaceIndex);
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
            async onFocusRequest({ index }: { index: number }): Promise<void> {
                const element = props.element;

                if (props.viewMode !== "grid" || !element || element.querySelector(`[data-space-index="${index}"]`)) {
                    return;
                }

                props.virtualizer?.scrollToIndex(index);

                await new Promise<void>(function (resolve) {
                    requestAnimationFrame(function () {
                        requestAnimationFrame(function () { resolve(); });
                    });
                });

                await nextTick();

                if (props.element !== element || selectionEngine.engine.value?.getState().focused !== index) {
                    return;
                }

                element
                    .querySelector<HTMLElement>(`[data-space-index="${index}"]`)
                    ?.focus();
            },
        },
    }),
});
let initialFocusHandled = false;

function focusItem(uid: string): boolean {
    const element = props.element;
    const index = props.items.findIndex(function (item) { return item.uid === uid; });
    const engine = selectionEngine.engine.value;

    if (!element || index < 0 || !engine) return false;

    engine.setFocused(index);

    if (props.viewMode === "grid" && !element.querySelector(`[data-space-index="${index}"]`)) {
        props.virtualizer?.scrollToIndex(index);
    }

    requestAnimationFrame(function () {
        requestAnimationFrame(function () {
            if (props.element !== element || engine.getState().focused !== index) {
                return;
            }

            element
                .querySelector<HTMLElement>(`[data-space-index="${index}"]`)
                ?.focus();
        });
    });

    return true;
}

function selectRange(index: number): void {
    const engine = selectionEngine.engine.value;
    const item = props.items[index];

    if (!engine || !item) return;

    const state = engine.getState();

    if (state.anchor === null && state.focused !== null) {
        engine.selectRange(state.focused, index);
    } else {
        engine.select(index, {
            shift: true,
        });
    }

    focusItem(item.uid);
}

watch(
    function () {
        return props.element;
    },
    function (element) {
        if (!element || initialFocusHandled) return;

        initialFocusHandled = true;
        const document = element.ownerDocument;

        if (document.activeElement === document.body && !document.querySelector("[role=\"dialog\"][data-state=\"open\"], [role=\"alertdialog\"][data-state=\"open\"]")) {
            element.focus({
                preventScroll: true,
            });
        }
    },
    {
        immediate: true,
        flush: "post",
    },
);

defineExpose({
    engine: selectionEngine.engine,
    selected: selectionEngine.selected,
    focusItem: focusItem,
    selectRange: selectRange,
});
</script>

<template>
    <div v-if="selectionEngine.marquee.value" class="pointer-events-none absolute z-30 rounded-md border border-accent/50 bg-accent/5" :style="{left: `${selectionEngine.marquee.value.x}px`, top: `${selectionEngine.marquee.value.y}px`, width: `${selectionEngine.marquee.value.width}px`, height: `${selectionEngine.marquee.value.height}px`}" />
</template>

<style></style>
