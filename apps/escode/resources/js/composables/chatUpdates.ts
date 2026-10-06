import type { AgentPermission, AgentQuestion, ConversationData } from "@/types/opencode";
import type { OpenCodeUpdate } from "./useChatRealtime";

type State = {
  conversation: ConversationData | null;
  permissions: AgentPermission[];
  forms: AgentQuestion[];
  working: boolean | null;
  error: string;
};
type TextPart = { messageId: string; kind: string; text: string; complete: boolean };

export function createChatUpdates(state: State, reconcile: (delay?: number) => void) {
  const texts = new Map<string, TextPart>();
  const partIds = new Map<string, string>();
  const ordinals = new Map<string, Record<string, number>>();
  const tools = new Map<string, { input: string | Record<string, unknown>; name: string }>();
  const removedPermissions = new Set<string>();
  const removedForms = new Set<string>();

  function applyText(id: string, part: TextPart): void {
    const turn = state.conversation?.data.turns.find(function (turn) {
 return turn.messageIds?.includes(part.messageId); 
});

    if (!turn) {
      reconcile(1000);

      return;
    }
    if (turn.status !== "running") return;

    const activity = turn.activity.find(function (activity) {
 return activity.id === id; 
});

    if (activity) {

      // Both values start at the beginning of the part. A fetched snapshot can

      // be ahead of delivery; keep that longer prefix until the stream catches up.
      if (part.complete || part.text.startsWith(activity.text)) activity.text = part.text;
      else if (!activity.text.startsWith(part.text)) reconcile(1000);

      activity.status = part.complete ? "completed" : "running";
    } else if (part.text) {
      turn.activity.push({ id, label: part.kind === "reasoning" ? "Thinking" : "Update", status: part.complete ? "completed" : "running", text: part.text, details: "" });
    }
  }

  function rebase(): void {
    state.permissions = state.permissions.filter(function (permission) {
 return !removedPermissions.has(permission.id); 
});
    state.forms = state.forms.filter(function (form) {
 return !removedForms.has(form.id); 
});

    for (const [id, part] of texts) applyText(id, part);
  }

  function apply(update: OpenCodeUpdate): boolean {
    const data = update.data ?? {};
    const type = update.type;
    const textMatch = /^session\.(text|reasoning)\.(started|delta|ended)$/.exec(type);

    if (textMatch && data.assistantMessageID && data.ordinal !== undefined) {
      const [, kind, phase] = textMatch;
      const streamId = `${data.assistantMessageID}:${kind}:${data.ordinal}`;
      const messageOrdinals = ordinals.get(data.assistantMessageID);

      if (phase === "started" && messageOrdinals && !partIds.has(streamId)) {
        partIds.set(streamId, `${data.assistantMessageID}:${kind}:${messageOrdinals[kind]++}`);
      }

      const id = partIds.get(streamId);

      if (!id) {
        if (phase !== "delta") reconcile(phase === "ended" ? 150 : 1500);

        return phase === "ended";
      }

      if (phase === "started") texts.set(id, { messageId: data.assistantMessageID, kind, text: "", complete: false });
      if (phase === "ended") texts.set(id, { messageId: data.assistantMessageID, kind, text: data.text ?? "", complete: true });

      const part = texts.get(id);

      if (phase === "delta") {
        if (!part) {

          // Joined mid-part: wait for its authoritative end or next step.

          return false;
        }

        part.text += data.delta ?? "";
      }
      if (part) applyText(id, part);

      return false;
    }

    if (type.startsWith("session.tool.") && data.id && data.assistantMessageID) {
      const turn = state.conversation?.data.turns.find(function (turn) {
 return turn.messageIds?.includes(data.assistantMessageID!); 
});

      if (!turn || turn.status !== "running") {
        reconcile(700);

        return !type.endsWith(".delta");
      }

      const labels: Record<string, string> = { read: "Read file", edit: "Edit file", write: "Write file", apply_patch: "Edit files", grep: "Search files", glob: "Find files", bash: "Run command", shell: "Run command", webfetch: "Read webpage", websearch: "Search the web", task: "Run agent task" };
      let activity = turn.activity.find(function (activity) {
 return activity.id === data.id; 
});

      if (type === "session.tool.input.started") {
        tools.set(data.id, { input: "", name: data.name ?? "Tool" });

        if (!activity) {
          activity = { id: data.id, label: labels[data.name ?? ""] ?? data.name ?? "Tool", status: "running", text: "", details: "" };
          turn.activity.push(activity);
        }
      }
      if (!activity) {
        reconcile(700);

        return true;
      }

      if (activity.status === "completed" || activity.status === "failed") return false;

      const tool = tools.get(data.id);

      if (type.endsWith("input.delta")) {
        if (tool && typeof tool.input === "string") {
          tool.input += data.delta ?? "";
          const details = `Input:\n${tool.input}`;

          if (details.startsWith(activity.details) || !activity.details.startsWith(details)) activity.details = details;
        }
      } else if (type.endsWith("input.ended")) {
        if (tool) tool.input = data.text ?? "";

        activity.details = `Input:\n${data.text ?? ""}`;
      } else if (type === "session.tool.called") {
        if (tool) tool.input = data.input ?? {};

        activity.status = "running";
        activity.details = `Input:\n${JSON.stringify(data.input ?? {}, null, 2)}`;
      } else if (type === "session.tool.progress") {
        activity.details = `${activity.details.split("\n\nMetadata:\n")[0]}\n\nMetadata:\n${JSON.stringify(data.metadata ?? {}, null, 2)}`;
      } else if (type === "session.tool.success" || type === "session.tool.failed") {
        activity.status = type.endsWith("failed") ? "failed" : "completed";
        activity.text = data.error?.message ?? "";
        activity.details += `\n\nOutput:\n${JSON.stringify(data.content ?? [], null, 2)}`;
        tools.delete(data.id);
      }

      return !type.endsWith(".delta");
    }

    if (type === "permission.asked") {
      const permission: AgentPermission | undefined = data.id && data.action && data.resources ? { id: data.id, action: data.action, resources: data.resources, message: data.message ?? null } : undefined;

      if (permission && !removedPermissions.has(permission.id)) {
        state.permissions = [...state.permissions.filter(function (value) {
 return value.id !== permission.id; 
}), permission];
      } else reconcile(300);

      return true;
    }
    if (type === "permission.replied") {
      const id = data.requestID ?? data.id;

      if (id) {
        removedPermissions.add(id);
        state.permissions = state.permissions.filter(function (value) {
 return value.id !== id; 
});
      }

      return true;
    }
    if (type === "form.created" && data.form) {
      const form = data.form;

      if (!removedForms.has(form.id)) {
state.forms = [...state.forms.filter(function (value) {
 return value.id !== form.id; 
}), form];
}

      return true;
    }
    if (type === "form.replied" || type === "form.cancelled") {
      if (data.id) {
        removedForms.add(data.id);
        state.forms = state.forms.filter(function (value) {
 return value.id !== data.id; 
});
      }

      return true;
    }
    if (type === "session.deleted") {
      state.conversation = { data: { turns: [] } };
      state.forms = [];
      state.permissions = [];
      state.working = false;
      state.error = "This conversation was deleted.";

      return true;
    }
    if (type.startsWith("session.execution.")) {
      state.working = type.endsWith("started");
      const turn = state.conversation?.data.turns.at(-1);

      if (turn && !state.working && turn.status === "running") {
        turn.status = type.endsWith("failed") ? "failed" : type.endsWith("interrupted") ? "stopped" : "completed";
      }

      reconcile(150);

      return true;
    }

    if (type === "session.step.started" && data.assistantMessageID && !ordinals.has(data.assistantMessageID)) {
      ordinals.set(data.assistantMessageID, { text: 0, reasoning: 0 });
    }

    // Structural boundaries (new user/assistant message, completion, revert,

    // compaction, retry, model/agent change) use the authoritative turn projection.
    if (type.startsWith("session.") && !type.endsWith(".delta") && type !== "session.step.streamed") {
      reconcile(250);

      return true;
    }

    return false;
  }

  function reset(): void {
    texts.clear();
    partIds.clear();
    ordinals.clear();
    tools.clear();
    removedForms.clear();
    removedPermissions.clear();
  }

  function prune(): void {
    const activeIds = new Set(state.conversation?.data.turns.filter(function (turn) {
 return turn.status === "running"; 
}).flatMap(function (turn) {
 return turn.messageIds ?? []; 
}));

    for (const [id, part] of texts) if (!activeIds.has(part.messageId)) texts.delete(id);

    for (const id of ordinals.keys()) if (!activeIds.has(id)) ordinals.delete(id);

    for (const [id, partId] of partIds) if (!texts.has(partId)) partIds.delete(id);

    if (texts.size > 512) {
      texts.clear();
      partIds.clear();
      ordinals.clear();
    }
    if (removedForms.size > 1000) removedForms.clear();
    if (removedPermissions.size > 1000) removedPermissions.clear();
  }

  return { apply, rebase, reset, prune };
}
