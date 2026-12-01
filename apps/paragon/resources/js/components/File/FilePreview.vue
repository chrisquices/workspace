<script setup lang="ts">
import { usePage } from "@inertiajs/vue3";
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from "vue";
import { DotLoader } from "workspace-packages/ui/dot-loader";
import { mediaIcons } from "@/lib/media";
import type { SpaceItem } from "@/types/space";

const props = withDefaults(defineProps<{
    item: SpaceItem
    animated?: boolean
    cover?: boolean
    iconClass?: string
}>(), {
    animated: true,
    iconClass: "size-10",
});

const page = usePage<{
    config?: { filePlaceholderColors?: { bg: string; accent: string }[] }
}>();

const thumbnail = reactive({
    image: useTemplateRef<HTMLImageElement>("image"),
    ready: false,
    settled: false,
    failed: false,

    finish(): void {
        thumbnail.settled = true;
    },
});

const fitClass = computed(function () {
    return props.cover ? "object-cover" : "object-contain";
});

const thumbnailSrc = computed(function () {
    return thumbnail.failed ? null : props.item.thumbnailUrl;
});

const previewFiles = computed(function () {
    return props.item.previewFiles?.slice(0, 4) ?? [];
});

const placeholderStyle = computed(function () {
    if (thumbnailSrc.value || previewFiles.value.length) return;

    const palette = page.props.config?.filePlaceholderColors;
    if (!palette?.length) return;

    const uid = props.item.uid;
    let hash = 2166136261;
    for (let index = 0; index < uid.length; index++) {
        hash ^= uid.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }

    const swatch = palette[(hash >>> 0) % palette.length];
    return swatch ? { backgroundColor: swatch.bg, color: swatch.accent } : undefined;
});

const animatedSrc = computed(function () {
    return props.animated && !props.item.thumbnailPending ? props.item.thumbnailAnimatedUrl : null;
});

const animationState = ref<"loading" | "loaded" | "failed">("loading");

watch(animatedSrc, function () {
    animationState.value = "loading";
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
    <div class="relative aspect-square shrink-0 overflow-hidden text-foreground-muted" :aria-busy="!thumbnail.settled">
        <DotLoader v-if="props.item.thumbnailPending" label="Generating thumbnail" />

        <Transition enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                    @after-enter="thumbnail.finish">
            <div v-show="thumbnail.ready" class="absolute inset-0 flex items-center justify-center overflow-hidden rounded-sm" :style="placeholderStyle">
                <template v-if="thumbnailSrc">
                    <img
                        v-if="!props.cover"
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
                        class="relative size-full rounded-sm"
                        :class="fitClass"
                        draggable="false"
                        aria-hidden="true">
                </template>

                <div v-else-if="previewFiles.length" class="grid size-full grid-cols-2 grid-rows-2 gap-px">
                    <img
                        v-for="(url, index) in previewFiles"
                        :key="url"
                        :src="url"
                        alt=""
                        decoding="async"
                        class="size-full rounded-sm object-cover"
                        :class="{
                            'col-span-2': previewFiles.length === 1,
                            'row-span-2': previewFiles.length <= 2 || (previewFiles.length === 3 && index === 0),
                        }"
                        draggable="false"
                        aria-hidden="true">
                </div>

                <component v-else :is="mediaIcons[props.item.type]" :class="props.iconClass" aria-hidden="true" />
            </div>
        </Transition>

        <img
            v-if="animatedSrc && animationState !== 'failed'"
            :key="animatedSrc"
            :src="animatedSrc"
            alt=""
            decoding="async"
            class="pointer-events-none absolute inset-0 size-full rounded-sm"
            :class="[fitClass, {'opacity-0': animationState !== 'loaded'}]"
            draggable="false"
            aria-hidden="true"
            @load="animationState = 'loaded'"
            @error="animationState = 'failed'">
    </div>
</template>

<style></style>
