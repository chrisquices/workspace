<script setup lang="ts">
import { http } from "@inertiajs/core";
import { onBeforeUnmount } from "vue";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "workspace-packages/ui/resizable";
import * as CodeController from "@/actions/App/Http/Controllers/CodeController";
import Agent from "@/pages/code/partials/Agent.vue";
import { useChatPanels } from "@/composables/useChatPanels";
import type { ChatSnapshot, OpenCodeProject, PreferredModel } from "@/types/opencode";

const props = defineProps<{
  projects: OpenCodeProject[];
  preferredModels: PreferredModel[];
}>();

const chats = useChatPanels(props.projects, async function (conversationId, signal) {
  const response = await http.getClient().request({
    method: "get",
    url: CodeController.conversation.url(encodeURIComponent(conversationId)),
    headers: { Accept: "application/json" },
    signal,
  });

  return JSON.parse(response.data) as ChatSnapshot;
}, async function (signal) {
  const response = await http.getClient().request({
    method: "get",
    url: CodeController.projects.url(),
    headers: { Accept: "application/json" },
    signal,
  });

  return (JSON.parse(response.data) as { projects: OpenCodeProject[] }).projects;
});

onBeforeUnmount(chats.dispose);
</script>

<template>

  <!-- Agent panels -->
  <ResizablePanelGroup direction="horizontal" class="min-h-0 min-w-0 gap-2 overflow-visible!">

    <!-- First agent -->
    <ResizablePanel :default-size="50" class="min-h-0 min-w-0 overflow-visible!">
      <Agent
        :panel="chats.left"
        :projects="chats.metadata.projects"
        :preferred-models="props.preferredModels"
        :focused="chats.focusedPanelId.value === 'left'"
        :metadata-error="chats.metadata.error"
        @focus="chats.focus('left')"
        @metadata-changed="chats.refreshProjects()" />
    </ResizablePanel>

    <!-- Handle -->
    <ResizableHandle with-handle />
    <ResizablePanel :default-size="50" class="min-h-0 min-w-0 overflow-visible!">
      <Agent
        :panel="chats.right"
        :projects="chats.metadata.projects"
        :preferred-models="props.preferredModels"
        :focused="chats.focusedPanelId.value === 'right'"
        :metadata-error="chats.metadata.error"
        @focus="chats.focus('right')"
        @metadata-changed="chats.refreshProjects()" />
    </ResizablePanel>

    <!-- Handle -->
    <ResizableHandle with-handle />
    <ResizablePanel :default-size="50" class="min-h-0 min-w-0 overflow-visible!">
      <Agent
        :panel="chats.right"
        :projects="chats.metadata.projects"
        :preferred-models="props.preferredModels"
        :focused="chats.focusedPanelId.value === 'right'"
        :metadata-error="chats.metadata.error"
        @focus="chats.focus('right')"
        @metadata-changed="chats.refreshProjects()" />
    </ResizablePanel>
  </ResizablePanelGroup>
</template>
