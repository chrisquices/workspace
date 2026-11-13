<script setup lang="ts">
import { computed, reactive, toRef } from "vue";
import { toast } from "vue-sonner";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import type { VirtualizerConfig } from "workspace-packages/ui-engines/virtualize";
import type { LibraryItem } from "@/types/library";

const props = defineProps<{
    element: HTMLElement | null;
    items: LibraryItem[];
}>();

// region --- Virtualizer ----------------------------------------------------------------------------------------------
const virtualizerEngine = useVirtualizer<LibraryItem>({
    element: toRef(props, "element"),

    config: reactive({
        items: {
            data: computed(function () {
                return props.items;
            }),

            getItemKey: function (item: LibraryItem) {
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
        } satisfies VirtualizerConfig<LibraryItem>["events"],
    }),
});

defineExpose({
    engine: virtualizerEngine.engine,
    state: virtualizerEngine.state,
});
// endregion
</script>

<template></template>
