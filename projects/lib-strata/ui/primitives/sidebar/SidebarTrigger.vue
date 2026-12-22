<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { PanelLeft } from "@lucide/vue";
import { cn } from "../../utils.js";
import { Button } from "../button/index.js";
import { useSidebar } from "./utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();

const { toggleSidebar } = useSidebar();
</script>

<template>
    <Button
        data-sidebar="trigger"
        data-slot="sidebar-trigger"
        variant="ghost"
        size="icon"
        :class="cn('', props.class)"
        @click="toggleSidebar"
    >
        <PanelLeft />
        <span class="sr-only">Toggle Sidebar</span>
    </Button>
</template>
