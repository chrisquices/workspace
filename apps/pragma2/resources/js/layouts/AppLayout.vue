<script setup lang="ts">
import type { Component } from 'vue';
import { computed } from 'vue';
import { Link, router, usePage } from '@inertiajs/vue3';
import { Users, CodeXml, DoorOpen, LayoutDashboard, LogOut, Settings, Plus, Library } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { dashboard, library, logout as logoutRoute } from '@/routes';

type NavigationItem = { label: string; to: string; icon: Component };
type FooterNavigationItem = {
    label: string;
    icon: Component;
    to?: string;
    action?: () => void;
};

const page = usePage();
const workspaceNavigation: NavigationItem[] = [
    { label: 'Add', to: '/add-workspace', icon: Plus },
    { label: 'Workspace 1', to: '/workspace', icon: CodeXml },
    { label: 'Workspace 2', to: '/workspace2', icon: CodeXml },
];

function active(item: NavigationItem) {
    return page.url === item.to;
}

function signOut(): void {
    router.post(logoutRoute().url);
}

const primaryNavigation = computed(function (): NavigationItem[] {
    return [
        { label: 'Dashboard', to: dashboard().url, icon: LayoutDashboard },
        { label: 'Sessions', to: '/sessions', icon: Users },
        { label: 'Library', to: library().url, icon: Library },
        { label: 'Settings', to: '/settings', icon: Settings },
    ];
});

const footerNavigation: FooterNavigationItem[] = [
    { label: 'Join', to: '/join', icon: DoorOpen },
    { label: 'Log out', icon: LogOut, action: signOut },
];

function handleFooterNavigation(item: FooterNavigationItem): void {
    if (item.to) {
        router.visit(item.to);

        return;
    }

    item.action?.();
}
</script>

<template>
    <div class="fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden ambient-background">

        <div class="z-10 min-h-0 min-w-0 flex-1 overflow-hidden">
            <div class="relative h-full space-y-2 overflow-y-auto">
                <slot />
            </div>
        </div>

        <footer class="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-border bg-topbar px-2 h-topbar-height sm:px-4">
            <nav class="flex items-center gap-1 sm:gap-2">
                <template v-for="item in workspaceNavigation" :key="item.label">

                    <!-- Workspace -->
                    <Button type="button" :variant="active(item) ? 'secondary' : 'ghost'" size="default" as-child :class="[!active(item) && 'brightness-75']">
                        <Link :href="item.to">
                            <component :is="item.icon" />
                        </Link>
                    </Button>
                </template>
            </nav>

            <!-- Primary navigation -->
            <nav class="flex items-center gap-1 sm:gap-2">
                <template v-for="item in primaryNavigation" :key="item.to">

                    <!-- Navigation link -->
                    <Button type="button" :variant="active(item) ? 'secondary' : 'ghost'" size="icon" as-child :class="[!active(item) && 'brightness-75']">
                        <Link :href="item.to">
                            <component :is="item.icon" />
                            <span class="sr-only">{{ item.label }}</span>
                        </Link>
                    </Button>
                </template>
            </nav>

            <!-- Account actions -->
            <nav class="flex items-center justify-self-end gap-1 sm:gap-2">
                <template v-for="item in footerNavigation" :key="item.label">

                    <!-- Account action -->
                    <Button type="button" variant="ghost" size="icon" class="size-8 rounded-lg sm:size-10" @click="handleFooterNavigation(item)">
                        <component :is="item.icon" />
                        <span class="sr-only">{{ item.label }}</span>
                    </Button>
                </template>
            </nav>
        </footer>
    </div>
</template>
