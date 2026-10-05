<script setup lang="ts">
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "workspace-packages/ui/resizable";
import Agent from "@/pages/code/partials/Agent.vue";
import type { ConversationTurn } from "@/pages/code/partials/Agent.vue";
import Review from "@/pages/code/partials/Review.vue";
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

  <!-- Agent -->
  <Agent
    :projects="props.projects"
    :preferred-models="props.preferredModels"
    :conversation="props.conversation"
    :active-project-id="props.activeProjectId"
    :active-conversation-id="props.activeConversationId" />
</template>
