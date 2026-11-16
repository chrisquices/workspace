<script setup lang="ts">
import { computed, reactive, toRef } from "vue";
import { toast } from "workspace-packages/ui/toast";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import type { VirtualizerConfig } from "workspace-packages/ui-engines/virtualize";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    element: HTMLElement | null
    items: SpaceItem[]
}>();

const virtualizerEngine = useVirtualizer<SpaceItem>({
    element: toRef(props, "element"),
    config: reactive({
        items: {
            data: computed(function () {
                return props.items;
            }),

            getItemKey: function (item: SpaceItem) {
                return item.uid;
            },
        },

        layout: {
            strategy: "virtual" as const,
        },

        viewport: {
            scrollElement: computed(function (): HTMLElement | undefined {
                return props.element?.closest<HTMLElement>("[data-slot=\"scroll-area-viewport\"]") ?? undefined;
            }),
        },

        events: {
            onError: function (error) {
                toast.error(error.message);
            },
        } satisfies VirtualizerConfig<SpaceItem>["events"],
    }),
});

defineExpose({
    engine: virtualizerEngine.engine,
    state: virtualizerEngine.state,
});
</script>

<template></template>

<style></style>
