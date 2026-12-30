<script setup lang="ts">
import { SidebarHeaderAction } from "@/components/primitives/sidebar";
</script>

<template>
    <SidebarHeaderAction>
        <div class="ms-auto flex shrink-0 items-center gap-1">
            <slot />
        </div>
    </SidebarHeaderAction>
</template>

<style></style>
