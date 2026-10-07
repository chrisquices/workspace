import { HttpCancelledError, HttpResponseError } from "@inertiajs/core";
import { useHttp } from "@inertiajs/vue3";
import { effectScope, ref } from "vue";
import type { ChatMessageResult } from "../types/opencode";

type MessageData = {
  agent: string;
  projectId: string;
  id: string;
  text: string;
  files: File[];
  model: { id: string; providerID: string; variant: string | undefined };
};

export function useChatMessage() {
  const scope = effectScope(true);
  const form = scope.run(function () {
    return useHttp<MessageData, ChatMessageResult>({
      agent: "",
      projectId: "",
      id: "",
      text: "",
      files: [],
      model: { id: "", providerID: "", variant: undefined },
    });
  })!;
  const pendingConversationId = ref<string | null>(null);
  let disposed = false;

  async function submit(url: string): Promise<ChatMessageResult | undefined> {
    if (disposed || form.processing) return;

    try {
      const result = await form.post(url);

      if (disposed || !result) return;

      pendingConversationId.value = null;
      form.id = "";
      form.text = "";
      form.files = [];

      return result;
    } catch (error) {
      if (disposed || error instanceof HttpCancelledError) return;

      if (error instanceof HttpResponseError) {
        try {
          const response = JSON.parse(error.response.data);

          // Keep the newly created chat available for retry when its first send fails.
          if (typeof response.conversationId === "string") {
            pendingConversationId.value = response.conversationId;
          }
        } catch {

          // Non-JSON failures still preserve the draft and attachments.
        }
      }

      form.setError("text", "Unable to send your message. Please try again.");
    }
  }

  function dispose(): void {
    disposed = true;
    form.cancel();
    scope.stop();
  }

  return { form, pendingConversationId, submit, dispose };
}
