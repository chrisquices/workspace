<script setup lang="ts">
import {
    BookOpen,
    FileCode2,
    FileText,
    MessageSquare,
    SquareTerminal,
} from '@lucide/vue';
import { Badge } from 'workspace-packages/ui/badge';

import { Button } from 'workspace-packages/ui/button';

import { Separator } from 'workspace-packages/ui/separator';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarGroupContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from 'workspace-packages/ui/sidebar';
import type { OpenCodeProject } from '@/types/opencode';

defineProps<{
    projects: OpenCodeProject[];
}>();
</script>

<template>

    <!-- Workspace information -->
    <Sidebar
        side="right"
        collapsible="none"
        class="hidden w-full border-l border-sidebar-border lg:flex"
        role="complementary">
        <SidebarHeader
            class="flex-row items-center justify-between border-b border-sidebar-border px-4">
            <h2 class="text-sm font-medium">Workspace</h2>

            <!-- Local -->
            <Badge variant="secondary" size="sm">
                Local
            </Badge>
        </SidebarHeader>

        <!-- Review and project context -->
        <SidebarContent class="gap-5 py-4">

            <!-- Needs review 3 -->
            <SidebarGroup>
                <SidebarGroupLabel class="justify-between"> Needs review <span class="font-mono tracking-normal">3</span> </SidebarGroupLabel>
                <SidebarGroupContent class="contents">
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                type="button"
                                class="gap-2.5 text-xs">
                                <FileCode2 />
                                <span class="flex-1">Index.vue</span>
                                <small
                                    class="font-mono text-xs text-emerald-400">+48</small
                                >
                            </SidebarMenuButton>
                        </SidebarMenuItem>

                        <SidebarMenuItem>
                            <SidebarMenuButton
                                type="button"
                                class="gap-2.5 text-xs">
                                <FileCode2 />
                                <span class="flex-1">AppLayout.vue</span>
                                <small
                                    class="font-mono text-xs text-emerald-400">+12</small
                                >
                            </SidebarMenuButton>
                        </SidebarMenuItem>

                        <SidebarMenuItem>
                            <SidebarMenuButton
                                type="button"
                                class="gap-2.5 text-xs">
                                <FileText />
                                <span class="flex-1">app.css</span>
                                <small
                                    class="font-mono text-xs text-emerald-400">+6</small
                                >
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarGroupContent>
            </SidebarGroup>

            <!-- Approved 0 -->
            <SidebarGroup>
                <SidebarGroupLabel class="justify-between"> Approved <span class="font-mono tracking-normal">0</span> </SidebarGroupLabel>
                <SidebarGroupContent class="contents">
                    <p
                        class="px-4 py-1 text-xs leading-5 text-foreground-subtle">
                        Reviewed files will appear here.
                    </p>
                </SidebarGroupContent>
            </SidebarGroup>

            <!-- Separator -->
            <Separator />

            <!-- Project context -->
            <SidebarGroup>
                <SidebarGroupLabel>Project context</SidebarGroupLabel>
                <SidebarGroupContent class="contents">
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton type="button" class="text-xs">
                                <BookOpen />
                                <span>AGENTS.md</span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>

                        <SidebarMenuItem>
                            <SidebarMenuButton type="button" class="text-xs">
                                <FileText />
                                <span>Project notes</span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarGroupContent>
            </SidebarGroup>
        </SidebarContent>

        <!-- Agent session actions -->
        <SidebarFooter class="gap-3 border-t border-sidebar-border p-4">
            <div class="flex items-center justify-between text-xs">
                <span class="flex items-center gap-2 text-foreground-muted">
                    <MessageSquare class="size-3.5" />
                    Agent session
                </span>
                <span class="flex items-center gap-1.5">
                    <span class="size-1.5 rounded-full bg-emerald-400" />
                    Ready
                </span>
            </div>

            <!-- Open terminal -->
            <Button
                type="button"
                variant="outline"
                size="sm"
                class="w-full font-normal">
                <SquareTerminal />
                Open terminal
            </Button>
        </SidebarFooter>
    </Sidebar>
</template>
