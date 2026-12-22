<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from "vue";
import { useIntersectionObserver, useMediaQuery } from "@vueuse/core";
import { DotLoader } from "@/components/primitives/dot-loader";
import { useFilePlaceholderColor } from "@/lib/file-placeholder-color";
import { mediaIcons } from "@/lib/media";
import type { SpaceItem } from "@/pages/Spaces/space-browser";

const props = defineProps<{
    item: SpaceItem
    iconClass?: string
    playOnHover?: boolean
    lazy?: boolean
}>();

// region --- Thumbnail
const container = useTemplateRef<HTMLElement>("container");
// Table rows are all mounted at once. The grid already virtualizes its cards.
const requested = ref(!props.lazy);
if (props.lazy) {
    const { stop } = useIntersectionObserver(container, entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        requested.value = true;
        stop();
    });
}
const requestedUrl = computed(() => requested.value ? props.item.thumbnailUrl : null);
const thumbnail = reactive({
    image: useTemplateRef<HTMLImageElement>("image"),

    placeholder: useFilePlaceholderColor(function () {
        return props.item.uid;
    }),

    ready: false,
    settled: false,
    failed: false,

    finish(): void {
        thumbnail.settled = true;
    },
});

const thumbnailSrc = computed(function () {
    return thumbnail.failed ? null : requestedUrl.value;
});
const failedPreviews = reactive(new Set<string>());
const previewFiles = computed(function () {
    if (!requested.value) return [];
    return props.item.previewFiles?.filter(url => !failedPreviews.has(url)).slice(0, 4) ?? [];
});
const placeholderStyle = computed(function () {
    if (thumbnailSrc.value || previewFiles.value.length) {
        return;
    }

    const swatch = thumbnail.placeholder;

    return swatch ? { backgroundColor: swatch.bg, color: swatch.accent } : undefined;
});
// endregion

// region --- Animated Preview
const animation = reactive({
    hovered: false,
    enabled: useMediaQuery("(prefers-reduced-motion: no-preference)"),
    state: "loading" as "loading" | "loaded" | "failed",
});
const animatedSrc = computed(function () {
    if (props.playOnHover && !animation.hovered) {
        return null;
    }
    return animation.enabled && !props.item.thumbnailPending ? props.item.thumbnailAnimatedUrl : null;
});

watch(
    animatedSrc,
    function () {
        animation.state = "loading";
    },
);

// endregion

// region --- Thumbnail Decoding
watch(
    [
        requestedUrl,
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
// endregion
</script>

<template>
    <div
        ref="container"
        data-slot="file-preview"
        class="relative aspect-square shrink-0 overflow-hidden text-foreground-muted"
        :aria-busy="!thumbnail.settled"
        @pointerenter="animation.hovered = $event.pointerType !== 'touch'"
        @pointerleave="animation.hovered = false">

        <!-- Loading indicator -->
        <DotLoader v-if="props.item.thumbnailPending || (thumbnailSrc && !thumbnail.ready)" label="Generating thumbnail" />

        <Transition enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                    @after-enter="thumbnail.finish">
            <div v-show="thumbnail.ready" class="absolute inset-0 flex items-center justify-center overflow-hidden rounded-sm" :style="placeholderStyle">
                <template v-if="thumbnailSrc">
                    <img
                        :src="thumbnailSrc"
                        alt=""
                        decoding="async"
                        class="pointer-events-none absolute inset-0 size-full scale-110 object-cover blur-lg"
                        draggable="false"
                        aria-hidden="true">

                    <img
                        ref="image"
                        :key="thumbnailSrc"
                        :src="thumbnailSrc"
                        alt=""
                        decoding="async"
                        class="relative size-full rounded-sm object-contain"
                        draggable="false"
                        aria-hidden="true">
                </template>

                <div v-else-if="previewFiles.length" class="grid size-full grid-cols-2 grid-rows-2 gap-px">
                    <img
                        v-for="(url, index) in previewFiles"
                        :key="url"
                        :src="url"
                        @error="failedPreviews.add(url)"
                        loading="lazy"
                        alt=""
                        decoding="async"
                        class="size-full object-cover"
                        :class="{
                            'col-span-2': previewFiles.length === 1,
                            'row-span-2': previewFiles.length <= 2 || (previewFiles.length === 3 && index === 0),
                        }"
                        draggable="false"
                        aria-hidden="true">
                </div>

                <component v-else :is="mediaIcons[props.item.type]" :class="props.iconClass ?? 'size-10'" aria-hidden="true" />
            </div>
        </Transition>

        <img
            v-if="animatedSrc && animation.state !== 'failed'"
            :key="animatedSrc"
            :src="animatedSrc"
            alt=""
            decoding="async"
            class="pointer-events-none absolute inset-0 size-full rounded-sm object-contain"
            :class="{'opacity-0': animation.state !== 'loaded'}"
            draggable="false"
            aria-hidden="true"
            @load="animation.state = 'loaded'"
            @error="animation.state = 'failed'">
    </div>
</template>

<style></style>
