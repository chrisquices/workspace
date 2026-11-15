<script setup lang="ts">
import { nextTick, reactive, useTemplateRef, watch } from "vue";
import { DotLoader } from "workspace-packages/ui/dot-loader";
import { mediaIcons } from "@/lib/media";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    item: SpaceItem;
    iconClass: string;
}>();

// region --- Thumbnail ------------------------------------------------------------------------------------------------
const thumbnail = reactive({
    image: useTemplateRef<HTMLImageElement>("image"),
    ready: false,
    settled: false,
    failed: false,

    finish(): void {
        thumbnail.settled = true;
    },
});

watch(
    [
        function () {
            return props.item.thumbnailUrl;
        },
        function () {
            return !props.item.thumbnailUrl && props.item.supportsThumbnail && props.item.thumbnailPending;
        },
    ],
    async function ([url, pending], _, onCleanup) {
        thumbnail.ready = false;
        thumbnail.settled = false;
        thumbnail.failed = false;

        let cancelled = false;

        onCleanup(function () {
            cancelled = true;
        });

        // Render the loader and current image before decoding or revealing either result.
        await nextTick();

        if (cancelled) return;

        if (!url) {
            thumbnail.ready = !pending;
            return;
        }

        const image = thumbnail.image;

        if (!image) return;

        try {
            await image.decode();
        } catch {
            if (cancelled) return;

            thumbnail.failed = true;
        }

        if (cancelled) return;

        thumbnail.ready = true;
    },
    {immediate: true},
);
// endregion
</script>

<template>
    <div class="relative shrink-0 overflow-hidden bg-surface-muted solid-surface noise-texture text-foreground-muted" :aria-busy="!thumbnail.settled">
        <DotLoader v-if="!thumbnail.settled" label="Loading thumbnail" />

        <Transition enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                    @after-enter="thumbnail.finish">
            <div v-show="thumbnail.ready" class="absolute inset-0 flex items-center justify-center bg-surface-muted solid-surface noise-texture">
                <img
                    v-if="props.item.thumbnailUrl && !thumbnail.failed"
                    :key="props.item.thumbnailUrl"
                    ref="image"
                    :src="props.item.thumbnailUrl"
                    alt=""
                    decoding="async"
                    class="size-full object-cover"
                    draggable="false"
                    aria-hidden="true">

                <component v-else :is="mediaIcons[props.item.type]" :class="props.iconClass" aria-hidden="true" />
            </div>
        </Transition>
    </div>
</template>
