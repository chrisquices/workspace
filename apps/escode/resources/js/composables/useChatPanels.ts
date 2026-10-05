import { reactive, ref } from "vue";
import type { ChatMessageResult, ChatSnapshot, ConversationData, OpenCodeProject } from "../types/opencode";

type LoadConversation = (conversationId: string, signal: AbortSignal) => Promise<ChatSnapshot>;

function useChatPanel(id: string, projectId: string | null, load: LoadConversation) {
  const state = reactive({
    projectId,
    conversationId: null as string | null,
    conversation: null as ConversationData | null,
    revision: 0,
    loading: false,
    error: "",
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

  return { id, state, select, refresh, messageSent, resume, pause, dispose };
}

export type ChatPanel = ReturnType<typeof useChatPanel>;

export function useChatPanels(
  projects: OpenCodeProject[],
  load: LoadConversation,
  loadProjects: (signal: AbortSignal) => Promise<OpenCodeProject[]>,
) {
  const metadata = reactive({ projects, error: "" });
  const focusedPanelId = ref("left");
  const left = useChatPanel("left", projects[0]?.id ?? null, load);
  const right = useChatPanel("right", projects[0]?.id ?? null, load);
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

      if (refreshAgain && !disposed) {
        refreshAgain = false;
        void refreshProjects();
      }
    }
  }

  function focus(id: string): void {
    focusedPanelId.value = id;
  }

  function dispose(): void {
    disposed = true;
    request?.abort();
    left.dispose();
    right.dispose();
  }

  return { left, right, metadata, focusedPanelId, focus, refreshProjects, dispose };
}
