<script setup lang="ts">
import type { Component } from 'vue';
import { computed } from 'vue';
import { Link, usePage } from '@inertiajs/vue3';
import { Bell, BookOpen, CalendarDays, Code2, Home, LayoutDashboard, ListChecks, Settings, SlidersHorizontal } from '@lucide/vue';
import { TooltipProvider } from 'workspace-packages/ui/tooltip';
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from 'workspace-packages/ui/sidebar';
import { Tooltip, TooltipContent, TooltipTrigger } from 'workspace-packages/ui/tooltip';

type NavigationItem = { label: string; to: string; icon: Component };

const page = usePage();

function active(item: NavigationItem) {
    return page.url === item.to;
}

const leftNavigation = computed(() => [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard },
]);
</script>

<template>
    <TooltipProvider>
        <div
            class="noise-texture fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden bg-background">
            <div class="flex min-h-0 min-w-0 flex-1">
                <Sidebar
                    side="left"
                    size="icon"
                    collapsible="none"
                    class="shrink-0 bg-transparent">
                    <SidebarContent>
                        <nav>
                            <SidebarMenu>
                                <SidebarMenuItem
                                    v-for="item in leftNavigation"
                                    :key="item.to">
                                    <Tooltip>
                                        <TooltipTrigger as-child>
                                            <SidebarMenuButton
                                                as-child
                                                size="icon"
                                                :is-active="active(item)">
                                                <Link :href="item.to">
                                                    <component
                                                        :is="item.icon" />
                                                    <span class="sr-only">
                                                        {{
                                                        item.label
                                                    }}
                                                    </span>
                                                </Link>
                                            </SidebarMenuButton>
                                        </TooltipTrigger>

                                        <TooltipContent side="right">
                                            {{
                                            item.label
                                        }}
                                        </TooltipContent>
                                    </Tooltip>
                                </SidebarMenuItem>
                            </SidebarMenu>
                        </nav>
                    </SidebarContent>
                </Sidebar>
                <div class="min-h-0 min-w-0 flex-1 py-2 pr-2">
                    <div class="relative h-full space-y-2">
                        <slot />
                    </div>
                </div>
            </div>
        </div>
    </TooltipProvider>
</template>
