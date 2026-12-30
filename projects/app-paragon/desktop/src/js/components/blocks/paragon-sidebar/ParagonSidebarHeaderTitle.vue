<script setup lang="ts">
import { SidebarHeaderTitle } from "@/components/primitives/sidebar";
import type { Component } from "vue";

const props = defineProps<{
    icon: Component
}>();
</script>

<template>
    <SidebarHeaderTitle class="flex-1 [&>h2]:flex-1" :icon="props.icon">
        <slot />
    </SidebarHeaderTitle>
</template>

<style></style>
