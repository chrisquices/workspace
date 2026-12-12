<script setup lang="ts">
import { SidebarActions } from "workspace-packages/ui/sidebar";
</script>

<template>
    <SidebarActions class="gap-1 p-0">
        <slot />
    </SidebarActions>
</template>
