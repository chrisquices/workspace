<script setup lang="ts">
import { PanelLeft } from '@lucide/vue';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from 'workspace-packages/ui/sidebar';
import vantageLogo from '@/../img/vantage.png';

// region --- Sidebar State ----------------------------------------------------------------------------------------------------------------
const { toggleSidebar } = useSidebar();

// endregion
</script>

<template>
    <SidebarMenu>
        <SidebarMenuItem class="group/logo">
            <SidebarMenuButton @click="toggleSidebar">
                <span class="relative size-4 shrink-0">
                    <img
                        :src="vantageLogo"
                        alt=""
                        class="absolute inset-0 size-full object-contain group-hover/logo:opacity-0 group-has-[:focus-visible]/logo:opacity-0" />
                    <PanelLeft
                        class="absolute inset-0 size-full opacity-0 group-hover/logo:opacity-100 group-has-[:focus-visible]/logo:opacity-100" />
                </span>
                <span class="font-semibold tracking-wide group-data-[collapsible=icon]:hidden">Vantage</span>
            </SidebarMenuButton>
        </SidebarMenuItem>
    </SidebarMenu>
</template>
