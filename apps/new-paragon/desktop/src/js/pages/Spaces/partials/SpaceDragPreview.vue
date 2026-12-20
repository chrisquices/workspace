<script setup lang="ts">
import CardFan from "workspace-packages/ui/blocks/card-fan/CardFan.vue";
import { Dropzone } from "@/components/primitives/dropzone";
import { TruncateMiddle } from "@/components/primitives/truncate-middle";
import FilePreview from "@/components/file/FilePreview.vue";
import type { useSpaceDrag } from "@/pages/Spaces/space-drag";

const props = defineProps<{
    drag: ReturnType<typeof useSpaceDrag>
}>();
</script>

<template>
    <Teleport v-if="props.drag.sidebarRow" :to="props.drag.sidebarRow">
        <Dropzone type="fullscreen" class="pointer-events-none" :icon="null" label="Move here" />
    </Teleport>

    <Teleport to="body">
        <Transition
            enter-active-class="transition-[opacity,scale] duration-200 ease-out motion-reduce:transition-none"
            enter-from-class="opacity-0 scale-95"
            leave-active-class="transition-[opacity,scale] duration-200 ease-in motion-reduce:transition-none"
            leave-to-class="opacity-0 scale-95">
            <div
                v-if="props.drag.state?.point && props.drag.state.payload"
                class="pointer-events-none fixed top-0 left-0 z-overlay w-24"
                :style="{ transform: `translate(${props.drag.state.point.x + 12}px, ${props.drag.state.point.y + 12}px)` }"
                aria-hidden="true">

                <!-- Dragged items -->
                <CardFan
                    v-slot="{ item }"
                    :items="props.drag.state.payload.items"
                    :item-key="item => item.uid"
                    :show-item-count="props.drag.state.payload.items.length > 1">
                    <FilePreview play-on-hover :item="item" />
                </CardFan>

                <div v-if="props.drag.state.payload.items.length === 1" class="absolute inset-x-0 bottom-0 rounded-b-lg bg-linear-to-t from-black/80 to-transparent px-2 pb-2 pt-6 text-white">

                    <!-- File name -->
                    <TruncateMiddle class="block text-xs font-medium">{{ props.drag.state.payload.items[0].name }}</TruncateMiddle>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style></style>
