<script setup lang="ts">
import { computed, nextTick, reactive, toRef, watch } from "vue";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import type FilesGridView from "@/pages/Spaces/partials/FilesGridView.vue";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    element: HTMLElement | null
    items: SpaceItem[]
    viewMode: "grid" | "table"
    grid: InstanceType<typeof FilesGridView> | null
}>();

const gridSelection = reactive({
    collectGridIndicesInRect(rect: SelectionRect): number[] {
        return props.grid?.getIndicesInRect(rect) ?? [];
    },
});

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
                return props.grid?.columns ?? 1;
            },

            getVerticalTarget: function (index, direction, columns) {
                return props.grid?.getVerticalTarget(index, direction, columns);
            },
        },

        mode: "multi" as const,

        click: {
            delegate: true,
        },

        marquee: {
            get collectIndicesInRect() {
                return props.viewMode === "grid" ? gridSelection.collectGridIndicesInRect : null;
            },
        },

        events: {
            async onFocusRequest({ index }: { index: number }): Promise<void> {
                const element = props.element;

                if (props.viewMode !== "grid" || !element || element.querySelector(`[data-space-index="${index}"]`)) {
                    return;
                }

                props.grid?.scrollToIndex(index);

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

const selectionActions = reactive({
    initialFocusHandled: false,

    focusItem(uid: string): boolean {
        const element = props.element;
        const index = props.items.findIndex(function (item) { return item.uid === uid; });
        const engine = selectionEngine.engine.value;

        if (!element || index < 0 || !engine) return false;

        engine.setFocused(index);

        if (props.viewMode === "grid" && !element.querySelector(`[data-space-index="${index}"]`)) {
            props.grid?.scrollToIndex(index);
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
    },

    toggle(index: number, previouslyFocusedUid?: string | null): void {
        const engine = selectionEngine.engine.value;

        if (!engine || !props.items[index]) return;

        if (previouslyFocusedUid && selectionEngine.selected.value.length === 0) {
            const focusedIndex = props.items.findIndex(function (item) {
                return item.uid === previouslyFocusedUid;
            });

            if (focusedIndex >= 0 && focusedIndex !== index) {
                engine.select(focusedIndex);
            }
        }

        engine.toggle(index);
    },

    selectRange(index: number): void {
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

        selectionActions.focusItem(item.uid);
    },
});

watch(
    function () {
        return props.element;
    },
    function (element) {
        if (!element || selectionActions.initialFocusHandled) return;

        selectionActions.initialFocusHandled = true;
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
    focusItem: selectionActions.focusItem,
    toggle: selectionActions.toggle,
    selectRange: selectionActions.selectRange,
});
</script>

<template>
    <Teleport v-if="props.element && selectionEngine.marquee.value" :to="props.element">
        <div class="pointer-events-none absolute z-30 rounded-md border border-accent/50 bg-accent/5" :style="{left: `${selectionEngine.marquee.value.x}px`, top: `${selectionEngine.marquee.value.y}px`, width: `${selectionEngine.marquee.value.width}px`, height: `${selectionEngine.marquee.value.height}px`}" aria-hidden="true" />
    </Teleport>
</template>

<style></style>
