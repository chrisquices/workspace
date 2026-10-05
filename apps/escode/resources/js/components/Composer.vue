<script setup lang="ts">
import { ArrowUp, Image, Paperclip, Plus } from "@lucide/vue";
import { useInertiaPlus, useInertiaPlusForm } from "workspace-packages/inertia-plus";
import { Button } from "workspace-packages/ui/button";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "workspace-packages/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "workspace-packages/ui/select";
import type { AcceptableValue } from "reka-ui";
import { nextTick, onActivated, onDeactivated, onMounted, onUnmounted, ref, watch } from "vue";
import * as CodeController from "@/actions/App/Http/Controllers/CodeController";
import type { PreferredModel } from "@/types/opencode";

const props = withDefaults(
  defineProps<{
    preferredModels: PreferredModel[];
    mode?: "new" | "reply";
    conversationId?: string | null;
    projectId?: string | null;
    busy?: boolean;
  }>(),
  {
    mode: "new",
  },
);

const emit = defineEmits<{ sent: [id: string] }>();

// region --- Send Message ---------------------------------------------------------------------------------------------------------------
const sendMessageForm = useInertiaPlusForm(
  { openable: false, minimumLoading: false },
  {
    projectId: "",
    id: "",
    text: "",
    model: {
      id: "",
      providerID: "",
      variant: undefined as string | undefined,
    },

    handleSubmit(): void {
      if (this.processing) return;

      if (!composer.canSend || !composer.selectedModel) return;
      if (composer.editingMessageId && !props.conversationId) return;

      this.projectId = props.projectId ?? "";
      this.id ||= `msg_${Array.from(crypto.getRandomValues(new Uint8Array(16)), function (byte) {
        return byte.toString(16).padStart(2, "0");
      }).join("")}`;
      this.model = {
        id: composer.selectedModel.modelId,
        providerID: composer.selectedModel.providerId,
        variant: composer.selectedVariant,
      };
      const url =
        composer.editingMessageId && props.conversationId
          ? CodeController.editMessage({
              conversationId: encodeURIComponent(props.conversationId),
              messageId: encodeURIComponent(composer.editingMessageId),
            }).url
          : props.conversationId
            ? CodeController.sendMessage["/code/{conversationId}/messages"]({
                conversationId: encodeURIComponent(props.conversationId),
              }).url
            : CodeController.sendMessage["/code"]().url;

      this.submit({ url, id: this.id });
    },

    submit(request: { url: string; id: string }): void {
      this.post(request.url, {
        showProgress: false,
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => {
          emit("sent", request.id);

          if (composer.editingMessageId) composer.cancelEdit();
          else this.reset("id", "text");
        },
      });
    },
  }
);

// endregion

// region --- Composer --------------------------------------------------------------------------------------------------------------------
const composerInput = ref<InstanceType<typeof InputGroupTextarea>>();
const composer = useInertiaPlus({
  selectedModel: undefined as PreferredModel | undefined,
  selectedVariant: undefined as string | undefined,
  editingMessageId: undefined as string | undefined,
  previousDraft: { id: "", text: "" },

  get availableModels(): PreferredModel[] {
    return props.preferredModels.filter(function (preferredModel) {
      return preferredModel.metadata?.enabled === true;
    });
  },

  get canSend(): boolean {
    return Boolean(
      (props.conversationId || props.projectId) &&
      sendMessageForm.text.trim() &&
      this.selectedModel &&
      !props.busy &&
      !sendMessageForm.processing,
    );
  },

  selectModel(value: AcceptableValue): void {
    this.selectedModel = this.availableModels.find(function (preferredModel) {
      return preferredModel.id === value;
    });
  },

  selectVariant(value: AcceptableValue): void {
    this.selectedVariant = typeof value === "string" ? value : undefined;
  },

  async editMessage(message: { id: string; text: string }): Promise<void> {
    if (sendMessageForm.processing || props.busy) return;
    if (!this.editingMessageId) {
      this.previousDraft = { id: sendMessageForm.id, text: sendMessageForm.text };
    }

    this.editingMessageId = message.id;
    sendMessageForm.id = "";
    sendMessageForm.text = message.text;
    sendMessageForm.clearErrors();

    await nextTick();

    const input = composerInput.value?.$el as HTMLTextAreaElement | undefined;
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(input.value.length, input.value.length);
  },

  cancelEdit(): void {
    this.editingMessageId = undefined;
    sendMessageForm.id = this.previousDraft.id;
    sendMessageForm.text = this.previousDraft.text;
    sendMessageForm.clearErrors();
  },
});

watch(
  function () {
    return composer.availableModels;
  },
  function (models) {
    composer.selectedModel = models.find(function (preferredModel) {
      return preferredModel.id === composer.selectedModel?.id;
    }) ?? models[0];
  },
  { immediate: true },
);

watch(
  [
    function () {
      return composer.selectedModel?.id;
    },
    function () {
      return composer.selectedModel?.metadata?.variants;
    },
  ],
  function ([modelId, variants], [previousModelId]) {
    if (modelId !== previousModelId || !variants?.includes(composer.selectedVariant ?? "")) {
      composer.selectedVariant = variants?.[0];
    }
  },
  { immediate: true },
);

// endregion

defineExpose({
  editMessage: composer.editMessage.bind(composer),

  get processing(): boolean {
    return sendMessageForm.processing;
  },

  get editing(): boolean {
    return Boolean(composer.editingMessageId);
  },
});

// region --- Keyboard --------------------------------------------------------------------------------------------------------------------
function onKeydown(event: KeyboardEvent): void {
  if (props.mode !== "reply" || event.key !== "Enter" || event.shiftKey || event.isComposing) {
    return;
  }

  event.preventDefault();
  sendMessageForm.handleSubmit();
}

function onBackgroundKeydown(event: KeyboardEvent): void {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.key.length !== 1
  ) {
    return;
  }

  const target = event.target;

  if (!(target instanceof HTMLElement) || target.isContentEditable) return;
  if (
    target.closest(
      'input, textarea, select, button, a, summary, [role="dialog"], [role="menu"], [role="listbox"], [role="combobox"], [role="textbox"]',
    )
  ) {
    return;
  }

  const input = composerInput.value?.$el as HTMLTextAreaElement | undefined;

  if (!input || input.disabled) return;

  event.preventDefault();
  input.focus({ preventScroll: true });
  input.setRangeText(event.key, input.value.length, input.value.length, "end");
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

onMounted(function () {
  return document.addEventListener("keydown", onBackgroundKeydown);
});
onActivated(function () {
  return document.addEventListener("keydown", onBackgroundKeydown);
});
onDeactivated(function () {
  return document.removeEventListener("keydown", onBackgroundKeydown);
});
onUnmounted(function () {
  return document.removeEventListener("keydown", onBackgroundKeydown);
});

// endregion
</script>

<template>
  <div :class="[
      'relative z-10 bg-surface noise-texture surface-opaque',
      mode === 'reply' ? 'rounded-xl' : 'mb-4 rounded-2xl',
  ]">

    <!-- Message composer -->
    <InputGroup :class="[
        mode === 'reply' ? 'rounded-xl' : 'rounded-2xl',
    ]">
      <InputGroupAddon align="block-start" class="min-w-0 px-3 pt-3">

        <!-- Attachment previews -->
        <Grid gap="sm" class="flex w-full overflow-x-auto pb-1">

          <!-- Preview tile -->
          <GridItem v-for="index in 6" :key="index" class="w-24 shrink-0">
            <GridItemContent aspect="square" class="flex items-center justify-center">
              <Image class="size-6 text-foreground-muted" />
            </GridItemContent>

            <!-- Attachment name -->
            <GridItemLabel :name="`Attachment ${index}`" variant="below" class="px-2 py-2" />
          </GridItem>
        </Grid>
      </InputGroupAddon>

      <InputGroupTextarea ref="composerInput" v-model="sendMessageForm.text" :disabled="sendMessageForm.processing" placeholder="Type here..." class="text-smm max-h-64 min-h-18 p-5" @keydown="onKeydown" />

      <InputGroupAddon
        align="block-end"
        :class="[
            'justify-between px-3 pb-3',
            mode !== 'reply' && 'flex-wrap gap-2',
        ]">
        <div :class="[
            'flex items-center',
            mode === 'reply' ? 'gap-1' : 'flex-wrap gap-2',
        ]">

          <!-- Attach files -->
          <Button type="button" variant="ghost" :size="mode === 'reply' ? 'icon-sm' : 'icon'" :disabled="mode !== 'reply'">
            <Paperclip v-if="mode === 'reply'" />
            <Plus v-else />
          </Button>

          <div class="flex min-w-0 flex-wrap items-center gap-1">

            <!-- Select model -->
            <Select
              :model-value="composer.selectedModel?.id ?? ''"
              :disabled="!composer.availableModels.length"
              @update:model-value="composer.selectModel($event)">
              <SelectTrigger
                size="sm"
                class="max-w-64 border-transparent bg-transparent font-normal shadow-none">
                <SelectValue :placeholder="preferredModels.length ? 'No models available' : 'No preferred models'" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem
                  v-for="preferredModel in preferredModels"
                  :key="preferredModel.id"
                  :value="preferredModel.id"
                  :disabled="preferredModel.metadata?.enabled !== true">
                  <span>{{ preferredModel.name }}</span>
                </SelectItem>
              </SelectContent>
            </Select>

            <!-- Select variant -->
            <Select
              v-if="composer.selectedModel?.metadata?.variants?.length"
              :model-value="composer.selectedVariant ?? ''"
              @update:model-value="composer.selectVariant($event)">
              <SelectTrigger
                size="sm"
                class="border-transparent bg-transparent font-normal text-foreground-muted shadow-none">
                <SelectValue placeholder="Auto" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem
                  v-for="(variant, index) in composer.selectedModel?.metadata?.variants"
                  :key="variant"
                  :value="variant">
                  {{ composer.selectedModel?.metadata?.variantsFormatted?.[index] ?? variant }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <!-- Send message -->
        <div class="flex items-center gap-1">

          <!-- Cancel -->
          <Button v-if="composer.editingMessageId" type="button" variant="ghost" size="sm" :disabled="sendMessageForm.processing" @click="composer.cancelEdit()">
            Cancel
          </Button>

          <!-- Send message -->
          <Button variant="primary" type="button" :size="composer.editingMessageId ? 'sm' : 'icon-sm'" class="rounded-full" :disabled="!composer.canSend" @click="sendMessageForm.handleSubmit">
            <span v-if="composer.editingMessageId">Save &amp; send</span>
            <ArrowUp v-else />
          </Button>
        </div>
      </InputGroupAddon>
    </InputGroup>
  </div>
  <p v-if="sendMessageForm.hasErrors" class="mt-2 text-xs text-destructive">
    {{ Object.values(sendMessageForm.errors)[0] }}
  </p>
</template>
