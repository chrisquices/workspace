<script setup lang="ts">
import { useTemplateRef } from "vue";

const props = withDefaults(defineProps<{
    src: string
    fit?: "cover" | "contain"
}>(), {
    fit: "cover",
});

const emit = defineEmits<{
    load: []
    error: []
}>();
const image = useTemplateRef<HTMLImageElement>("image");

async function decode(): Promise<void> {
    await image.value?.decode();
}

defineExpose({ decode });
</script>

<template>
    <div class="relative size-full overflow-hidden rounded-sm">
        <img
            v-if="props.fit === 'contain'"
            :src="props.src"
            alt=""
            decoding="async"
            class="pointer-events-none absolute inset-0 size-full scale-110 object-cover blur-lg"
            draggable="false"
            aria-hidden="true">

        <img
            ref="image"
            :src="props.src"
            alt=""
            decoding="async"
            class="relative size-full rounded-sm"
            :class="props.fit === 'contain' ? 'object-contain' : 'object-cover'"
            draggable="false"
            aria-hidden="true"
            @load="emit('load')"
            @error="emit('error')">
    </div>
</template>

<style></style>
