<script setup lang="ts">
import { Link, usePage } from "@inertiajs/vue3";
import { reactive } from "vue";
import { Button } from "workspace-packages/ui/button";
import { LayoutDashboard, LibraryBig, LogOut } from "@lucide/vue";
import { Toast } from "workspace-packages/ui/toast";
import { Sidebar, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from "workspace-packages/ui/sidebar";
import { FileViewerProvider, provideFileViewer } from "@/components/FileViewer";
import { logout } from "@/routes";
import { index as dashboard } from "@/routes/dashboard";
import { show as space } from "@/routes/spaces";
import type { Space } from "@/types/space";

// region --- Space Navigation -----------------------------------------------------------------------------------------
const navigation = reactive({
    page: usePage<{ selectedSpace?: Space }>(),
});

// endregion

// region --- File Viewer ----------------------------------------------------------------------------------------------
provideFileViewer();
// endregion

</script>

<template>
    <Toast position="top-center" />
    <FileViewerProvider />
    <SidebarProvider class="relative isolate h-svh overflow-hidden ambient-background app-ambient-glow">

        <!-- Navigation sidebar -->
        <Sidebar size="icon" class="bg-transparent solid-surface-none noise-texture-none" collapsible="none" role="navigation" aria-label="Main navigation">
            <SidebarContent>
                <SidebarMenu class="gap-4">
                    <SidebarMenuItem>
                        <SidebarMenuButton as-child size="icon" tooltip="Dashboard" :is-active="navigation.page.component === 'Dashboard/Index'">
                            <Link :href="dashboard()" aria-label="Dashboard" :aria-current="navigation.page.component === 'Dashboard/Index' ? 'page' : undefined">
                                <LayoutDashboard aria-hidden="true" />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>

                    <SidebarMenuItem v-for="entry in navigation.page.props.spaces" :key="entry.uid">
                        <SidebarMenuButton as-child size="icon" :tooltip="entry.name" :is-active="navigation.page.props.selectedSpace?.uid === entry.uid">
                            <Link :href="space(`sp-${entry.uid}`)" preserve-state view-transition prefetch cache-tags="space" :aria-label="entry.name" :aria-current="navigation.page.props.selectedSpace?.uid === entry.uid ? 'true' : undefined">
                                <LibraryBig aria-hidden="true" />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarContent>

            <SidebarFooter class="justify-center px-0">

                <!-- Log out -->
                <Button as-child variant="link" size="icon-sm">
                    <Link as="button" :href="logout()" aria-label="Log Out">
                        <LogOut aria-hidden="true" />
                    </Link>
                </Button>
            </SidebarFooter>
        </Sidebar>

        <div class="flex min-h-0 min-w-0 flex-1 py-2 pr-2">
            <main class="relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden bg-surface solid-surface noise-texture rounded-2xl">
                <slot />
            </main>
        </div>
    </SidebarProvider>
</template>

<style></style>
