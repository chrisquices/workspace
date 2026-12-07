<script setup lang="ts">
import { reactive, shallowRef, toRef } from "vue";
import type { ComponentPublicInstance } from "vue";
import { toast } from "workspace-packages/ui/toast";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    offset: number
}>();

const element = shallowRef<HTMLElement | null>(null);
const gridVirtualizer = reactive({
    bindings: shallowRef(useVirtualizer<SpaceItem>({
        element: element,

        config: function () {
            return {
                items: {
                    data: props.items,

                    getItemKey: function (item) {
                        return item.uid;
                    },
                },
                layout: {
                    strategy: "virtual",
                },
                viewport: {
                    scrollElement: element.value?.closest<HTMLElement>("[data-slot=\"scroll-area-viewport\"]") ?? undefined,
                },
                events: {
                    onError: function (error) {
                        toast.error(error.message);
                    },
                },
            };
        },
    })),
});

const virtualizer = reactive({
    setElement(instance: Element | ComponentPublicInstance | null): void {
        const root = instance && "$el" in instance ? instance.$el : instance;

        element.value = root instanceof HTMLElement ? root : null;
    },
});

defineExpose({
    element: element,
    offset: toRef(props, "offset"),
    engine: gridVirtualizer.bindings.engine,
    state: gridVirtualizer.bindings.state,
});
</script>

<template>
    <slot :set-element="virtualizer.setElement" :state="gridVirtualizer.bindings.state.value" />
</template>

<style></style>
