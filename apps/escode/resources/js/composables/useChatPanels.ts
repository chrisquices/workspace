import { reactive, ref, shallowRef } from "vue";
import type { AgentPermission, AgentQuestion, ChatMessageResult, ChatSnapshot, ConversationData, OpenCodeProject } from "../types/opencode";
import type { subscribeChatRealtime } from "./useChatRealtime";
import { createChatUpdates } from "./chatUpdates";

type LoadConversation = (conversationId: string, signal: AbortSignal) => Promise<ChatSnapshot>;

function useChatPanel(id: string, projectId: string | null, load: LoadConversation, order: number, subscribeRealtime: typeof subscribeChatRealtime) {
  const state = reactive({
    projectId,
    conversationId: null as string | null,
    conversation: null as ConversationData | null,
    revision: 0,
    loading: false,
    working: null as boolean | null,
    realtime: false,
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
  let unsubscribe: (() => void) | undefined;
  let streamRevision = 0;
  let refreshAgain = false;
  let retryDelay = 2000;
  let deleted = false;
  const updates = createChatUpdates(state, scheduleRefresh);

  function scheduleRefresh(delay = 250): void {
    if (!active || deleted || timer) return;

    timer = setTimeout(function () {
      timer = undefined;
      void refresh();
    }, delay);
  }

  function cancelRead(): void {
    clearTimeout(timer);
    timer = undefined;
    request?.abort();
    request = undefined;
    refreshAgain = false;
  }

  function subscribe(): void {
    unsubscribe?.();
    unsubscribe = undefined;

    if (!active || !state.conversationId) return;

    unsubscribe = subscribeRealtime(state.conversationId, {
      updates(events) {
        for (const event of events) {
          if (updates.apply(event)) streamRevision++;
          if (event.type === "session.deleted") {
            deleted = true;
            cancelRead();
            state.loading = false;
          }
        }
      },
      recover() {
        streamRevision++;
        updates.reset();
        deleted = false;
        void refresh();
      },
      health(online) {
        state.realtime = online;

        if (!online) scheduleRefresh(retryDelay);
      },
    });
  }

  async function refresh(): Promise<void> {
    const conversationId = state.conversationId;

    if (!active || !conversationId || deleted) return;
    if (request) {
      refreshAgain = true;

      return;
    }

    clearTimeout(timer);
    timer = undefined;
    const controller = new AbortController();
    request = controller;
    const revision = streamRevision;
    state.loading = state.conversation === null;
    let failed = false;

    try {
      const snapshot = await load(conversationId, controller.signal);

      if (request !== controller) return;

      // There is no atomic upstream snapshot cursor. A structural event during

      // hydration invalidates this read; text uses complete-prefix replacement.
      if (revision !== streamRevision) {
        refreshAgain = true;

        return;
      }

      state.conversation = snapshot.conversation;
      state.projectId = snapshot.projectId;
      state.working = snapshot.working ?? null;
      state.error = "";

      if (snapshot.permissions) state.permissions = snapshot.permissions;
      if (snapshot.forms) state.forms = snapshot.forms;

      state.permissionsError = snapshot.permissionsError ?? "";
      updates.rebase();
      updates.prune();

      if (snapshot.conversation.data.turns.some(function (turn) {
        return turn.user?.id === state.pendingMessageId;
      })) state.pendingMessageId = undefined;

      failed = Boolean(snapshot.permissionsError);
    } catch {
      if (request !== controller) return;

      failed = true;
      state.error = "Unable to load this conversation. Retrying automatically.";
    } finally {
      if (request === controller) {
        request = undefined;
        state.loading = false;

        if (refreshAgain) {
          refreshAgain = false;
          scheduleRefresh(250);
        } else if (failed || !state.realtime) {
          scheduleRefresh(retryDelay);
          retryDelay = Math.min(30000, retryDelay * 2);
        } else retryDelay = 2000;
      }
    }
  }

  function select(projectId: string | null, conversationId: string | null = null): void {
    cancelRead();
    updates.reset();
    deleted = false;
    state.working = null;
    state.realtime = false;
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
    subscribe();
    void refresh();
  }

  function messageSent(result: ChatMessageResult, revision: number): void {
    if (disposed || revision !== state.revision) return;
    if (state.conversationId && result.conversationId !== state.conversationId) return;

    const changed = state.conversationId !== result.conversationId;
    state.conversationId = result.conversationId;
    state.working = true;

    if (changed) subscribe();

    state.pendingMessageId = result.messageId;
    void refresh();
  }

  function resume(): void {
    if (disposed || active) return;

    active = true;
    subscribe();
    void refresh();
  }

  function pause(): void {
    active = false;
    unsubscribe?.();
    unsubscribe = undefined;
    updates.reset();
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
  subscribeRealtime: typeof subscribeChatRealtime = function () {
 return function () {}; 
},
) {
  const metadata = reactive({ projects, error: "", loading: false, realtime: false });
  const focusedPanelId = ref("left");
  const left = useChatPanel("left", projects[0]?.id ?? null, load, 0, subscribeRealtime);
  const right = useChatPanel("right", projects[0]?.id ?? null, load, 1, subscribeRealtime);
  const third = useChatPanel("third", projects[0]?.id ?? null, load, 2, subscribeRealtime);
  const panels = shallowRef([left, right, third]);
  let nextPanelOrder = 3;
  let request: AbortController | undefined;
  let refreshAgain = false;
  let disposed = false;
  let metadataTimer: ReturnType<typeof setTimeout> | undefined;
  const unsubscribeMetadata = subscribeRealtime(null, {
    updates(events) {
      if (!events.some(function (event) {
 return event.type === "metadata"; 
}) || metadataTimer) return;

      metadataTimer = setTimeout(function () {
        metadataTimer = undefined;
        void refreshProjects();
      }, 800);
    },
    recover() {
 void refreshProjects(); 
},
    health(online) {
 metadata.realtime = online; 
},
  });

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
    const panel = useChatPanel(`panel-${order}`, metadata.projects[0]?.id ?? null, load, order, subscribeRealtime);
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
    clearTimeout(metadataTimer);
    unsubscribeMetadata();
    request?.abort();

    for (const panel of panels.value) panel.dispose();
  }

  return { left, right, third, panels, metadata, focusedPanelId, focus, add, close, refreshProjects, dispose };
}
