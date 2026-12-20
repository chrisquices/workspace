<script setup lang="ts">
import { PanelLeft } from "@lucide/vue";
import { reactive } from "vue";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/primitives/sidebar";
import paragonLogo from "@/../img/paragon.png";

// region --- Sidebar State --------------------------------------------------------------------------------------------
const sidebar = reactive({
    toggle: useSidebar().toggleSidebar,
});
// endregion

</script>

<template>
    <SidebarMenu>
        <SidebarMenuItem class="group/logo">
            <SidebarMenuButton @click.exact="sidebar.toggle">
                <span class="relative size-4 shrink-0">
                    <img :src="paragonLogo" alt="" class="absolute inset-0 size-full object-contain group-hover/logo:opacity-0 group-has-[:focus-visible]/logo:opacity-0">
                    <PanelLeft class="absolute inset-0 size-full opacity-0 group-hover/logo:opacity-100 group-has-[:focus-visible]/logo:opacity-100" />
                </span>

                <span class="font-semibold tracking-wide group-data-[collapsible=icon]:hidden">Paragon</span>
            </SidebarMenuButton>
        </SidebarMenuItem>
    </SidebarMenu>
</template>

<style></style>
