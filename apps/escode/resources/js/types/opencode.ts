export type OpenCodeConversation = {
  id: string;
  isPinned: boolean;
  title?: string;
  updatedAt?: number | null;
  outcome?: string | null;
};

export type OpenCodeFileDiff = {
  path: string;
  status: "added" | "deleted" | "modified";
  additions: number;
  deletions: number;
  before: string | null;
  after: string | null;
  notice: string | null;
};

export type OpenCodeMessageContent =
  | {
      type: "text" | "reasoning";
      id?: string;
      text: string;
      time?: { created: number; completed?: number };
    }
  | {
      type: "tool";
      id: string;
      name: string;
      time?: { created: number; ran?: number; completed?: number };
      state: {
        status: "pending" | "streaming" | "running" | "completed" | "error";
        input?: string | Record<string, unknown>;
        content?: (
          | { type: "text"; text: string }
          | { type: "file"; uri: string; mime: string; name?: string }
        )[];
        error?: { type: string; message: string };
      };
    };

export type OpenCodeConversationMessage = {
  id: string;
  type: string;
  time: { created: number; completed?: number };
  text?: string;
  content?: OpenCodeMessageContent[];
  files?: {
    data: string;
    name?: string;
    mime: string;
    source: { type: "inline" } | { type: "uri"; uri: string };
  }[];
  agent?: string;
  model?: { id: string; providerID: string; variant?: string };
  name?: string;
  skill?: string;
  description?: string;
  status?: string;
  outcome?: string | null;
  finish?: string | null;
  retry?: {
    attempt: number;
    at: number;
    error: { type: string; message: string };
  };
  command?: string;
  output?: string | { output: string };
  summary?: string;
  error?: { type: string; message: string };
};

export type OpenCodeConversationPage = {
  data: OpenCodeConversationMessage[];
  cursor?: {
    previous?: string | null;
    next?: string | null;
  } | null;
};

export type OpenCodeProject = {
  id: string;
  canonical: string;
  name: string;
  conversations: OpenCodeConversation[];
};

export type PreferredModel = {
  id: number;
  providerId: string;
  modelId: string;
  name: string;
  metadata?: {
    cost?: {
      tier?: {
        type: "context";
        size: number;
        sizeFormatted: string;
      };
      input: number;
      inputFormatted: string;
      output: number;
      outputFormatted: string;
      cache?: {
        read: number;
        readFormatted: string;
        write: number;
        writeFormatted: string;
      };
    }[];
    limit?: {
      context: number;
      contextFormatted: string;
      input?: number;
      inputFormatted?: string;
      output: number;
      outputFormatted: string;
    } | null;
    capabilities?: {
      tools: boolean;
      input: string[];
      inputFormatted: string[];
      output: string[];
      outputFormatted: string[];
    } | null;
    variants?: string[];
    variantsFormatted?: string[];
    status?: "alpha" | "beta" | "deprecated" | "active" | null;
    statusFormatted?: string | null;
    enabled?: boolean | null;
  };
};

export interface ConversationMessage {
  id: string;
  text: string;
  files: NonNullable<OpenCodeConversationMessage["files"]>;
}

export interface ConversationActivity {
  id: string;
  label: string;
  status: "pending" | "running" | "completed" | "stopped" | "failed";
  text: string;
  details: string;
}

export interface ConversationTurn {
  id: string;
  messageIds?: string[];
  status: "running" | "completed" | "stopped" | "failed";
  startedAt: number;
  startedAtFormatted: string;
  endedAt: number | null;
  endedAtFormatted: string | null;
  user: ConversationMessage | null;
  activity: ConversationActivity[];
  result: ConversationMessage | null;
}

export type ConversationData = { data: { turns: ConversationTurn[] } };

export type AgentPermission = {
  id: string;
  action: string;
  resources: string[];
  message: string | null;
};

export type ChatSnapshot = {
  working?: boolean;
  permissions?: AgentPermission[];
  forms?: AgentQuestion[];
  permissionsError?: string;
  conversation: ConversationData;
  projectId: string;
  conversationId: string;
};

export type ChatMessageResult = { conversationId: string; messageId: string };

export type OpenCodeAgent = { id: string; name: string; description: string };

export type AgentFormValue = string | number | boolean | string[];
export type AgentFormField = {
  key: string;
  type: "string" | "number" | "integer" | "boolean" | "multiselect" | "external";
  title?: string;
  description?: string;
  required?: boolean;
  hidden?: boolean;
  default?: AgentFormValue;
  when?: { key: string; op: "eq" | "neq"; value: AgentFormValue }[];
  options?: { value: string; label: string; description?: string }[];
  custom?: boolean;
  placeholder?: string;
  format?: "email" | "uri" | "date" | "date-time";
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  url?: string;
};
export type AgentQuestion = { id: string; title: string; fields: AgentFormField[] };
