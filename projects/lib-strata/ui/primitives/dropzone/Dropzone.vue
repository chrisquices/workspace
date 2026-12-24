<script setup lang="ts">
import type { Component, HTMLAttributes } from "vue";
import { CloudUpload } from "@lucide/vue";
import { Caption } from "#ui/primitives/caption/index.js";
import { DotLoader } from "#ui/primitives/dot-loader/index.js";
import { cn } from "#ui/utils.js";

const props = withDefaults(defineProps<{
    type: "fullscreen"
    icon?: Component | null
    label?: string
    visible?: boolean
    class?: HTMLAttributes["class"]
}>(), {
    visible: true,
    label: "Drop files here",
});
</script>

<template>
    <Transition
        appear
        enter-active-class="motion-safe:transition-opacity motion-safe:duration-400"
        leave-active-class="motion-safe:transition-opacity motion-safe:duration-400"
        enter-from-class="motion-safe:opacity-0"
        leave-to-class="motion-safe:opacity-0"
    >
        <div
            v-if="props.type === 'fullscreen' && props.visible"
            data-slot="dropzone"
            :class="cn('@container absolute inset-0 z-90 flex size-full flex-col items-center justify-center gap-4 bg-overlay', props.class)"
        >
            <DotLoader animation="ripple" aria-hidden="true" />
            <component v-if="props.icon !== null" :is="props.icon ?? CloudUpload" class="relative z-10 size-8 @min-[9rem]:size-10" aria-hidden="true" />
            <Caption variant="foreground" class="relative z-10 whitespace-nowrap text-sm" :class="{ 'hidden @min-[9rem]:block': props.icon !== null }">{{ props.label }}</Caption>
        </div>
    </Transition>
</template>
