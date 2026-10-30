<script setup lang="ts">
import { Link, usePage } from '@inertiajs/vue3';
import { Building2, GraduationCap, LayoutDashboard, Map, ShieldCheck, UserRoundCog, UsersRound } from '@lucide/vue';
import { Toaster } from 'vue-sonner';
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger } from 'workspace-packages/ui/sidebar';
import { dashboard } from '@/routes';
import { index as zones } from '@/routes/zones';
import { index as staff } from '@/routes/staff';
import { index as departments } from '@/routes/departments';
import { index as students } from '@/routes/students';
import { index as roles } from '@/routes/roles';
import { index as users } from '@/routes/users';
import SidebarLogoToggle from '@/components/SidebarLogoToggle.vue';

// region --- Sidebar State ----------------------------------------------------------------------------------------------------------------
const page = usePage();

// endregion
</script>

<template>
    <SidebarProvider class="ambient-background relative min-h-svh">
        <Toaster />

        <!-- Sidebar -->
        <Sidebar collapsible="icon">
            <SidebarHeader class="px-0">
                <SidebarLogoToggle />
            </SidebarHeader>

            <!-- Navigation -->
            <SidebarContent>

                <!-- General -->
                <SidebarGroup>
                    <SidebarGroupLabel>
                        General
                    </SidebarGroupLabel>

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

                            <SidebarMenuItem>
                                <SidebarMenuButton as-child :is-active="page.url.split(/[?#]/)[0] === zones.url()">
                                    <Link :href="zones()">
                                        <Map />
                                        <span class="group-data-[collapsible=icon]:hidden">Zones</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>

                <!-- Institution -->
                <SidebarGroup>
                    <SidebarGroupLabel>
                        Institution
                    </SidebarGroupLabel>

                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton as-child :is-active="page.url.split(/[?#]/)[0] === staff.url()">
                                    <Link :href="staff()">
                                        <UsersRound />
                                        <span class="group-data-[collapsible=icon]:hidden">Staff</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>

                            <SidebarMenuItem>
                                <SidebarMenuButton as-child :is-active="page.url.split(/[?#]/)[0] === departments.url()">
                                    <Link :href="departments()">
                                        <Building2 />
                                        <span class="group-data-[collapsible=icon]:hidden">Departments</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>

                <!-- Students -->
                <SidebarGroup>
                    <SidebarGroupLabel>
                        Students
                    </SidebarGroupLabel>

                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton as-child :is-active="page.url.split(/[?#]/)[0] === students.url()">
                                    <Link :href="students()">
                                        <GraduationCap />
                                        <span class="group-data-[collapsible=icon]:hidden">Students</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>

                <!-- System -->
                <SidebarGroup>
                    <SidebarGroupLabel>
                        System
                    </SidebarGroupLabel>

                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton as-child :is-active="page.url.split(/[?#]/)[0] === users.url()">
                                    <Link :href="users()">
                                        <UserRoundCog />
                                        <span class="group-data-[collapsible=icon]:hidden">Users</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>

                            <SidebarMenuItem>
                                <SidebarMenuButton as-child :is-active="page.url.split(/[?#]/)[0] === roles.url()">
                                    <Link :href="roles()">
                                        <ShieldCheck />
                                        <span class="group-data-[collapsible=icon]:hidden">Roles</span>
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
            <main class="flex min-h-0 flex-1">
                <slot />
            </main>
        </SidebarInset>
    </SidebarProvider>
</template>
