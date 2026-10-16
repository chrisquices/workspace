<script setup lang="ts">
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from 'workspace-packages/ui/sidebar';
import {RouterLink, RouterView, useRoute} from 'vue-router';
import AppSidebar from '@/components/Sidebar.vue';
import logoUrl from '../../img/logo.png?url';

const route = useRoute();
</script>

<template>
    <RouterView v-if="route.path === '/'" />

    <div v-else class="h-svh w-full p-4 sm:p-6 lg:p-8">
        <SidebarProvider
            class="h-full min-h-0 w-full flex-col overflow-hidden rounded-xl border border-border-faint bg-background shadow-surface"
        >
            <header
                class="z-sidebar w-full shrink-0 border-b border-border-faint bg-background px-6 backdrop-blur-sm"
            >
                <div
                    class="flex h-topbar-height w-full items-center justify-between gap-3"
                >
                    <div class="flex min-w-0 items-center gap-2">
                        <SidebarTrigger class="md:hidden" />
                        <RouterLink
                            to="/"
                            class="flex min-w-0 items-center gap-2.5 rounded-sm transition-colors outline-none hover:text-foreground-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                            <img
                                :src="logoUrl"
                                alt=""
                                width="32"
                                height="32"
                                class="size-8 shrink-0 object-contain"
                            />
                            <span class="truncate font-medium">Strata UI</span>
                        </RouterLink>
                    </div>
                </div>
            </header>

            <div class="flex min-h-0 w-full flex-1 overflow-hidden">
                <AppSidebar />

                <SidebarInset
                    class="h-full min-h-0 w-auto overflow-hidden bg-background font-sans"
                >
                    <div class="flex min-h-0 w-full min-w-0 flex-1 px-6">
                        <div :key="route.path" class="min-w-0 flex-1 overflow-y-auto py-8">
                            <RouterView />
                        </div>
                    </div>
                </SidebarInset>
            </div>
        </SidebarProvider>
    </div>
</template>
