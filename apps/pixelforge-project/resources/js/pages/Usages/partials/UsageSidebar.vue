<script setup lang="ts">
import { Link } from "@inertiajs/vue3";
import { Gauge, ShieldCheck, UserRound } from "@lucide/vue";
import { Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "workspace-packages/ui/sidebar";
import { index, indexAdmin } from "@/actions/App/Http/Controllers/UsageController";
import { PageAside } from "@/components/Page";
</script>

<template>
    <PageAside class="border-b border-border lg:border-r lg:border-b-0">
        <Sidebar size="default" side="left" class="min-h-0 w-full lg:w-sidebar-width" collapsible="none">
            <SidebarHeader class="border-b border-border">
                <h2 class="flex items-center gap-2 font-medium">
                    <Gauge aria-hidden="true" />
                    <span>Usages</span>
                </h2>
            </SidebarHeader>

            <SidebarContent>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton as-child :is-active="$page.component === 'Usages/IndexUser'">
                            <Link :href="index()" :aria-current="$page.component === 'Usages/IndexUser' ? 'page' : undefined">
                                <UserRound aria-hidden="true" />
                                <span>Usage (as a User)</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>

                    <SidebarMenuItem>
                        <SidebarMenuButton as-child :is-active="$page.component === 'Usages/IndexAdmin'">
                            <Link :href="indexAdmin()" :aria-current="$page.component === 'Usages/IndexAdmin' ? 'page' : undefined">
                                <ShieldCheck aria-hidden="true" />
                                <span>Usage (as an Admin)</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarContent>
        </Sidebar>
    </PageAside>
</template>

<style></style>
