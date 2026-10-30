<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { DialogContent } from "reka-ui";
import { Dialog, DialogTitle } from "workspace-packages/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupInput } from "workspace-packages/ui/input-group";
import { FolderOpen, MessageSquare, Plus, Search, X } from "@lucide/vue";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "workspace-packages/ui/sidebar";
import { Button } from "workspace-packages/ui/button";
import type { AgentConversation, AgentProject } from "@/types/agent";

const props = defineProps<{ projects: AgentProject[] }>();
const emit = defineEmits<{
  selectConversation: [conversationId: string];
}>();
const open = defineModel<boolean>("open", { default: false });
const selectedProject = defineModel<AgentProject | null>("project", { default: null });
const selectedConversation = defineModel<AgentConversation | null>("conversation", { default: null });
const project = ref<AgentProject | null>(null);
const projectSearch = ref("");
const conversationSearch = ref("");

const projects = computed(function () {
  return props.projects.filter(function (entry) {
    return entry.name.toLowerCase().includes(projectSearch.value.trim().toLowerCase());
  });
});

const conversations = computed(function () {
  return (project.value?.conversations ?? []).filter(function (entry) {
    return (entry.title || "Untitled conversation").toLowerCase().includes(conversationSearch.value.trim().toLowerCase());
  });
});

watch(open, (isOpen) => {
  if (!isOpen) return;

  project.value = selectedProject.value ?? props.projects[0] ?? null;
  projectSearch.value = "";
  conversationSearch.value = "";
});

function selectProject(value: AgentProject): void {
  project.value = value;
  conversationSearch.value = "";
}

function selectConversation(value: AgentConversation | null = null): void {
  selectedProject.value = project.value;
  if (selectedConversation.value?.id !== value?.id) {
    selectedConversation.value = value;
  }
  open.value = false;

  if (value) emit("selectConversation", value.id);
}
</script>

<template>
  <Dialog v-model:open="open" :modal="false">
    <div v-if="open" class="absolute inset-0 z-40 rounded-[inherit] bg-overlay" @click.self="open = false" />
    <DialogContent
        :aria-describedby="undefined"
        class="absolute left-1/2 top-1/2 z-50 flex h-[min(32rem,calc(100%-2rem))] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-popover noise-texture solid-surface"
        @interact-outside.prevent
    >
      <div class="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <DialogTitle class="text-sm font-medium">Projects and conversations</DialogTitle>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Close picker" @click="open = false"><X /></Button>
      </div>
      <div class="flex min-h-0 flex-1 overflow-hidden text-left">

        <!-- Projects -->
        <Sidebar size="sm" collapsible="none" class="min-w-0 w-2/5! max-w-60 shrink-0 border-r border-sidebar-border bg-transparent">

          <!-- Search conversations -->
          <div class="px-2 pt-2 flex items-center gap-2">
            <InputGroup>
              <InputGroupAddon>
                <Search/>
              </InputGroupAddon>

              <InputGroupInput v-model="projectSearch" type="search" placeholder="Search projects…" aria-label="Search projects"/>
            </InputGroup>

          </div>

          <!-- Project list -->
          <SidebarContent>
            <SidebarMenu v-if="projects.length">
              <SidebarMenuItem v-for="entry in projects" :key="entry.id">
                <SidebarMenuButton type="button" :is-active="entry.id === project?.id" @click="selectProject(entry)">
                  <FolderOpen/>
                  <span>{{ entry.name }}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>

            <!-- No projects -->
            <Empty v-else class="p-4 md:p-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FolderOpen/>
                </EmptyMedia>
                <EmptyTitle>{{ projectSearch ? "No matching projects" : "No projects" }}</EmptyTitle>
                <EmptyDescription>{{ projectSearch ? "Try another search." : "Your projects will appear here." }}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </SidebarContent>
        </Sidebar>

        <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2">

          <div v-if="project" class="flex items-center gap-2 w-full">

            <!-- Search conversations -->
            <InputGroup>
              <InputGroupAddon>
                <Search/>
              </InputGroupAddon>

              <InputGroupInput v-model="conversationSearch" type="search" placeholder="Search conversations…" aria-label="Search conversations"/>
            </InputGroup>

            <!-- New Conversation -->
            <Button type="button" variant="secondary" size="icon" aria-label="New conversation" @click="selectConversation()">
              <Plus/>
            </Button>
          </div>

          <div v-if="conversations.length" class="min-h-0 flex-1 overflow-y-auto">

            <!-- Conversations -->
            <Button v-for="conversation in conversations" :key="conversation.id" type="button" :variant="conversation.id === selectedConversation?.id ? 'secondary' : 'ghost'" size="default" class="w-full justify-start font-normal"
                    @click="selectConversation(conversation)">
              <MessageSquare/>
              <span class="truncate">{{ conversation.title || "Untitled conversation" }}</span>
            </Button>
          </div>

          <!-- No conversations -->
          <Empty v-else class="p-4 md:p-4">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquare/>
              </EmptyMedia>
              <EmptyTitle>{{ conversationSearch ? "No matching conversations" : "No conversations" }}</EmptyTitle>
              <EmptyDescription v-if="project">Add a new conversation to get started</EmptyDescription>
              <EmptyDescription v-if="!project">Select a project to see its conversations</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
