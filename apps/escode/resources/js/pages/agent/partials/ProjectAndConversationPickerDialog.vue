<script setup lang="ts">
import {InputGroup, InputGroupAddon, InputGroupInput} from "../../../../../../../shared/packages-js/ui/src/components/input-group";
import {FolderOpen, MessageSquare, Plus, Search} from "@lucide/vue";
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from "../../../../../../../shared/packages-js/ui/src/components/empty";
import {Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem} from "../../../../../../../shared/packages-js/ui/src/components/sidebar";
import {Button} from "../../../../../../../shared/packages-js/ui/src/components/button";
</script>

<template>
  <div ref="conversationPickerContent" :inert="!conversationPicker.isOpen" class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 overflow-hidden border rounded-2xl border-border bg-popover noise-texture solid-surface text-left">

    <!-- Projects -->
    <Sidebar size="sm" collapsible="none" class="min-w-0 shrink-0 border-r border-sidebar-border bg-transparent">

      <!-- Search conversations -->
      <div class="px-2 pt-2 flex items-center gap-2">
        <InputGroup>
          <InputGroupAddon>
            <Search/>
          </InputGroupAddon>

          <InputGroupInput v-model="conversationPicker.searchQuery" type="search" placeholder="Search projects…"/>
        </InputGroup>

        <!-- Add Project -->
        <Button type="button" variant="secondary" size="icon" @click="conversationPicker.selectConversation()">
          <Plus/>
        </Button>
      </div>

      <!-- Project list -->
      <SidebarContent>
        <SidebarMenu v-if="projects.length">
          <SidebarMenuItem v-for="project in projects" :key="project.id">
            <SidebarMenuButton type="button" :is-active="project.id === conversationPicker.selectedProjectId" @click="conversationPicker.selectProject(project.id)">
              <FolderOpen/>
              <span>{{ project.name }}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <!-- No projects -->
        <Empty v-else class="p-4 md:p-4">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderOpen/>
            </EmptyMedia>
            <EmptyTitle>No projects</EmptyTitle>
            <EmptyDescription>Add a project to start a conversation.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </SidebarContent>
    </Sidebar>

    <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2">

      <div v-if="conversationPicker.selectedProject" class="flex items-center gap-2 w-full">

        <!-- Search conversations -->
        <InputGroup>
          <InputGroupAddon>
            <Search/>
          </InputGroupAddon>

          <InputGroupInput v-model="conversationPicker.searchQuery" type="search" placeholder="Search conversations…"/>
        </InputGroup>

        <!-- New Conversation -->
        <Button type="button" variant="secondary" size="icon" @click="conversationPicker.selectConversation()">
          <Plus/>
        </Button>
      </div>

      <div v-if="conversationPicker.selectedProject?.conversations.length" class="min-h-0 flex-1 overflow-y-auto">

        <!-- Conversations -->
        <Button v-for="conversation in conversationPicker.filteredConversations" :key="conversation.id" type="button" variant="ghost" size="default" class="w-full justify-start font-normal"
                @click="conversationPicker.selectConversation(conversation.id)">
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
          <EmptyTitle>No conversations</EmptyTitle>
          <EmptyDescription v-if="conversationPicker.selectedProject">Add a new conversation to get started</EmptyDescription>
          <EmptyDescription v-if="!conversationPicker.selectedProject">Select a project to see its conversations</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  </div>
</template>
