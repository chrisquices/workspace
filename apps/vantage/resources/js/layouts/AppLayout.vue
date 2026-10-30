<script setup lang="ts">
import { Link, usePage } from '@inertiajs/vue3';
import { LayoutDashboard } from '@lucide/vue';
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger } from 'workspace-packages/ui/sidebar';
import { dashboard } from '@/routes';
import vantageLogo from '../../img/vantage.png';

const page = usePage();
</script>

<template>
    <SidebarProvider class="relative min-h-svh ambient-background">
        <!-- Sidebar -->
        <Sidebar collapsible="icon">
            <SidebarHeader class="p-4 group-data-[collapsible=icon]:px-2">
                <div class="group/logo relative flex items-center gap-3 font-semibold tracking-wide">
                    <img :src="vantageLogo" alt="Vantage" class="size-6 shrink-0 object-contain group-data-[collapsible=icon]:group-hover/logo:opacity-0 group-data-[collapsible=icon]:group-has-[:focus-visible]/logo:opacity-0" />
                    <span class="group-data-[collapsible=icon]:hidden">Vantage</span>
                    <SidebarTrigger class="ml-auto group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:left-0 group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:group-hover/logo:opacity-100 group-data-[collapsible=icon]:focus-visible:opacity-100" />
                </div>
            </SidebarHeader>

            <!-- Navigation -->
            <SidebarContent>
                <!-- Workspace -->
                <SidebarGroup>
                    <SidebarGroupLabel>Workspace</SidebarGroupLabel>

                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton as-child :is-active="page.url.split(/[?#]/)[0] === dashboard.url()">
                                    <Link :href="dashboard()">
                                        <LayoutDashboard />
                                        <span class="group-data-[collapsible=icon]:hidden">Dashboard</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

            <!-- Sidebar rail -->
            <SidebarRail />
        </Sidebar>

        <SidebarInset class="min-h-0 min-w-0 bg-transparent">
            <div class="flex shrink-0 items-center px-4 pt-3 md:hidden">
                <SidebarTrigger />
            </div>
            <main class="min-h-0 flex-1">
                <slot />
            </main>
        </SidebarInset>
    </SidebarProvider>
</template>
