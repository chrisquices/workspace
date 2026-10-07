
<script setup lang="ts">
import { HttpCancelledError } from "@inertiajs/core";
import { useHttp, usePage } from "@inertiajs/vue3";
import { ArrowUp, Paperclip, Upload, Check, ChevronRight, Copy, File as FileIcon, FolderOpen, Ellipsis, MessageSquare, Pencil, RotateCcw, Plus, Search, ChevronDown, Square, X } from "@lucide/vue";
import { onClickOutside, useClipboard, useElementSize } from "@vueuse/core";
import { useInertiaPlus } from "workspace-packages/inertia-plus";
import { createDropzone } from "workspace-packages/ui-interactions/dropzone";
import type { DropzoneEngine, DropzoneState } from "workspace-packages/ui-interactions/dropzone";
import { Composer, ComposerGrid, ComposerGridItem, ComposerGridItemContent, ComposerGridItemAction, ComposerGridItemLabel, ComposerText, ComposerToolbar } from "workspace-packages/ui/composer";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "workspace-packages/ui/select";
import type { AcceptableValue } from "reka-ui";
import { toast } from "vue-sonner";
import { Bubble, BubbleContent } from "workspace-packages/ui/bubble";
import { Button } from "workspace-packages/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { usePreview } from "workspace-packages/ui/preview";
import type { PreviewFile } from "workspace-packages/ui/preview";
import { InputGroup, InputGroupAddon, InputGroupInput } from "workspace-packages/ui/input-group";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Message, MessageContent, MessageGroup } from "workspace-packages/ui/message";
import { Separator } from "workspace-packages/ui/separator";
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "workspace-packages/ui/sidebar";
import { Spinner } from "workspace-packages/ui/spinner";
import { computed, effectScope, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, onUnmounted, ref, shallowRef, watch } from "vue";
import * as CodeController from "@/actions/App/Http/Controllers/CodeController";
import type { ChatPanel } from "@/composables/useChatPanels";
import AgentQuestionDock from "@/components/AgentQuestionDock.vue";
import ComposerGridItemActionClose from "@/components/ComposerGridItemActionClose.vue";
import { useChatMessage } from "@/composables/useChatMessage";
import { handleChatTyping } from "@/composables/chatKeyboard";
import type { ChatMessageResult, ConversationMessage, OpenCodeAgent, OpenCodeConversation, OpenCodeProject, PreferredModel } from "@/types/opencode";

const props = defineProps<{
  projects: OpenCodeProject[];
  preferredModels: PreferredModel[];
  agents: OpenCodeAgent[];
  panel: ChatPanel;
  focused: boolean;
  closable: boolean;
  metadataError: string;
}>();
const emit = defineEmits<{ focus: []; close: []; metadataChanged: [] }>();

// region --- Agent ------------------------------------------------------------------------------------------------------------------------
const actionError = ref("");
const permissionRequest = useInertiaPlus({
  response: useHttp({ decision: "once" }),

  async respond(permissionRequestId: string, decision: "once" | "reject"): Promise<void> {
    const conversationId = props.panel.state.conversationId;
    const conversationRevision = props.panel.state.revision;

    if (!conversationId || this.response.processing) return;

    actionError.value = "";
    this.response.decision = decision;

    try {
      await this.response.post(CodeController.replyPermission.url({ conversationId, permissionId: permissionRequestId }));

      if (conversationRevision === props.panel.state.revision) await props.panel.refresh();
    } catch (error) {
      if (error instanceof HttpCancelledError || conversationRevision !== props.panel.state.revision) return;

      actionError.value = "Unable to answer this approval. Refresh and try again.";
    }
  },
});

const agent = useInertiaPlus({
  active: false,
  contentReady: false,
  stopForm: useHttp({}),
  now: Date.now(),
  expandedTurns: {} as Record<string, boolean>,
  turns: computed(function () {
    return (props.panel.state.conversation?.data.turns ?? []).map(function (turn) {
      const running = turn.status === "running";
      const stopped = turn.status === "stopped" || turn.status === "failed";

      return {
        ...turn,
        running,
        stopped,
        showActivity: Boolean(turn.user || turn.result || running || stopped),
      };
    });
  }),

  async stop(): Promise<void> {
    const conversationId = props.panel.state.conversationId;
    const conversationRevision = props.panel.state.revision;

    if (!conversationId || this.stopForm.processing) return;

    actionError.value = "";

    try {
      await this.stopForm.post(CodeController.interruptConversation.url(conversationId));

      if (conversationRevision === props.panel.state.revision) await props.panel.refresh();
    } catch (error) {
      if (error instanceof HttpCancelledError || conversationRevision !== props.panel.state.revision) return;

      actionError.value = "Unable to stop the agent. Please try again.";
    }
  },

  get latestTurnId(): string | undefined {
    return this.turns.at(-1)?.id;
  },

  get hasRunningTurn(): boolean {
    return this.turns.some(function (turn) {
      return turn.running;
    });
  },

  get isWorking(): boolean {
    return Boolean(props.panel.state.conversationId) && (Boolean(props.panel.state.pendingMessageId) || (props.panel.state.working ?? this.hasRunningTurn));
  },

  get isBusy(): boolean {
    return this.isWorking || props.panel.state.permissions.length > 0 || props.panel.state.forms.length > 0 || message.retryForm.processing || props.panel.state.loading || Boolean(props.panel.state.error);
  },

  get messageActionsDisabled(): boolean {
    return this.isBusy || Boolean(sendMessageForm.value.processing || composer.editingMessageId);
  },

  messageSent(result: ChatMessageResult, revision: number): void {
    emit("metadataChanged");

    props.panel.messageSent(result, revision);
  },

  formatElapsedTime(startedAt: number, endedAt: number | null): string {
    const total = Math.max(0, Math.floor(((endedAt ?? startedAt) - startedAt) / 1000));
    const seconds = total % 60;
    const minutes = Math.floor(total / 60) % 60;
    const hours = Math.floor(total / 3600);

    if (hours) return `${hours}h ${minutes}m ${seconds}s`;
    if (minutes) return `${minutes}m ${seconds}s`;

    return `${seconds}s`;
  },

  reset(): void {
    this.expandedTurns = {};
    message.copiedMessageId = undefined;
    scroll.stop();
    scroll.buffer = 0;
    message.retryForm.resetAndClearErrors();
  },

  async activate(): Promise<void> {
    if (this.active) return;

    this.active = true;
    props.panel.resume();
    await nextTick();
    const content = scrollContainer.value;

    if (!this.active || !content) return;

    const top = this.contentReady ? scroll.lastTop : content.scrollHeight - content.clientHeight;
    content.scrollTo({ top, behavior: "instant" });
    scroll.lastTop = content.scrollTop;
    this.contentReady = true;
  },

  deactivate(): void {
    this.active = false;
    props.panel.pause();
    scroll.stop();
  },
});

watch(
  function () {
    return agent.turns;
  },
  function (current, previous = []) {
    const previousRunning = new Map(
      previous.map(function (turn) {
        return [turn.id, turn.running];
      }),
    );

    // Preserve manual expansion until a turn starts or stops running.
    agent.expandedTurns = Object.fromEntries(
      current.map(function (turn) {
        const unchanged = previousRunning.get(turn.id) === turn.running;
        const expanded = unchanged ? (agent.expandedTurns[turn.id] ?? turn.running) : turn.running;

        return [turn.id, expanded];
      }),
    );
  },
  { immediate: true },
);

watch(
  function () {
    return agent.active && agent.isWorking;
  },
  function (working, _, onCleanup) {
    if (!working) return;

    agent.now = Date.now();
    const clock = setInterval(function () {
      return (agent.now = Date.now());
    }, 1000);
    onCleanup(function () {
      clearInterval(clock);
    });
  },
  { flush: "sync" },
);

onMounted(function () {
  return agent.activate();
});
onActivated(function () {
  return agent.activate();
});
onDeactivated(function () {
  return agent.deactivate();
});
onBeforeUnmount(function () {
  agent.deactivate();
  message.retryForm.cancel();
  agent.stopForm.cancel();
  permissionRequest.response.cancel();
});

watch(
  function () {
    return agent.isWorking;
  },
  function (working, wasWorking) {
    if (wasWorking && !working) emit("metadataChanged");
  },
);

// endregion

// region --- Scrolling --------------------------------------------------------------------------------------------------------------------
const scrollContainer = ref<HTMLElement>();
const scroll = useInertiaPlus({
  buffer: 0,
  frame: 0,
  lastTop: 0,

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  },

  onScroll(event: Event): void {
    if (!agent.active) return;

    const content = event.currentTarget as HTMLElement;
    const top = Math.max(0, content.scrollTop);

    if (!this.frame && top < this.lastTop) {
      this.buffer = Math.max(0, this.buffer - (this.lastTop - top));
    }

    this.lastTop = top;
  },

  animate(content: HTMLElement, target: number): void {
    const from = content.scrollTop;
    const distance = target - from;
    const startedAt = performance.now();
    const animate = (time: number): void => {
      const progress = Math.min((time - startedAt) / 200, 1);
      content.scrollTop = from + distance * (1 - (1 - progress) ** 3);
      this.lastTop = content.scrollTop;
      this.frame = progress < 1 ? requestAnimationFrame(animate) : 0;
    };
    this.frame = requestAnimationFrame(animate);
  },

  async toMessage(messageId: string): Promise<void> {
    const conversationId = props.panel.state.conversationId;
    await nextTick();
    const content = scrollContainer.value;

    if (!content || !agent.active || conversationId !== props.panel.state.conversationId) {
      return;
    }

    this.stop();
    const message = content.querySelector<HTMLElement>(
      `[data-user-message-id="${CSS.escape(messageId)}"]`,
    );

    if (!message) return;

    const target = Math.max(
      0,
      message.getBoundingClientRect().top -
        content.getBoundingClientRect().top +
        content.scrollTop -
        16,
    );
    const historyHeight = content.querySelector<HTMLElement>("[data-conversation-history]")?.getBoundingClientRect().height ?? 0;

    // Leave enough space below the latest message to align it near the top.
    this.buffer = Math.max(0, target + content.clientHeight - historyHeight - 32);
    await nextTick();

    if (
      !agent.active ||
      content !== scrollContainer.value ||
      conversationId !== props.panel.state.conversationId
    ) {
      return;
    }

    this.animate(content, target);
  },
});

watch(
  function () {
    return props.panel.state.pendingMessageId;
  },
  function (pendingId, previousId) {
    const messageId = pendingId ?? previousId;

    if (messageId && agent.turns.some(function (turn) {
      return turn.user?.id === messageId;
    })) {
      void scroll.toMessage(messageId);
    }
  },
);

// endregion

// region --- Messages -------------------------------------------------------------------------------------------------------------------

// Dispose form watchers with each selection, as the former keyed composer did.
let messageScope = effectScope(true);
const messageRequest = shallowRef(messageScope.run(useChatMessage)!);
const sendMessageForm = computed(function () {
  return messageRequest.value.form;
});


onUnmounted(function () {
  messageRequest.value.dispose();
  messageScope.stop();
});


const message = useInertiaPlus({
  clipboard: useClipboard({ legacy: true }),
  copiedMessageId: undefined as string | undefined,
  retryForm: useHttp<{ id: string }, ChatMessageResult>({ id: "" }),

  createId(): string {
    return `msg_${Array.from(crypto.getRandomValues(new Uint8Array(16)), function (byte) {
      return byte.toString(16).padStart(2, "0");
    }).join("")}`;
  },

  async handleSubmit(): Promise<void> {
    if (!composer.canSend || !composer.selectedModel) return;

    const request = messageRequest.value;

    if (composer.editingMessageId && !activeConversationId.value) return;

    sendMessageForm.value.projectId = navigation.currentProject?.id ?? "";
    sendMessageForm.value.files = dropzone.state?.files.map(function (entry) {
      return entry.file;
    }) ?? [];
    sendMessageForm.value.id ||= this.createId();
    sendMessageForm.value.model = {
      id: composer.selectedModel.modelId,
      providerID: composer.selectedModel.providerId,
      variant: composer.selectedVariant,
    };
    const conversationId = activeConversationId.value ?? request.pendingConversationId.value;
    const url = composer.editingMessageId && conversationId
      ? CodeController.editMessage({
          conversationId: encodeURIComponent(conversationId),
          messageId: encodeURIComponent(composer.editingMessageId),
        }).url
      : conversationId
        ? CodeController.sendMessage["/code/{conversationId}/messages"]({ conversationId: encodeURIComponent(conversationId) }).url
        : CodeController.sendMessage["/code"]().url;

    const revision = props.panel.state.revision;
    const result = await request.submit(url);

    if (request !== messageRequest.value || revision !== props.panel.state.revision) return;

    if (!result) {
      if (request.pendingConversationId.value) emit("metadataChanged");

      return;
    }

    dropzone.engine?.clearFiles();

    if (composer.editingMessageId) composer.cancelEdit();

    agent.messageSent(result, revision);
  },

  async retry(message: ConversationMessage): Promise<void> {
    const conversationId = props.panel.state.conversationId;
    const revision = props.panel.state.revision;

    if (!conversationId || agent.messageActionsDisabled) return;

    this.retryForm.id = this.createId();

    try {
      const result = await this.retryForm.post(CodeController.retryMessage({
        conversationId: encodeURIComponent(conversationId),
        messageId: encodeURIComponent(message.id),
      }).url);

      if (result) agent.messageSent(result, revision);
    } catch {
      if (revision === props.panel.state.revision) {
        this.retryForm.setError("id", "Unable to retry your message. Please try again.");
      }
    }
  },

  async copy(source: ConversationMessage): Promise<void> {
    await this.clipboard.copy(source.text);
    this.copiedMessageId = source.id;
  },
});

// endregion

// region --- Composer --------------------------------------------------------------------------------------------------------------------
const composerContainer = ref<HTMLElement>();
const { height: composerHeight } = useElementSize(composerContainer);
const questionDock = ref<InstanceType<typeof AgentQuestionDock>>();
const composerInput = ref<InstanceType<typeof ComposerText>>();
const composer = useInertiaPlus({
  selectedModel: undefined as PreferredModel | undefined,
  selectedVariant: undefined as string | undefined,
  editingMessageId: undefined as string | undefined,
  previousDraft: { id: "", text: "" },

  get active(): boolean {
    return questionDock.value?.active ?? false;
  },

  get availableModels(): PreferredModel[] {
    return props.preferredModels.filter(function (preferredModel) {
      return preferredModel.metadata?.enabled === true;
    });
  },

  get canSend(): boolean {
    return Boolean(
      (activeConversationId.value || navigation.currentProject?.id) &&
      (sendMessageForm.value.text.trim() || dropzone.state?.count) &&
      this.selectedModel &&
      composer.active &&
      !agent.isBusy &&
      !sendMessageForm.value.processing,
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
    if (sendMessageForm.value.processing || agent.isBusy) return;
    if (!this.editingMessageId) {
      this.previousDraft = { id: sendMessageForm.value.id, text: sendMessageForm.value.text };
    }

    this.editingMessageId = message.id;
    sendMessageForm.value.id = "";
    sendMessageForm.value.text = message.text;
    sendMessageForm.value.clearErrors();

    const revision = props.panel.state.revision;
    await nextTick();

    if (revision !== props.panel.state.revision) return;

    const input = composerInput.value?.$el as HTMLTextAreaElement | undefined;
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(input.value.length, input.value.length);
  },

  cancelEdit(): void {
    this.editingMessageId = undefined;
    sendMessageForm.value.id = this.previousDraft.id;
    sendMessageForm.value.text = this.previousDraft.text;
    sendMessageForm.value.clearErrors();
  },

  submitOnEnter(event: KeyboardEvent): void {
    if (!this.active || event.key !== "Enter" || event.shiftKey || event.isComposing) {
      return;
    }

    event.preventDefault();
    message.handleSubmit();
  },

  handleBackgroundKeydown(event: KeyboardEvent): void {
    const input = composerInput.value?.$el as HTMLTextAreaElement | undefined;
    handleChatTyping(event, props.focused && !navigation.open && composer.active, input);
  },

  reset(): void {
    messageRequest.value.dispose();
    messageScope.stop();
    messageScope = effectScope(true);
    messageRequest.value = messageScope.run(useChatMessage)!;
    this.editingMessageId = undefined;
    this.previousDraft = { id: "", text: "" };
    this.selectedModel = this.availableModels[0];
    this.selectedVariant = this.selectedModel?.metadata?.variants?.[0];
    dropzone.engine?.destroy();
    dropzone.engine = undefined;
    dropzone.state = undefined;
    dropzone.initialize();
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

onMounted(function () {
  return document.addEventListener("keydown", composer.handleBackgroundKeydown);
});
onActivated(function () {
  return document.addEventListener("keydown", composer.handleBackgroundKeydown);
});
onDeactivated(function () {
  return document.removeEventListener("keydown", composer.handleBackgroundKeydown);
});
onUnmounted(function () {
  return document.removeEventListener("keydown", composer.handleBackgroundKeydown);
});

// endregion

// region --- Conversation Updates ---------------------------------------------------------------------------------------------------------
watch(
  function () {
    return props.panel.state.revision;
  },
  function () {
    message.retryForm.cancel();
    agent.stopForm.cancel();
    permissionRequest.response.cancel();
    actionError.value = "";
    agent.reset();
    composer.reset();
  },
);

// endregion

// region --- Project/Conversation Picker -------------------------------------------------------------------------------------------------------------------
const activeConversationId = computed(function () {
  return props.panel.state.conversationId;
});
const navigationContent = ref<HTMLElement>();
const navigationTrigger = ref<InstanceType<typeof Button>>();
const navigation = useInertiaPlus({
  open: false,
  selectedProjectId: null as string | null,
  search: "",

  get currentProject(): OpenCodeProject | undefined {
    const project = props.projects.find(function (project) {
      return project.id === props.panel.state.projectId;
    });

    return props.panel.state.conversationId ? project : project ?? props.projects[0];
  },

  get selectedProject(): OpenCodeProject | undefined {
    return props.projects.find(function (project) {
      return project.id === navigation.selectedProjectId;
    });
  },

  get conversations(): OpenCodeConversation[] {
    const query = this.search.trim().toLocaleLowerCase();

    return (this.selectedProject?.conversations ?? []).filter(function (conversation) {
      return (conversation.title || "Untitled conversation").toLocaleLowerCase().includes(query);
    });
  },

  toggle(): void {
    this.open = !this.open;

    if (this.open) {
      this.selectedProjectId = this.currentProject?.id ?? null;
      this.search = "";
      emit("metadataChanged");
    }
  },

  selectProject(projectId: string): void {
    this.selectedProjectId = projectId;
    this.search = "";
  },

  selectConversation(conversationId: string | null = null): void {
    if (!this.selectedProject) return;

    if (conversationId === null || conversationId !== props.panel.state.conversationId) {
      props.panel.select(this.selectedProject.id, conversationId);
    }

    this.open = false;
  },
});

onClickOutside(navigationContent, function () {
  navigation.open = false;
}, {
  ignore: [navigationTrigger],
});

// endregion



// region --- Attachments -----------------------------------------------------------------------------------------------------------------
const agentContainer = ref<HTMLElement>();
const page = usePage();
const dropzone = useInertiaPlus({
  engine: shallowRef<DropzoneEngine>(),
  state: shallowRef<DropzoneState>(),

  initialize() {
      if (!agentContainer.value) return;

      const config = page.props.config.composer.code.attachmentsAllowedExtensions;

      dropzone.engine = createDropzone(agentContainer.value, {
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
        disabled: sendMessageForm.value.processing || !composer.active,
        dedupe: true,
        videoPreview: true,
        generateImageThumbnail: true,
        generateVideoThumbnail: true,
        generateAudioThumbnail: true,
        onChange(state) {
          dropzone.state = state;
        },
        onError(error) {
          toast.error(error.message);
        },
      });
      dropzone.state = dropzone.engine.getState();
  }
});

watch(
  function () {
    return sendMessageForm.value.processing || !composer.active;
  },
  function (processing) {
    dropzone.engine?.setDisabled(processing);
  },
  { flush: "sync" },
);

onMounted(async function () {
  await nextTick();
  dropzone.initialize();
});

onUnmounted(function () {
  dropzone.engine?.destroy();
  dropzone.engine = undefined;
});

// endregion

// region --- Preview -------------------------------------------------------------------------------------------------------------------
const attachments = useInertiaPlus({
  preview: usePreview(),

  get previewFiles(): PreviewFile[] {
    return (dropzone.state?.files ?? []).map(function (entry) {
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

    if (file) this.preview.open(() => this.previewFiles, file.uid);
  },

  openMessagePreview(message: ConversationMessage, index: number): void {
    const files: PreviewFile[] = message.files.map(function (file, fileIndex) {
      return {
        uid: `${message.id}:${fileIndex}`,
        name: file.name ?? "Attachment",
        src: `data:${file.mime};base64,${file.data}`,
        type: file.mime.startsWith("image/") ? "image" : file.mime.startsWith("video/") ? "video" : file.mime.startsWith("audio/") ? "audio" : "file",
      };
    });
    const file = files[index];

    if (file) this.preview.open(files, file.uid);
  },
});

// endregion

// region --- Agent -------------------------------------------------------------------------------------------------------------------
// endregion

// region --- Formatting -------------------------------------------------------------------------------------------------------------------
// endregion

// region --- Formatting -------------------------------------------------------------------------------------------------------------------
// endregion

</script>

<template>

  <!-- Agent workspace -->
  <div ref="agentContainer" class="relative flex h-full min-h-0 min-w-0 overflow-hidden bg-surface border border-border rounded-2xl shadow-popover!" @pointerdown.capture="emit('focus')" @focusin="emit('focus')" @keydown.esc="navigation.open = false">

    <!-- Project and conversation -->
    <Card class="relative h-full min-w-0 flex-1 overflow-hidden pt-0 bg-transparent noise-texture-none border-0">
      <CardHeader class="group/agent-header relative flex h-header-height w-full min-h-0 shrink-0 flex-col gap-0 p-0 text-center text-foreground-muted">
        <CardAction :class="[
            'absolute inset-x-0 top-0 z-20 flex w-full min-h-0 flex-col gap-0 overflow-hidden transition-[height] duration-200 ease-in-out',
            navigation.open ? 'h-96' : 'h-header-height',
        ]">

          <div class="relative flex h-header-height w-full shrink-0 items-center justify-center ">

            <!-- Choose project and conversation -->
            <Button ref="navigationTrigger" type="button" variant="ghost" size="default" class="w-56 min-w-0 text-foreground-muted font-normal gap-4" @click="navigation.toggle()">
              <span class="truncate">{{ (navigation.open ? navigation.selectedProject : navigation.currentProject)?.name ?? "Select Project" }}</span>
            </Button>

            <!-- Close Agent -->
            <Button v-if="closable" type="button" variant="ghost" size="icon-sm" class="absolute right-2 top-1/2 -translate-y-1/2 shrink-0 text-foreground-muted opacity-0 group-hover/agent-header:opacity-100 group-focus-within/agent-header:opacity-100" @click.stop="emit('close')">
              <X />
              <span class="sr-only">Close Agent</span>
            </Button>
          </div>

          <div ref="navigationContent" :inert="!navigation.open" class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 overflow-hidden border rounded-2xl border-border bg-popover noise-texture solid-surface text-left">

            <!-- Projects -->
            <Sidebar size="sm" collapsible="none" class="min-w-0 shrink-0 border-r border-sidebar-border bg-transparent">

              <!-- Search conversations -->
              <div class="px-2 pt-2 flex items-center gap-2">
                <InputGroup>
                  <InputGroupAddon>
                    <Search />
                  </InputGroupAddon>

                  <InputGroupInput v-model="navigation.search" type="search" placeholder="Search projects…" />
                </InputGroup>

                <!-- Add Project -->
                <Button type="button" variant="secondary" size="icon"@click="navigation.selectConversation()">
                  <Plus />
                </Button>
              </div>

              <!-- Project list -->
              <SidebarContent>
                <SidebarMenu v-if="projects.length">
                  <SidebarMenuItem v-for="project in projects" :key="project.id">
                    <SidebarMenuButton type="button" :is-active="project.id === navigation.selectedProjectId" @click="navigation.selectProject(project.id)">
                      <FolderOpen />
                      <span>{{ project.name }}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>

                <!-- No projects -->
                <Empty v-else class="p-4 md:p-4">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <FolderOpen />
                    </EmptyMedia>
                    <EmptyTitle>No projects</EmptyTitle>
                    <EmptyDescription>Add a project to start a conversation.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </SidebarContent>
            </Sidebar>

            <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2">

            <div v-if="navigation.selectedProject" class="flex items-center gap-2 w-full">

              <!-- Search conversations -->
              <InputGroup>
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>

                <InputGroupInput v-model="navigation.search" type="search" placeholder="Search conversations…" />
              </InputGroup>

              <!-- New Conversation -->
              <Button type="button" variant="secondary" size="icon" @click="navigation.selectConversation()">
                <Plus />
              </Button>
            </div>

              <div v-if="navigation.selectedProject?.conversations.length" class="min-h-0 flex-1 overflow-y-auto">

                <!-- Conversations -->
                <Button v-for="conversation in navigation.conversations" :key="conversation.id" type="button" variant="ghost" size="default" class="w-full justify-start font-normal" @click="navigation.selectConversation(conversation.id)">
                  <MessageSquare />
                  <span class="truncate">{{ conversation.title || "Untitled conversation" }}</span>
                </Button>
              </div>

            <!-- No conversations -->
            <Empty v-else class="p-4 md:p-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageSquare />
                </EmptyMedia>
                <EmptyTitle>No conversations</EmptyTitle>
                <EmptyDescription v-if="navigation.selectedProject">Add a new conversation to get started</EmptyDescription>
                <EmptyDescription v-if="!navigation.selectedProject">Select a project to see its conversations</EmptyDescription>
              </EmptyHeader>
            </Empty>
            </div>
          </div>
        </CardAction>
      </CardHeader>

      <!-- Conversation -->
      <CardContent class="contents">
        <section
          ref="scrollContainer"
          data-slot="agent-content"
          :class="[
            'relative min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto [overflow-anchor:none]',
            { invisible: !agent.contentReady },
          ]"
          @scroll="scroll.onScroll($event)"
          @wheel.passive="scroll.stop()"
          @touchstart.passive="scroll.stop()"
          @pointerdown="scroll.stop()"
          @keydown="scroll.stop()">

          <!-- Initial Panel Loading State -->
          <Transition leave-active-class="transition-opacity duration-200 ease-in" leave-from-class="opacity-100" leave-to-class="opacity-0">
            <div v-if="panel.state.loading" class="pointer-events-none absolute inset-0 flex items-center justify-center">

              <!-- Initial conversation loading -->
              <Spinner class="size-5 text-foreground-muted" />
            </div>
          </Transition>

          <!-- What should we work on? -->
          <Empty v-if="!activeConversationId" class="h-full">
            <EmptyHeader>
              <EmptyTitle>What should we work on?</EmptyTitle>
              <EmptyDescription>Describe a task or ask a question in the composer below.</EmptyDescription>
            </EmptyHeader>
          </Empty>

          <Transition enter-active-class="transition-opacity duration-200 ease-out" enter-from-class="opacity-0" enter-to-class="opacity-100" leave-active-class="hidden">
            <div
              v-if="activeConversationId && panel.state.conversation"
              data-conversation-history
              class="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-2 px-6 py-8">

              <!-- Conversation Turns -->
              <MessageGroup v-for="turn in agent.turns" :key="turn.id" class="contents">

                <!-- User Message -->
                <Message v-if="turn.user" :data-user-message-id="turn.user.id" align="end">
                  <MessageContent class="items-end">

                    <!-- Message -->
                    <Bubble variant="secondary">
                      <BubbleContent>

                        <!-- Attachments -->
                        <Grid v-if="turn.user.files.length" gap="sm" class="py-2 flex max-w-full flex-wrap">
                          <GridItem v-for="(file, index) in turn.user.files" :key="index" interactive class="w-24 shrink-0" @click="attachments.openMessagePreview(turn.user, index)">

                            <!-- Attachment Preview -->
                            <GridItemContent aspect="square" class="flex items-center justify-center">
                              <img
                                v-if="file.data && file.mime.startsWith('image/')"
                                :src="`data:${file.mime};base64,${file.data}`"
                                :alt="file.name ?? 'Attachment'"
                                class="size-full object-cover"
                                loading="lazy" />
                              <video
                                v-else-if="file.data && file.mime.startsWith('video/')"
                                :src="`data:${file.mime};base64,${file.data}`"
                                class="size-full object-cover"
                                autoplay muted loop playsinline />
                              <FileIcon v-else class="size-6 text-foreground-muted" />
                            </GridItemContent>

                            <!-- Attachment Name -->
                            <GridItemLabel :name="file.name ?? 'Attachment'" />
                          </GridItem>
                        </Grid>

                        <!-- Text -->
                        <p v-if="turn.user.text">{{ turn.user.text }}</p>

                      </BubbleContent>
                    </Bubble>

                    <!-- Timestamp & Actions -->
                    <Bubble variant="link" class="contents">
                      <BubbleContent as-child class="w-auto max-w-full overflow-visible rounded-none border-0 bg-transparent p-0 text-[length:inherit]! leading-[inherit]! text-foreground-subtle!">
                        <div
                          :class="[
                            'flex items-center text-foreground-subtle transition-opacity',
                            { 'opacity-0 group-hover/message:opacity-100': turn.id !== agent.latestTurnId },
                          ]">

                          <!-- Started At -->
                          <time class="pr-2 text-xs tracking-widest">
                            {{ turn.startedAtFormatted }}
                          </time>

                          <!-- Copy Message -->
                          <Button v-if="turn.user.text" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" @click="message.copy(turn.user)">
                            <Check
                              v-if="message.clipboard.copied && message.copiedMessageId === turn.user.id" />
                            <Copy
                              v-if="!message.clipboard.copied || message.copiedMessageId !== turn.user.id" />
                          </Button>

                          <!-- Edit Message -->
                          <Button v-if="turn.id === agent.latestTurnId" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" :disabled="agent.messageActionsDisabled" @click="composer.editMessage(turn.user)">
                            <Pencil />
                          </Button>
                        </div>
                      </BubbleContent>
                    </Bubble>
                  </MessageContent>
                </Message>

                <!-- Agent Response -->
                <Message v-if="turn.showActivity || turn.result">
                  <MessageContent>

                    <!-- Turn Activity -->
                    <Bubble v-if="turn.showActivity" variant="link" class="contents">
                      <BubbleContent class="w-full max-w-none overflow-visible rounded-none border-0 bg-transparent p-0 text-[length:inherit]! leading-[inherit]! text-inherit!">

                        <!-- Turn activity details -->
                        <Collapsible v-model:open="agent.expandedTurns[turn.id]" class="group/work">

                          <CollapsibleTrigger class="flex min-w-0 cursor-pointer items-center gap-1 py-1 text-xs text-foreground-subtle">

                            <!-- Working indicator -->
                            <Spinner v-if="turn.running" class="size-3" />
                            <span v-if="turn.running">Working for {{ agent.formatElapsedTime(turn.startedAt, agent.now) }}</span>
                            <span v-if="turn.stopped">Stopped after {{ agent.formatElapsedTime(turn.startedAt, turn.endedAt) }}</span>
                            <span v-if="!turn.running && !turn.stopped">Worked for {{ agent.formatElapsedTime(turn.startedAt, turn.endedAt) }}</span>
                          </CollapsibleTrigger>

                          <!-- Activity Log -->
                          <CollapsibleContent>
                            <div class="mt-2 mb-4 space-y-2 text-sm">
                              <p v-if="!turn.running && !turn.activity.length" class="text-foreground-muted">
                                No activity recorded
                              </p>

                              <!-- Activity details -->
                              <Collapsible v-for="activity in turn.activity" :key="activity.id" class="group/activity min-w-0 space-y-2">
                                <CollapsibleTrigger class="flex cursor-pointer items-center gap-2 text-left text-foreground-muted">

                                  <!-- Pending / Running Indicator -->
                                  <Spinner v-if="turn.running && (activity.status === 'pending' || activity.status === 'running')" class="size-3" />

                                  <!-- Collapsible Chevron -->
                                  <ChevronRight
                                    v-if="
                                      !turn.running ||
                                      (activity.status !== 'pending' && activity.status !== 'running')
                                    "
                                    class="size-3 shrink-0 transition-transform group-data-[state=open]/activity:rotate-90" />

                                  <!-- Activity Label -->
                                  <span>{{ activity.label }}</span>

                                  <!-- Activity Status -->
                                  <span v-if="activity.status === 'failed'" class="text-destructive">Failed</span>
                                  <span v-if="activity.status === 'stopped'" class="text-foreground-subtle">Stopped</span>
                                </CollapsibleTrigger>

                                <CollapsibleContent class="pb-2 pl-5 text-foreground-subtle">

                                  <!-- Activity Text -->
                                  <p v-if="activity.text" :class="[
                                      'whitespace-pre-wrap',
                                      { 'text-destructive': activity.status === 'failed' },
                                    ]">
                                    {{ activity.text }}
                                  </p>

                                  <!-- Activity Details -->
                                  <pre v-if="activity.details" class="max-h-96 overflow-auto rounded-lg bg-surface p-4 wrap-break-word whitespace-pre-wrap">
                                    {{ activity.details }}
                                  </pre>
                                </CollapsibleContent>
                              </Collapsible>
                            </div>
                          </CollapsibleContent>
                        </Collapsible>

                        <!-- Separator -->
                        <Separator />
                      </BubbleContent>
                    </Bubble>

                    <!-- Response Text -->
                    <Bubble v-if="turn.result" variant="link" class="contents">
                      <BubbleContent class="w-full max-w-none space-y-4 overflow-visible rounded-none border-0 bg-transparent p-0 text-[length:inherit]! leading-[inherit]! text-inherit!">
                        <p v-if="turn.result.text" class="whitespace-pre-wrap">
                          {{ turn.result.text }}
                        </p>
                      </BubbleContent>
                    </Bubble>

                    <!-- Timestamps & Actions -->
                    <Bubble
                      v-if="!turn.running && turn.result && turn.endedAt !== null"
                      variant="link"
                      class="contents">
                      <BubbleContent as-child class="w-auto max-w-full overflow-visible rounded-none border-0 bg-transparent p-0 text-[length:inherit]! leading-[inherit]! text-foreground-subtle!">
                        <div
                          :class="[
                            'flex items-center text-foreground-subtle transition-opacity',
                            { 'opacity-0 group-hover/message:opacity-100': turn.id !== agent.latestTurnId },
                          ]">

                          <!-- Copy Message -->
                          <Button v-if="turn.result.text" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" @click="message.copy(turn.result)">
                            <Check
                              v-if="message.clipboard.copied && message.copiedMessageId === turn.result.id" />
                            <Copy
                              v-if="!message.clipboard.copied || message.copiedMessageId !== turn.result.id" />
                          </Button>

                          <!-- Retry Message -->
                          <Button v-if="turn.user && turn.id === agent.latestTurnId" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" :disabled="agent.messageActionsDisabled" @click="message.retry(turn.user)">
                            <RotateCcw />
                          </Button>

                          <!-- Ended At -->
                          <time class="pl-2 text-xs tracking-widest">
                            {{ turn.endedAtFormatted }}
                          </time>
                        </div>
                      </BubbleContent>
                    </Bubble>
                  </MessageContent>
                </Message>
              </MessageGroup>

              <!-- Work awaiting the next conversation update -->
              <div v-if="agent.isWorking && !agent.hasRunningTurn" class="flex items-center gap-2 text-xs text-foreground-subtle">

                <!-- Working indicator -->
                <Spinner class="size-3" />
                <span>Working</span>

                <!-- Stop agent -->
                <Button type="button" variant="outline" size="sm" :disabled="agent.stopForm.processing" @click="agent.stop()">
                  <Square class="size-3" />
                  {{ agent.stopForm.processing ? "Stopping…" : "Stop" }}
                </Button>
              </div>
            </div>
          </Transition>

          <p v-if="actionError" class="p-4 text-sm text-destructive" role="alert">{{ actionError }}</p>
          <div v-for="permission in panel.state.permissions" :key="permission.id" class="mx-4 my-2 space-y-3 rounded-lg border border-amber-400/40 bg-surface p-4 text-sm">
            <p class="font-medium">Approval required: {{ permission.action }}</p>
            <p v-if="permission.message" class="text-foreground-muted">{{ permission.message }}</p>
            <pre class="max-h-32 overflow-auto whitespace-pre-wrap break-all text-xs">{{ permission.resources.join("\n") }}</pre>
            <div class="flex flex-wrap gap-2">

              <!-- Allow once -->
              <Button type="button" variant="primary" size="sm" :disabled="permissionRequest.response.processing" @click="permissionRequest.respond(permission.id, 'once')">
                Allow once
              </Button>

              <!-- Deny -->
              <Button type="button" variant="outline" size="sm" :disabled="permissionRequest.response.processing" @click="permissionRequest.respond(permission.id, 'reject')">
                Deny
              </Button>
            </div>
          </div>

          <!-- Scroll Buffer -->
          <div v-if="activeConversationId" :style="{ height: `${scroll.buffer + composerHeight + 16}px` }" />
        </section>
      </CardContent>

      <!-- Composer -->
      <CardFooter class="contents bg-transparent">
        <div class="absolute inset-x-0 bottom-4 px-4">
          <div ref="composerContainer" class="mx-auto w-full max-w-3xl">
            <AgentQuestionDock ref="questionDock" v-slot="{ active }" :questions="panel.state.forms" :conversation-id="activeConversationId" :selection-revision="panel.state.revision" @answered="panel.refresh()">

              <!-- Message composer -->
              <Composer :key="panel.state.revision" class="z-10">
                <Teleport v-if="agentContainer" :to="agentContainer">
                  <Transition
                    enter-active-class="transition-opacity duration-200 ease-out"
                    enter-from-class="opacity-0"
                    enter-to-class="opacity-100"
                    leave-active-class="transition-opacity duration-150 ease-in"
                    leave-from-class="opacity-100"
                    leave-to-class="opacity-0">
                    <div
                      v-if="dropzone.state?.draggingOver"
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

                <!-- Attachments -->
                <ComposerGrid v-if="dropzone.state?.count">

                  <ComposerGridItem v-for="(file, index) in dropzone.state.files" :key="`${file.file.name}:${file.file.size}:${file.file.lastModified}`">

                    <!-- Attachment Preview -->
                    <ComposerGridItemContent
                      :poster="file.thumbnail"
                      :video-src="file.videoPreview"
                      :image-src="file.thumbnail"
                      :fallback-icon="FileIcon"
                      :alt="file.file.name"
                      @click="attachments.openPreview(index)" />

                    <!-- Attachment Name -->
                    <ComposerGridItemLabel :name="file.file.name"/>

                    <!-- Attachment Actions -->
                    <ComposerGridItemAction>

                      <!-- Remove Attachment -->
                      <ComposerGridItemActionClose :disabled="dropzone.state.disabled" @click.stop="dropzone.engine?.removeFile(file.file)" />
                    </ComposerGridItemAction>
                  </ComposerGridItem>
                </ComposerGrid>

                <ComposerText ref="composerInput" v-model="sendMessageForm.text" :disabled="sendMessageForm.processing" placeholder="Type here..." @keydown="composer.submitOnEnter" />

                <ComposerToolbar class="flex-nowrap">
                  <div class="flex min-w-0 flex-wrap items-center gap-1">

                    <!-- Attach files -->
                    <Button type="button" variant="ghost" size="icon-sm" :disabled="!dropzone.engine || dropzone.state?.disabled" @click="dropzone.engine?.openFilePicker()">
                      <Paperclip />
                    </Button>

                    <div class="contents">

                      <!-- Select agent -->
                      <Select :open="active ? undefined : false" v-if="agents.length" v-model="sendMessageForm.agent" :disabled="sendMessageForm.processing">
                        <SelectTrigger size="sm">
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
                    <Button variant="primary" type="button" :size="composer.editingMessageId ? 'sm' : 'icon-sm'" class="rounded-full" :disabled="!composer.canSend" @click="message.handleSubmit">
                      <span v-if="composer.editingMessageId">Save &amp; send</span>
                      <ArrowUp v-else />
                    </Button>
                  </div>
                </ComposerToolbar>
              </Composer>
              <p v-if="sendMessageForm.hasErrors" class="mt-2 text-xs text-destructive">
                {{ Object.values(sendMessageForm.errors)[0] }}
              </p>
            </AgentQuestionDock>
          </div>
        </div>
      </CardFooter>
    </Card>
  </div>

</template>
