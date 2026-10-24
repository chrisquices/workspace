<script setup lang="ts">
import { SidebarInset, SidebarProvider, SidebarTrigger } from 'workspace-packages/ui/sidebar';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import {Toast} from 'workspace-packages/ui/toast';
import AppSidebar from '@/components/Sidebar.vue';
import logoUrl from '../../img/logo.png?url';

const route = useRoute();
</script>

<template>
    <Toast />

    <RouterView v-if="route.path === '/'" />

    <div v-else class="h-svh w-full">
        <SidebarProvider
            class="h-full min-h-0 w-full flex-col overflow-hidden ambient-background max-w-7xl mx-auto py-topbar-height px-4">

            <div class="flex min-h-0 w-full flex-1 overflow-hidden ">
                <AppSidebar />

                <SidebarInset
                    class="h-full min-h-0 w-auto overflow-hidden font-sans">
                    <div class="flex min-h-0 w-full min-w-0 flex-1 px-6">
                        <div :key="route.path" class="min-w-0 flex-1 overflow-y-auto py-6">
                            <RouterView />
                        </div>
                    </div>
                </SidebarInset>
            </div>
        </SidebarProvider>
    </div>
</template>
