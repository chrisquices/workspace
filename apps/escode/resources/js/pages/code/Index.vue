<script setup lang="ts">
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "workspace-packages/ui/resizable";
import Agent from "@/pages/code/partials/Agent.vue";
import type { ConversationTurn } from "@/pages/code/partials/Agent.vue";
import type { OpenCodeProject, PreferredModel } from "@/types/opencode";

const props = defineProps<{
  projects: OpenCodeProject[];
  preferredModels: PreferredModel[];
  conversation: { data: { turns: ConversationTurn[] } } | null;
  activeProjectId: string | null;
  activeConversationId: string | null;
}>();
</script>

<template>

  <!-- Agent panels -->
  <ResizablePanelGroup direction="horizontal" class="min-h-0 min-w-0 gap-2 overflow-visible!">

    <!-- First agent -->
    <ResizablePanel :default-size="50" class="min-h-0 min-w-0 overflow-visible!">
      <Agent
        :projects="props.projects"
        :preferred-models="props.preferredModels"
        :conversation="props.conversation"
        :active-project-id="props.activeProjectId"
        :active-conversation-id="props.activeConversationId" />
    </ResizablePanel>

    <!-- Handle -->
    <ResizableHandle with-handle />
    <ResizablePanel :default-size="50" class="min-h-0 min-w-0 overflow-visible!">
      <Agent
        :projects="props.projects"
        :preferred-models="props.preferredModels"
        :conversation="props.conversation"
        :active-project-id="props.activeProjectId"
        :active-conversation-id="props.activeConversationId" />
    </ResizablePanel>
  </ResizablePanelGroup>
</template>
