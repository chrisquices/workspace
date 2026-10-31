<script setup lang="ts">
import { Toaster } from 'vue-sonner';
import { SidebarProvider } from 'workspace-packages/ui/sidebar';
</script>

<template>
    <SidebarProvider class="ambient-background relative min-h-svh">
        <Toaster />

        <header class="fixed inset-x-0 top-0 z-40 h-topbar-height-sm border-b border-topbar-border bg-topbar text-topbar-foreground"></header>

        <main class="flex min-h-0 min-w-0 flex-1 pt-topbar-height-sm pb-topbar-height-sm">
            <slot />
        </main>

        <footer class="fixed inset-x-0 bottom-0 z-40 h-topbar-height-sm border-t border-topbar-border bg-topbar text-topbar-foreground"></footer>
    </SidebarProvider>
</template>
