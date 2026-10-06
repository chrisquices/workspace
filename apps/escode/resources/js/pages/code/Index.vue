<script setup lang="ts">
import { http } from "@inertiajs/core";
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Head } from "@inertiajs/vue3";
import { Plus } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "workspace-packages/ui/resizable";
import * as CodeController from "@/actions/App/Http/Controllers/CodeController";
import Agent from "@/pages/code/partials/Agent.vue";
import { subscribeChatRealtime } from "@/composables/useChatRealtime";
import { useChatPanels } from "@/composables/useChatPanels";
import { globalAlert } from "@/services/globalAlert";
import type { ChatSnapshot, OpenCodeAgent, OpenCodeProject, PreferredModel } from "@/types/opencode";

const props = defineProps<{
  projects: OpenCodeProject[];
  preferredModels: PreferredModel[];
  connectionError?: string | null;
}>();

const agents = ref<OpenCodeAgent[]>([]);
const preferredModels = ref(props.preferredModels);
const reconnecting = ref(false);
const panelsReady = ref(false);
const splitterPanels = ref<(InstanceType<typeof ResizablePanel> & { resize(size: number): void })[]>([]);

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
}, subscribeChatRealtime);

chats.metadata.error = props.connectionError ?? "";

watch(chats.panels, async function (panels) {

  // Let the splitter finish registering and removing panels before resetting its layout.
  await nextTick();

  if (panels !== chats.panels.value) return;

  for (const panel of panels) {
    splitterPanels.value.find(function (instance) {
      return instance.id === `agent-panel-${panel.id}`;
    })?.resize(100 / panels.length);
  }
}, { flush: "post" });

async function loadAgents(): Promise<void> {
  try {
    const response = await http.getClient().request({ method: "get", url: CodeController.agents.url(), headers: { Accept: "application/json" } });
    agents.value = (JSON.parse(response.data) as { agents: OpenCodeAgent[] }).agents;
  } catch {

    // Conversations retain their current agent when the choices are unavailable.
  }
}

onMounted(function () {
  const storageKey = "escode:agent-panels:v1";
  let saved: unknown;

  try {
    saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
  } catch {

    // Unavailable storage or malformed data must not prevent opening Code.
  }

  if (Array.isArray(saved) && saved.length >= 1 && saved.length <= 3) {
    while (chats.panels.value.length > saved.length) chats.close(chats.panels.value.at(-1)!.id);

    while (chats.panels.value.length < saved.length) chats.add();

    for (const [index, selection] of saved.entries()) {
      if (!selection || typeof selection !== "object") continue;

      const conversationId = typeof selection.conversationId === "string" && /^ses_[A-Za-z0-9]+$/.test(selection.conversationId) ? selection.conversationId : null;
      const savedProjectId = typeof selection.projectId === "string" ? selection.projectId : null;
      const conversationProject = chats.metadata.projects.find(function (project) {
        return project.conversations.some(function (conversation) {
          return conversation.id === conversationId;
        });
      });
      const project = conversationProject ?? chats.metadata.projects.find(function (project) {
        return project.id === savedProjectId;
      });

      // A failed project read cannot tell us whether a saved conversation was deleted.
      const projectId = project?.id ?? (chats.metadata.error ? savedProjectId : chats.metadata.projects[0]?.id ?? null);
      chats.panels.value[index].select(projectId, conversationProject || chats.metadata.error ? conversationId : null);
    }
  }

  watch(function () {
    return chats.panels.value.map(function (panel) {
      return { projectId: panel.state.projectId, conversationId: panel.state.conversationId };
    });
  }, function (panels) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(panels));
    } catch {

      // Panels remain usable when browser storage is blocked or full.
    }
  }, { immediate: true, flush: "sync" });

  panelsReady.value = true;
  void loadAgents();
  watch(function () {
    return chats.metadata.realtime;
  }, function (online, _previous, onCleanup) {
    if (online !== false) return;

    const dismiss = globalAlert.warning({
      title: "Live updates reconnecting",
      description: "Changes are checked less frequently until the connection returns.",
    });
    onCleanup(dismiss);
  }, { immediate: true });
});

async function reconnect(): Promise<void> {
  if (reconnecting.value) return;

  reconnecting.value = true;

  try {
    const [, response] = await Promise.all([
      chats.refreshProjects(),
      http.getClient().request({ method: "get", url: CodeController.models.url(), headers: { Accept: "application/json" } }),
    ]);
    preferredModels.value = (JSON.parse(response.data) as { preferredModels: PreferredModel[] }).preferredModels;
    await loadAgents();
  } catch {
    chats.metadata.error = "Cannot connect to OpenCode. Check that it is running, then reconnect.";
  } finally {
    reconnecting.value = false;
  }
}

onBeforeUnmount(chats.dispose);
</script>

<template>
  <Head />
  <div class="flex h-full min-h-0 flex-col gap-2">
    <div v-if="chats.metadata.error" class="flex shrink-0 items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-surface p-3 text-sm" role="alert">
      <span>{{ chats.metadata.error }}</span>

      <!-- Reconnect -->
      <Button type="button" variant="outline" size="sm" :disabled="reconnecting" @click="reconnect()">
        {{ reconnecting ? "Connecting…" : "Reconnect" }}
      </Button>
    </div>

    <div v-if="panelsReady" class="flex min-h-0 min-w-0 flex-1 gap-2">

      <!-- Keyed template fragments preserve panel identity when siblings are removed or added. -->

      <!-- eslint-disable strata/require-resizablepanelgroup-structure -->

      <!-- Agent panels -->
      <ResizablePanelGroup direction="horizontal" class="min-h-0 min-w-0 flex-1 gap-2 overflow-visible!">
        <template v-for="(panel, index) in chats.panels.value" :key="panel.id">

          <!-- Handle -->
          <ResizableHandle v-if="index > 0" with-handle />
          <ResizablePanel ref="splitterPanels" :id="`agent-panel-${panel.id}`" :order="panel.order" :default-size="100 / chats.panels.value.length" :min-size="15" class="min-h-0 min-w-0 overflow-visible!">
            <Agent
              :panel="panel"
              :projects="chats.metadata.projects"
              :preferred-models="preferredModels"
              :agents="agents"
              :focused="chats.focusedPanelId.value === panel.id"
              :closable="chats.panels.value.length > 1"
              :metadata-error="chats.metadata.error"
              @focus="chats.focus(panel.id)"
              @close="chats.close(panel.id)"
              @metadata-changed="chats.refreshProjects()" />
          </ResizablePanel>
        </template>
      </ResizablePanelGroup>

      <!-- eslint-enable strata/require-resizablepanelgroup-structure -->

      <!-- Add agent -->
      <Button v-if="chats.panels.value.length < 3" type="button" variant="ghost" size="icon" class="relative h-full w-px shrink-0 rounded-none border-0 bg-border p-0 hover:bg-border active:scale-100 after:absolute after:inset-y-0 after:left-1/2 after:w-3 after:-translate-x-1/2" @click="chats.add()">
        <span class="z-10 flex h-4 w-3 shrink-0 items-center justify-center rounded-xs border bg-border">
          <Plus class="size-2.5" />
        </span>
        <span class="sr-only">Add agent</span>
      </Button>
    </div>
  </div>
</template>
