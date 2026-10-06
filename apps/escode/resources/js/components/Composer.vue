<script setup lang="ts">
import { usePage } from "@inertiajs/vue3";
import { ArrowUp, File as FileIcon, Paperclip, Plus, Upload, X } from "@lucide/vue";
import { useInertiaPlus } from "workspace-packages/inertia-plus";
import { createDropzone } from "workspace-packages/ui-interactions/dropzone";
import type { DropzoneEngine, DropzoneState } from "workspace-packages/ui-interactions/dropzone";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Grid, GridItem, GridItemAction, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { usePreview } from "workspace-packages/ui/preview";
import type { PreviewFile } from "workspace-packages/ui/preview";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "workspace-packages/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "workspace-packages/ui/select";
import type { AcceptableValue } from "reka-ui";
import { nextTick, onActivated, onDeactivated, onMounted, onUnmounted, ref, shallowRef, watch } from "vue";
import { toast } from "vue-sonner";
import * as CodeController from "@/actions/App/Http/Controllers/CodeController";
import { useChatMessage } from "@/composables/useChatMessage";
import { handleChatTyping } from "@/composables/chatKeyboard";
import type { ChatMessageResult, OpenCodeAgent, PreferredModel } from "@/types/opencode";

const props = withDefaults(
  defineProps<{
    preferredModels: PreferredModel[];
    agents: OpenCodeAgent[];
    mode?: "new" | "reply";
    conversationId?: string | null;
    projectId?: string | null;
    busy?: boolean;
    focused: boolean;
    active?: boolean;
    selectionRevision: number;
    dropTarget?: HTMLElement;
  }>(),
  {
    mode: "new",
    active: true,
  },
);

const emit = defineEmits<{ sent: [result: ChatMessageResult, revision: number]; created: [] }>();
const page = usePage();

// region --- Send Message ---------------------------------------------------------------------------------------------------------------
const messageRequest = useChatMessage();
const sendMessageForm = messageRequest.form;
const sendMessage = useInertiaPlus({
  async handleSubmit(): Promise<void> {
    if (!composer.canSend || !composer.selectedModel) return;
    if (composer.editingMessageId && !props.conversationId) return;

    sendMessageForm.projectId = props.projectId ?? "";
    sendMessageForm.files = attachments.state?.files.map(function (entry) {
      return entry.file;
    }) ?? [];
    sendMessageForm.id ||= `msg_${Array.from(crypto.getRandomValues(new Uint8Array(16)), function (byte) {
      return byte.toString(16).padStart(2, "0");
    }).join("")}`;
    sendMessageForm.model = {
      id: composer.selectedModel.modelId,
      providerID: composer.selectedModel.providerId,
      variant: composer.selectedVariant,
    };
    const conversationId = props.conversationId ?? messageRequest.pendingConversationId.value;
    const url = composer.editingMessageId && conversationId
      ? CodeController.editMessage({
          conversationId: encodeURIComponent(conversationId),
          messageId: encodeURIComponent(composer.editingMessageId),
        }).url
      : conversationId
        ? CodeController.sendMessage["/code/{conversationId}/messages"]({ conversationId: encodeURIComponent(conversationId) }).url
        : CodeController.sendMessage["/code"]().url;

    const revision = props.selectionRevision;
    const result = await messageRequest.submit(url);

    if (!result) {
      if (messageRequest.pendingConversationId.value) emit("created");

      return;
    }

    attachments.engine?.clearFiles();

    if (composer.editingMessageId) composer.cancelEdit();

    emit("sent", result, revision);
  },
});

onUnmounted(messageRequest.dispose);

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
      (sendMessageForm.text.trim() || attachments.state?.count) &&
      this.selectedModel &&
      props.active &&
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

// region --- Attachments -----------------------------------------------------------------------------------------------------------------
const preview = usePreview();
const attachments = useInertiaPlus({
  engine: shallowRef<DropzoneEngine>(),
  state: shallowRef<DropzoneState>(),

  get previewFiles(): PreviewFile[] {
    return (this.state?.files ?? []).map(function (entry) {
      const file = entry.file;

      return {
        uid: `${file.name}:${file.size}:${file.lastModified}:${file.type}`,
        name: file.name,
        src: file,
        type: file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "file",
        thumbnailUrl: entry.thumbnail,
      };
    });
  },

  openPreview(index: number): void {
    const file = this.previewFiles[index];

    if (file) preview.open(() => this.previewFiles, file.uid);
  },
});

watch(
  function () {
    return sendMessageForm.processing || !props.active;
  },
  function (processing) {
    attachments.engine?.setDisabled(processing);
  },
  { flush: "sync" },
);

onMounted(async function () {
  await nextTick();

  if (!props.dropTarget) return;

  const config = page.props.config.composer.code.attachmentsAllowedExtensions;

  attachments.engine = createDropzone(props.dropTarget, {
    accept: config.extensions.map(function (extension) {
      return `.${extension}`;
    }),
    exclude: undefined,
    minSize: undefined,
    maxSize: config.maxSize,
    maxFiles: config.maxFiles,
    maxTotalSize: config.maxTotalSize ?? undefined,
    multiple: config.multiple,
    openOnClick: false,
    disabled: sendMessageForm.processing || !props.active,
    dedupe: true,
    videoPreview: true,
    generateImageThumbnail: true,
    generateVideoThumbnail: true,
    generateAudioThumbnail: true,
    onChange(state) {
      attachments.state = state;
    },
    onError(error) {
      toast.error(error.message);
    },
  });
  attachments.state = attachments.engine.getState();
});

onUnmounted(function () {
  attachments.engine?.destroy();
  attachments.engine = undefined;
});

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
  if (!props.active || props.mode !== "reply" || event.key !== "Enter" || event.shiftKey || event.isComposing) {
    return;
  }

  event.preventDefault();
  sendMessage.handleSubmit();
}

function onBackgroundKeydown(event: KeyboardEvent): void {
  const input = composerInput.value?.$el as HTMLTextAreaElement | undefined;
  handleChatTyping(event, props.focused && props.active, input);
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
  <div  class="relative z-10 bg-input noise-texture solid-surface rounded-2xl">
    <Teleport v-if="dropTarget" :to="dropTarget">
      <Transition
        enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0">
        <div
          v-if="attachments.state?.draggingOver"
          data-slot="dropzone-overlay"
          class="pointer-events-none absolute inset-3 z-modal flex items-center justify-center rounded-2xl border border-dashed border-accent/40 bg-overlay p-6 backdrop-blur-xs"
          role="status">

          <!-- Drop files to attach -->
          <Empty class="max-w-md">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Upload />
              </EmptyMedia>
              <EmptyTitle>Drop files to attach</EmptyTitle>
              <EmptyDescription>Release anywhere to add files to your message.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      </Transition>
    </Teleport>

    <!-- Message composer -->
    <InputGroup class="rounded-2xl">
      <InputGroupAddon v-if="attachments.state?.count" align="block-start" class="min-w-0 px-3 pt-3">

        <!-- Attachments -->
        <Grid gap="sm" class="flex w-full overflow-x-auto pb-1">
          <GridItem v-for="(file, index) in attachments.state.files" :key="`${file.file.name}:${file.file.size}:${file.file.lastModified}`" as="div" class="w-24 shrink-0">

            <!-- Attachment Preview -->
            <GridItemContent aspect="square" class="flex items-center justify-center">

              <!-- Preview Attachment -->
              <Button type="button" variant="ghost" size="icon" class="size-full rounded-none p-0 hover:bg-transparent focus-visible:ring-inset" @click="attachments.openPreview(index)">
                <video v-if="file.videoPreview" :src="file.videoPreview" :poster="file.thumbnail ?? undefined" class="size-full object-cover" autoplay muted loop playsinline />
                <img v-else-if="file.thumbnail" :src="file.thumbnail" :alt="file.file.name" class="size-full object-cover" />
                <FileIcon v-else class="size-6 text-foreground-muted" />
                <span class="sr-only">Preview {{ file.file.name }}</span>
              </Button>
            </GridItemContent>

            <!-- Attachment Name -->
            <GridItemLabel :name="file.file.name"/>

            <!-- Attachment Actions -->
            <GridItemAction>

              <!-- Remove Attachment -->
              <Button type="button" variant="secondary" size="icon-2xs" class="rounded-full" :disabled="attachments.state.disabled" @click.stop="attachments.engine?.removeFile(file.file)">
                <X />
              </Button>
            </GridItemAction>
          </GridItem>
        </Grid>
      </InputGroupAddon>

      <InputGroupTextarea ref="composerInput" v-model="sendMessageForm.text" :disabled="sendMessageForm.processing" placeholder="Type here..." class="text-sm max-h-64 min-h-18 p-5 rounded-2xl" @keydown="onKeydown" />

      <InputGroupAddon
        align="block-end"
        :class="[
            'justify-between px-3 pb-3',
            mode !== 'reply' && 'flex-wrap gap-2',
        ]">
        <div :class="[
            'flex items-center',
            mode === 'reply' ? 'min-w-0 flex-wrap gap-1' : 'flex-wrap gap-2',
        ]">

          <!-- Attach files -->
          <Button type="button" variant="ghost" :size="mode === 'reply' ? 'icon-sm' : 'icon'" :disabled="!attachments.engine || attachments.state?.disabled" @click="attachments.engine?.openFilePicker()">
            <Paperclip v-if="mode === 'reply'" />
            <Plus v-else />
          </Button>

          <div class="contents">

            <!-- Select agent -->
          <Select :open="active ? undefined : false" v-if="agents.length" v-model="sendMessageForm.agent" :disabled="sendMessageForm.processing">
            <SelectTrigger size="sm" class="min-w-0 max-w-28 border-transparent bg-transparent font-normal shadow-none">
              <SelectValue placeholder="Agent" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem v-for="option in agents" :key="option.id" :value="option.id">
                <span>{{ option.name }}</span>
              </SelectItem>
            </SelectContent>
          </Select>

          <!-- Select model -->
            <Select
              :open="active ? undefined : false"
              :model-value="composer.selectedModel?.id ?? ''"
              :disabled="!composer.availableModels.length"
              @update:model-value="composer.selectModel($event)">
              <SelectTrigger
                size="sm"
                class="min-w-0 max-w-40 border-transparent bg-transparent font-normal shadow-none">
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
              :open="active ? undefined : false"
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
          <Button variant="primary" type="button" :size="composer.editingMessageId ? 'sm' : 'icon-sm'" class="rounded-full" :disabled="!composer.canSend" @click="sendMessage.handleSubmit">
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
