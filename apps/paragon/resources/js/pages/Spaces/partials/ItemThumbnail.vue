<script setup lang="ts">
import { nextTick, reactive, useTemplateRef, watch } from "vue";
import { DotLoader } from "workspace-packages/ui/dot-loader";
import { mediaIcons } from "@/lib/media";
import ThumbnailImage from "@/pages/Spaces/partials/ThumbnailImage.vue";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    item: SpaceItem
    iconClass: string
    fit?: "cover" | "contain"
}>();

const thumbnail = reactive({
    image: useTemplateRef<InstanceType<typeof ThumbnailImage>>("image"),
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

        // Render the current image before decoding or revealing it.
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
    {
        immediate: true,
    },
);
</script>

<template>
    <div class="relative shrink-0 overflow-hidden text-foreground-muted" :aria-busy="!thumbnail.settled">
        <DotLoader v-if="props.item.thumbnailPending" label="Generating thumbnail" />

        <Transition enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                    @after-enter="thumbnail.finish">
            <div v-show="thumbnail.ready" class="absolute inset-0 flex items-center justify-center">
                <ThumbnailImage
                    v-if="props.item.thumbnailUrl && !thumbnail.failed"
                    ref="image"
                    :key="props.item.thumbnailUrl"
                    :src="props.item.thumbnailUrl"
                    :fit="props.fit" />

                <component v-else :is="mediaIcons[props.item.type]" :class="props.iconClass" aria-hidden="true" />
            </div>
        </Transition>
    </div>
</template>

<style></style>
