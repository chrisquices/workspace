<script setup lang="ts">
import type { Component, HTMLAttributes } from "vue";

withDefaults(defineProps<{
    class?: HTMLAttributes["class"]
    videoSrc?: string | null
    poster?: string | null
    imageSrc?: string | null
    alt?: string
    fallbackIcon?: Component
}>(), {
    alt: "",
});
</script>

<template>

</template>
