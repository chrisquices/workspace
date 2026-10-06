import { reactive, ref, shallowRef } from "vue";
import type { AgentPermission, AgentQuestion, ChatMessageResult, ChatSnapshot, ConversationData, OpenCodeProject } from "../types/opencode";

type LoadConversation = (conversationId: string, signal: AbortSignal) => Promise<ChatSnapshot>;

function useChatPanel(id: string, projectId: string | null, load: LoadConversation, order: number) {
  const state = reactive({
    projectId,
    conversationId: null as string | null,
    conversation: null as ConversationData | null,
    revision: 0,
    loading: false,
    error: "",
    permissions: [] as AgentPermission[],
    forms: [] as AgentQuestion[],
    permissionsError: "",
    pendingMessageId: undefined as string | undefined,
  });
  let active = false;
  let disposed = false;
  let request: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function cancelRead(): void {
    clearTimeout(timer);
    request?.abort();
    request = undefined;
  }

  async function refresh(): Promise<void> {
    const conversationId = state.conversationId;

    if (!active || !conversationId) return;

    cancelRead();
    const controller = new AbortController();
    request = controller;
    state.loading = state.conversation === null;

    try {
      const snapshot = await load(conversationId, controller.signal);

      if (request !== controller) return;

      state.conversation = snapshot.conversation;
      state.projectId = snapshot.projectId;
      state.error = "";

      if (snapshot.permissions) state.permissions = snapshot.permissions;
      if (snapshot.forms) state.forms = snapshot.forms;

      state.permissionsError = snapshot.permissionsError ?? "";

      if (snapshot.conversation.data.turns.some(function (turn) {
        return turn.user?.id === state.pendingMessageId;
      })) {
        state.pendingMessageId = undefined;
      }
    } catch {
      if (request !== controller) return;

      state.error = "Unable to load this conversation. Retrying automatically.";
    } finally {
      if (request === controller) {
        request = undefined;
        state.loading = false;
        timer = setTimeout(refresh, 2000);
      }
    }
  }

  function select(projectId: string | null, conversationId: string | null = null): void {
    cancelRead();
    state.revision++;
    state.projectId = projectId;
    state.conversationId = conversationId;
    state.conversation = null;
    state.pendingMessageId = undefined;
    state.permissions = [];
    state.forms = [];
    state.permissionsError = "";
    state.error = "";
    state.loading = Boolean(conversationId);
    void refresh();
  }

  function messageSent(result: ChatMessageResult, revision: number): void {
    if (disposed || revision !== state.revision) return;
    if (state.conversationId && result.conversationId !== state.conversationId) return;

    state.conversationId = result.conversationId;
    state.pendingMessageId = result.messageId;
    void refresh();
  }

  function resume(): void {
    if (disposed || active) return;

    active = true;
    void refresh();
  }

  function pause(): void {
    active = false;
    cancelRead();
    state.loading = false;
  }

  function dispose(): void {
    disposed = true;
    pause();
  }

  return { id, order, state, select, refresh, messageSent, resume, pause, dispose };
}

export type ChatPanel = ReturnType<typeof useChatPanel>;

export function useChatPanels(
  projects: OpenCodeProject[],
  load: LoadConversation,
  loadProjects: (signal: AbortSignal) => Promise<OpenCodeProject[]>,
) {
  const metadata = reactive({ projects, error: "", loading: false });
  const focusedPanelId = ref("left");
  const left = useChatPanel("left", projects[0]?.id ?? null, load, 0);
  const right = useChatPanel("right", projects[0]?.id ?? null, load, 1);
  const third = useChatPanel("third", projects[0]?.id ?? null, load, 2);
  const panels = shallowRef([left, right, third]);
  let nextPanelOrder = 3;
  let request: AbortController | undefined;
  let refreshAgain = false;
  let disposed = false;

  async function refreshProjects(): Promise<void> {
    if (disposed) return;
    if (request) {
      refreshAgain = true;

      return;
    }

    const controller = new AbortController();
    request = controller;
    metadata.loading = true;

    try {
      const projects = await loadProjects(controller.signal);

      // A mutation during this read invalidates its snapshot; fetch again first.
      if (!disposed && !refreshAgain) {
        metadata.projects = projects;
        metadata.error = "";
      }
    } catch {
      if (!disposed) {
        metadata.error = "Unable to refresh conversations.";
      }
    } finally {
      request = undefined;
      metadata.loading = false;

      if (refreshAgain && !disposed) {
        refreshAgain = false;
        void refreshProjects();
      }
    }
  }

  function focus(id: string): void {
    if (panels.value.some(function (panel) {
      return panel.id === id;
    })) focusedPanelId.value = id;
  }

  function add(): void {
    if (disposed || panels.value.length >= 3) return;

    const order = nextPanelOrder++;
    const panel = useChatPanel(`panel-${order}`, metadata.projects[0]?.id ?? null, load, order);
    panels.value = [...panels.value, panel];
    focusedPanelId.value = panel.id;
  }

  function close(id: string): void {
    if (disposed || panels.value.length <= 1) return;

    const index = panels.value.findIndex(function (panel) {
      return panel.id === id;
    });

    if (index === -1) return;

    panels.value[index].dispose();
    panels.value = panels.value.filter(function (panel) {
      return panel.id !== id;
    });

    if (focusedPanelId.value === id) {
      focusedPanelId.value = panels.value[Math.min(index, panels.value.length - 1)].id;
    }
  }

  function dispose(): void {
    disposed = true;
    request?.abort();

    for (const panel of panels.value) panel.dispose();
  }

  return { left, right, third, panels, metadata, focusedPanelId, focus, add, close, refreshProjects, dispose };
}
