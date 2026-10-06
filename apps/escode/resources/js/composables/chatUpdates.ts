import type { AgentQuestion, AgentPermission, ConversationData } from "@/types/opencode";
import type { OpenCodeUpdate } from "./useChatRealtime";

type State = {
  conversation: ConversationData | null;
  permissions: AgentPermission[];
  forms: AgentQuestion[];
  working: boolean | null;
  error: string;
};
type TextPart = { id: string; messageId: string; kind: string; text: string; complete: boolean };

const toolLabels: Record<string, string> = {
  read: "Read file",
  edit: "Edit file",
  write: "Write file",
  apply_patch: "Edit files",
  grep: "Search files",
  glob: "Find files",
  bash: "Run command",
  shell: "Run command",
  webfetch: "Read webpage",
  websearch: "Search the web",
  task: "Run agent task",
};

export function createChatUpdates(state: State, reconcile: (delay?: number) => void) {
  const texts = new Map<string, TextPart>();
  const ordinals = new Map<string, Record<string, number>>();
  const toolInputs = new Map<string, string>();

  function applyText(part: TextPart): void {
    const turn = state.conversation?.data.turns.find(function (turn) {
      return turn.messageIds.includes(part.messageId);
    });

    if (!turn) {
      reconcile(1000);

      return;
    }
    if (turn.status !== "running") return;

    const activity = turn.activity.find(function (activity) {
      return activity.id === part.id;
    });

    if (activity) {
      if (activity.status === "completed" && !part.complete) return;

      // A snapshot can be ahead of the stream; preserve its longer prefix.
      if (part.complete || part.text.startsWith(activity.text)) activity.text = part.text;
      else if (!activity.text.startsWith(part.text)) reconcile(1000);

      activity.status = part.complete ? "completed" : "running";
    } else if (part.text) {
      turn.activity.push({ id: part.id, label: part.kind === "reasoning" ? "Thinking" : "Update", status: part.complete ? "completed" : "running", text: part.text, details: "" });
    }
  }

  function mergeSnapshot(): void {
    const runningTurns = state.conversation?.data.turns.filter(function (turn) {
      return turn.status === "running";
    }) ?? [];
    const messageIds = new Set(runningTurns.flatMap(function (turn) {
      return turn.messageIds;
    }));
    const activityIds = new Set(runningTurns.flatMap(function (turn) {
      return turn.activity.map(function (activity) {
        return activity.id;
      });
    }));

    for (const [key, part] of texts) {
      if (messageIds.has(part.messageId)) applyText(part);
      else texts.delete(key);
    }

    for (const id of ordinals.keys()) if (!messageIds.has(id)) ordinals.delete(id);

    for (const id of toolInputs.keys()) if (!activityIds.has(id)) toolInputs.delete(id);
  }

  function apply(update: OpenCodeUpdate): boolean {
    const data = update.data ?? {};
    const type = update.type;
    const textMatch = /^session\.(text|reasoning)\.(started|delta|ended)$/.exec(type);

    if (textMatch && data.assistantMessageID && data.ordinal !== undefined) {
      const [, kind, phase] = textMatch;
      const key = `${data.assistantMessageID}:${kind}:${data.ordinal}`;
      let part = texts.get(key);
      const messageOrdinals = ordinals.get(data.assistantMessageID);

      // Upstream ordinals span steps; resource indexes start at zero per message.
      if (phase === "started" && messageOrdinals && !part) {
        part = { id: `${data.assistantMessageID}:${kind}:${messageOrdinals[kind]++}`, messageId: data.assistantMessageID, kind, text: "", complete: false };
        texts.set(key, part);
      }
      if (!part) {

        // A mid-step subscription has no safe text offset. Reconcile at boundaries.
        if (phase !== "delta") reconcile(phase === "ended" ? 150 : 1500);

        return phase === "ended";
      }
      if (phase === "delta") part.text += data.delta ?? "";
      if (phase === "ended") {
        part.text = data.text ?? "";
        part.complete = true;
      }

      applyText(part);

      return false;
    }

    if (type.startsWith("session.tool.") && data.id && data.assistantMessageID) {
      const messageId = data.assistantMessageID;
      const turn = state.conversation?.data.turns.find(function (turn) {
        return turn.messageIds.includes(messageId);
      });

      if (!turn || turn.status !== "running") {
        if (!type.endsWith(".delta")) reconcile(700);

        return !type.endsWith(".delta");
      }

      let activity = turn.activity.find(function (activity) {
        return activity.id === data.id;
      });

      if (type === "session.tool.input.started") {
        toolInputs.set(data.id, "");

        if (!activity) {
          activity = { id: data.id, label: toolLabels[data.name ?? ""] ?? data.name ?? "Tool", status: "running", text: "", details: "" };
          turn.activity.push(activity);
        }
      }
      if (!activity) {
        if (!type.endsWith(".delta")) reconcile(700);

        return !type.endsWith(".delta");
      }
      if (activity.status === "completed" || activity.status === "failed") {
        toolInputs.delete(data.id);

        return false;
      }

      switch (type) {
        case "session.tool.input.delta": {
          const input = toolInputs.get(data.id);

          if (input === undefined) break;

          const text = input + (data.delta ?? "");
          toolInputs.set(data.id, text);
          const details = `Input:\n${text}`;

          if (!activity.details.startsWith(details)) activity.details = details;

          break;
        }
        case "session.tool.input.ended":
          toolInputs.delete(data.id);
          activity.details = `Input:\n${data.text ?? ""}`;
          break;
        case "session.tool.called":
          toolInputs.delete(data.id);
          activity.status = "running";
          activity.details = `Input:\n${JSON.stringify(data.input ?? {}, null, 2)}`;
          break;
        case "session.tool.progress":
          activity.details = `${activity.details.split("\n\nMetadata:\n")[0]}\n\nMetadata:\n${JSON.stringify(data.metadata ?? {}, null, 2)}`;
          break;
        case "session.tool.success":
        case "session.tool.failed":
          toolInputs.delete(data.id);
          activity.status = type.endsWith("failed") ? "failed" : "completed";
          activity.text = data.error?.message ?? "";
          activity.details += `\n\nOutput:\n${JSON.stringify(data.content ?? [], null, 2)}`;
          break;
      }

      return !type.endsWith(".delta");
    }

    switch (type) {
      case "permission.asked":
        if (data.id && data.action && data.resources) {
          state.permissions = state.permissions.filter(function (permission) {
            return permission.id !== data.id;
          });
          state.permissions.push({ id: data.id, action: data.action, resources: data.resources, message: data.message ?? null });
        } else reconcile(300);

        return true;
      case "permission.replied":
        state.permissions = state.permissions.filter(function (permission) {
          return permission.id !== (data.requestID ?? data.id);
        });

        return true;
      case "form.created":
        if (data.form) {
          const form = data.form;
          state.forms = state.forms.filter(function (question) {
            return question.id !== form.id;
          });
          state.forms.push(form);
        }

        return true;
      case "form.replied":
      case "form.cancelled":
        state.forms = state.forms.filter(function (form) {
          return form.id !== data.id;
        });

        return true;
      case "session.deleted":
        state.conversation = { data: { turns: [] } };
        state.forms = [];
        state.permissions = [];
        state.working = false;
        state.error = "This conversation was deleted.";

        return true;
      case "session.step.started":
        if (data.assistantMessageID && !ordinals.has(data.assistantMessageID)) {
          ordinals.set(data.assistantMessageID, { text: 0, reasoning: 0 });
        }

        break;
    }

    if (type.startsWith("session.execution.")) {
      state.working = type.endsWith("started");
      const turn = state.conversation?.data.turns.at(-1);

      if (turn && !state.working && turn.status === "running") {
        turn.status = type.endsWith("failed") ? "failed" : type.endsWith("interrupted") ? "stopped" : "completed";
      }
    }

    // Structural boundaries use the existing authoritative turn projection.
    if (type.startsWith("session.") && !type.endsWith(".delta") && type !== "session.step.streamed") {
      reconcile();

      return true;
    }

    return false;
  }

  function reset(): void {
    texts.clear();
    ordinals.clear();
    toolInputs.clear();
  }

  return { apply, mergeSnapshot, reset };
}
