<script setup lang="ts">
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "workspace-packages/ui/resizable";
import Agent from "@/pages/code/partials/Agent.vue";
import type { ConversationTurn } from "@/pages/code/partials/Agent.vue";
import type { OpenCodeProject, PreferredModel } from "@/types/opencode";
import Review from "@/pages/code/partials/Review.vue";

const props = defineProps<{
  projects: OpenCodeProject[];
  preferredModels: PreferredModel[];
  conversation: { data: { turns: ConversationTurn[] } } | null;
  activeProjectId: string | null;
  activeConversationId: string | null;
}>();

</script>

<template>

  <!-- Agent and review panes -->
  <ResizablePanelGroup direction="horizontal" class="gap-1">

    <!-- Agent -->
    <ResizablePanel :default-size="25" :min-size="25" class="min-w-0">
      <Agent
        :projects="props.projects"
        :preferred-models="props.preferredModels"
        :conversation="props.conversation"
        :active-project-id="props.activeProjectId"
        :active-conversation-id="props.activeConversationId" />
    </ResizablePanel>

<!--    &lt;!&ndash; Handle &ndash;&gt;-->
<!--    <ResizableHandle />-->

<!--    &lt;!&ndash; Review &ndash;&gt;-->
<!--    <ResizablePanel :default-size="75" :min-size="25" class="min-w-0">-->
<!--      <Review-->
<!--        :key="props.activeConversationId ?? 'new'"-->
<!--        :conversation-id="props.activeConversationId" />-->
<!--    </ResizablePanel>-->
  </ResizablePanelGroup>
</template>
