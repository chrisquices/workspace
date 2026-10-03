<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { ChevronDown, FolderOpen, Plus, Search } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from 'workspace-packages/ui/empty';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
} from 'workspace-packages/ui/input-group';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from 'workspace-packages/ui/popover';
import { ScrollArea } from 'workspace-packages/ui/scroll-area';
import {
    Sidebar,
    SidebarContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from 'workspace-packages/ui/sidebar';
import { computed, ref } from 'vue';
import * as CodeController from '@/actions/App/Http/Controllers/CodeController';
import type { OpenCodeProject } from '@/types/opencode';

const props = defineProps<{
    projects: OpenCodeProject[];
    activeProjectId: string | null;
    activeConversationId: string | null;
}>();

const open = ref(false);
const selectedProjectId = ref<string | null>(null);
const activeProject = computed(() =>
    props.projects.find((project) => project.id === props.activeProjectId),
);
const triggerProject = computed(() => activeProject.value ?? props.projects[0]);
const activeConversation = computed(() =>
    activeProject.value?.conversations.find(
        (conversation) => conversation.id === props.activeConversationId,
    ),
);
const selectedProject = computed(
    () =>
        props.projects.find(
            (project) => project.id === selectedProjectId.value,
        ) ?? triggerProject.value,
);

function setOpen(value: boolean): void {
    open.value = value;

    if (value) {
        selectedProjectId.value = triggerProject.value?.id ?? null;
    }
}
</script>

<template>
    <header
        class="flex h-topbar-height shrink-0 items-center justify-center border-b border-topbar-border bg-topbar px-4 text-topbar-foreground">

        <!-- Project and conversation picker -->
        <Popover :open="open" @update:open="setOpen">
            <PopoverTrigger as-child>

                <!-- Choose project and conversation -->
                <Button
                    type="button"
                    variant="input"
                    class="w-128 max-w-full gap-2">
                    <FolderOpen />
                    <span class="max-w-32 truncate text-foreground-muted">{{
                        triggerProject?.name ?? 'Select project'
                    }}</span>
                    <span class="text-foreground-subtle">/</span>
                    <span class="min-w-0 flex-1 truncate text-left">
                        {{
                            activeConversationId
                                ? activeConversation?.title ||
                                  'Untitled conversation'
                                : 'New conversation'
                        }}
                    </span>
                    <ChevronDown class="text-foreground-muted" />
                </Button>
            </PopoverTrigger>

            <PopoverContent
                side="bottom"
                align="center"
                :side-offset="8"
                :collision-padding="12"
                class="w-[min(48rem,calc(100vw-2rem))] overflow-hidden p-0 [&>[data-slot=card]]:border-0 [&>[data-slot=card]]:p-0 [&>[data-slot=card]>[data-slot=card-content]]:p-0">
                <div
                    class="flex h-[min(24rem,calc(100svh-var(--topbar-height)-2rem))] min-h-0 overflow-hidden">

                    <!-- Projects -->
                    <Sidebar
                        size="sm"
                        collapsible="none"
                        class="w-2/5 shrink-0 border-r border-sidebar-border sm:w-(--sidebar-width-sm)"
                        role="navigation">
                        <SidebarHeader
                            class="shrink-0 border-b border-sidebar-border px-4">
                            <h2 class="text-sm font-medium">Projects</h2>
                        </SidebarHeader>

                        <!-- Project list -->
                        <SidebarContent class="py-2">
                            <SidebarMenu v-if="projects.length">
                                <SidebarMenuItem
                                    v-for="project in projects"
                                    :key="project.id">
                                    <SidebarMenuButton
                                        type="button"
                                        :is-active="
                                            project.id === selectedProject?.id
                                        "
                                        @click="selectedProjectId = project.id">
                                        <FolderOpen />
                                        <span>{{ project.name }}</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            </SidebarMenu>

                            <!-- No Projects -->
                            <Empty
                                v-else
                                class="mx-2 rounded-sm bg-foreground/5 p-4 md:p-4">
                                <EmptyHeader class="contents">
                                    <EmptyTitle class="text-xs text-foreground-muted">No Projects</EmptyTitle>
                                    <EmptyDescription class="sr-only">Add a project to start a conversation.</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        </SidebarContent>
                    </Sidebar>

                    <!-- Conversations -->
                    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
                        <div
                            class="flex h-heading-height w-full shrink-0 items-center gap-2 border-b border-border px-3">

                            <!-- Search conversations -->
                            <InputGroup class="min-w-0 flex-1">
                                <InputGroupAddon>
                                    <Search />
                                </InputGroupAddon>

                                <InputGroupInput type="search" placeholder="Search conversations…" />
                            </InputGroup>

                            <!-- New conversation -->
                            <Button
                                type="button"
                                variant="outline"
                                size="icon">
                                <Plus />
                            </Button>
                        </div>

                        <!-- Scrollable conversations -->
                        <ScrollArea
                            v-if="selectedProject?.conversations.length"
                            class="min-h-0 flex-1 py-2">
                            <SidebarMenu>
                                <SidebarMenuItem
                                    v-for="conversation in selectedProject.conversations"
                                    :key="conversation.id">
                                    <SidebarMenuButton
                                        as-child
                                        :is-active="
                                            conversation.id ===
                                            activeConversationId
                                        ">
                                        <Link
                                            :href="
                                                CodeController.index(
                                                    conversation.id,
                                                ).url
                                            "
                                            @click="open = false">
                                            <span>{{
                                                conversation.title ||
                                                'Untitled conversation'
                                            }}</span>
                                        </Link>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            </SidebarMenu>
                        </ScrollArea>

                        <!-- No Conversations -->
                        <Empty
                            v-else
                            class="m-2 rounded-sm bg-foreground/5 p-4 md:p-4">
                            <EmptyHeader class="contents">
                                <EmptyTitle class="text-xs text-foreground-muted">No Conversations</EmptyTitle>
                                <EmptyDescription class="sr-only">Choose another project or search to find a conversation.</EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    </header>
</template>
