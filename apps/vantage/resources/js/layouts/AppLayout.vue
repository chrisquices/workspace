<script setup lang="ts">
import { Link, usePage } from '@inertiajs/vue3';
import { LayoutDashboard, PanelsTopLeft } from '@lucide/vue';
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger } from 'workspace-packages/ui/sidebar';
import { dashboard } from '@/routes';

const page = usePage();
</script>

<template>
    <SidebarProvider class="relative min-h-svh ambient-background">
        <!-- Sidebar -->
        <Sidebar>
            <SidebarHeader class="p-4">
                <div class="flex items-center gap-3 font-semibold tracking-wide">
                    <PanelsTopLeft class="size-5 text-primary" />
                    <span>Vantage</span>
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
                                        <span>Dashboard</span>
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
