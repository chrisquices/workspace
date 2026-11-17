<script setup lang="ts">
import { Link } from "@inertiajs/vue3";
import { LogOut, Sparkle } from "@lucide/vue";
import { onMounted, ref } from "vue";
import { Toast } from "workspace-packages/ui/toast";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from "workspace-packages/ui/sidebar";
import { index as generations } from "@/actions/App/Http/Controllers/GenerationController";
import { PreviewProvider, providePreview } from "@/components/Preview";
import { logout } from "@/routes";
import esbelleLogo from "@/../img/esbelle.png";

const toastMounted = ref(false);

onMounted(function () {
    toastMounted.value = true;
});

providePreview();
</script>

<template>
    <SidebarProvider class="h-svh overflow-hidden bg-background solid-surface noise-texture">
        <Toast v-if="toastMounted" position="top-center" />
        <PreviewProvider />

        <!-- Navigation -->
        <Sidebar collapsible="none" size="icon" class="bg-transparent solid-surface-none noise-texture-none py-2.5">
            <SidebarHeader>
                <img :src="esbelleLogo" alt="Esbelle" class="h-topbar-height-xs w-full object-contain py-1.25" />
            </SidebarHeader>

            <!-- Main navigation -->
            <SidebarContent>
                <SidebarMenu class="gap-4">
                    <SidebarMenuItem>
                        <SidebarMenuButton as-child size="icon" :is-active="$page.component === 'Generations/Index'">
                            <Link :href="generations()" title="Generations">
                                <Sparkle />
                                <span class="sr-only">Generations</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarContent>

            <!-- Sign out -->
            <SidebarFooter>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton as-child size="icon">
                            <Link :href="logout()" as="button" title="Sign out">
                                <LogOut />
                                <span class="sr-only">Sign out</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarFooter>
        </Sidebar>

        <div class="relative flex min-h-0 min-w-0 flex-1 flex-col py-4 pr-4">
            <main class="flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border-[0.5px] border-border bg-surface shadow-surface solid-surface noise-texture">
                <slot />
            </main>
        </div>
    </SidebarProvider>
</template>
