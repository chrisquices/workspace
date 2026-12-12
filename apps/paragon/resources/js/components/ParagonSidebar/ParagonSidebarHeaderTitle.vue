<script setup lang="ts">
import { SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import type { Component } from "vue";

const props = defineProps<{
    icon: Component
}>();
</script>

<template>
    <SidebarHeaderTitle :icon="props.icon" class="flex-1 [&>h2]:flex-1">
        <slot />
    </SidebarHeaderTitle>
</template>
