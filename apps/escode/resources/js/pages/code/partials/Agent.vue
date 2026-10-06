
<script setup lang="ts">
import { HttpCancelledError } from "@inertiajs/core";
import { useHttp } from "@inertiajs/vue3";
import { Check, ChevronRight, Copy, File as FileIcon, FolderOpen, Ellipsis, MessageSquare, Pencil, Pin, RotateCcw, Plus, Search, ChevronDown, Square, X } from "@lucide/vue";
import { onClickOutside, useClipboard, useElementSize } from "@vueuse/core";
import { toastFirstValidationError, useInertiaPlus } from "workspace-packages/inertia-plus";
import { Bubble, BubbleContent } from "workspace-packages/ui/bubble";
import { Button } from "workspace-packages/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { usePreview } from "workspace-packages/ui/preview";
import type { PreviewFile } from "workspace-packages/ui/preview";
import { Input } from "workspace-packages/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "workspace-packages/ui/input-group";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Message, MessageContent, MessageGroup } from "workspace-packages/ui/message";
import { Separator } from "workspace-packages/ui/separator";
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "workspace-packages/ui/sidebar";
import { Spinner } from "workspace-packages/ui/spinner";
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from "vue";
import * as CodeController from "@/actions/App/Http/Controllers/CodeController";
import PinnedConversationController from "@/actions/App/Http/Controllers/PinnedConversationController";
import type { ChatPanel } from "@/composables/useChatPanels";
import AgentQuestionDock from "@/components/AgentQuestionDock.vue";
import Composer from "@/components/Composer.vue";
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
const actionError = ref("");
const stopForm = useHttp({});
const permissionForm = useHttp({ decision: "once" });
const activeConversationId = computed(function () {
  return props.panel.state.conversationId;
});

async function stopAgent(): Promise<void> {
  const conversationId = props.panel.state.conversationId;
  const revision = props.panel.state.revision;

  if (!conversationId || stopForm.processing) return;

  actionError.value = "";

  try {
    await stopForm.post(CodeController.interruptConversation.url(conversationId));

    if (revision === props.panel.state.revision) await props.panel.refresh();
  } catch (error) {
    if (error instanceof HttpCancelledError || revision !== props.panel.state.revision) return;

    actionError.value = "Unable to stop the agent. Please try again.";
  }
}

async function replyPermission(permissionId: string, decision: "once" | "reject"): Promise<void> {
  const conversationId = props.panel.state.conversationId;
  const revision = props.panel.state.revision;

  if (!conversationId || permissionForm.processing) return;

  actionError.value = "";
  permissionForm.decision = decision;

  try {
    await permissionForm.post(CodeController.replyPermission.url({ conversationId, permissionId }));

    if (revision === props.panel.state.revision) await props.panel.refresh();
  } catch (error) {
    if (error instanceof HttpCancelledError || revision !== props.panel.state.revision) return;

    actionError.value = "Unable to answer this approval. Refresh and try again.";
  }
}

// region --- Attachment Preview ---------------------------------------------------------------------------------------------------------
const preview = usePreview();

function openAttachmentPreview(message: ConversationMessage, index: number): void {
  const files: PreviewFile[] = message.files.map(function (file, fileIndex) {
    return {
      uid: `${message.id}:${fileIndex}`,
      name: file.name ?? "Attachment",
      src: `data:${file.mime};base64,${file.data}`,
      type: file.mime.startsWith("image/") ? "image" : file.mime.startsWith("video/") ? "video" : file.mime.startsWith("audio/") ? "audio" : "file",
    };
  });
  const file = files[index];

  if (file) preview.open(files, file.uid);
}

// endregion

// region --- Project Navigation ----------------------------------------------------------------------------------------------------------
const agentContainer = ref<HTMLElement>();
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
  ignore: [navigationTrigger, `[data-agent-picker-owner="${props.panel.id}"]`],
});

// endregion

// region --- Rename Conversation ---------------------------------------------------------------------------------------------------------
const renameConversationDialog = useHttp({ title: "" });
const renameDialog = useInertiaPlus({
  isOpen: false,
  conversationId: "",

  show(values: { conversationId: string; title: string }): void {
    this.conversationId = values.conversationId;
    renameConversationDialog.title = values.title;
    renameConversationDialog.clearErrors();
    this.isOpen = true;
  },

  hide(): void {
    this.isOpen = false;
    renameConversationDialog.resetAndClearErrors();
  },

  setOpen(open: boolean): void {
    this.isOpen = open;
  },
});

async function renameFromDialog(): Promise<void> {
  if (renameConversationDialog.processing) return;

  try {
    const result = await renameConversationDialog.patch(CodeController.renameConversation(renameDialog.conversationId).url);

    if (result) {
      renameDialog.hide();
      emit("metadataChanged");
    }
  } catch (error) {
    if (error instanceof HttpCancelledError) return;

    renameConversationDialog.setError("title", "Unable to rename the conversation. Please try again.");
  }
}

// endregion

// region --- Pinned Conversations -------------------------------------------------------------------------------------------------------
const pinConversationForm = useHttp({ conversationId: "" });

async function togglePin(conversation: OpenCodeConversation): Promise<void> {
  if (pinConversationForm.processing) return;

  pinConversationForm.conversationId = conversation.id;
  const route = conversation.isPinned ? PinnedConversationController.delete() : PinnedConversationController.store();

  try {
    const result = await pinConversationForm.submit(route);

    if (result) emit("metadataChanged");
  } catch (error) {
    if (error instanceof HttpCancelledError) return;

    pinConversationForm.setError("conversationId", "Unable to update this pin. Please try again.");
  }

  toastFirstValidationError(pinConversationForm.errors);
}

// endregion

// region --- Agent ------------------------------------------------------------------------------------------------------------------------
const composer = ref<InstanceType<typeof Composer>>();
const composerContainer = ref<HTMLElement>();
const { height: composerHeight } = useElementSize(composerContainer);
const scrollContainer = ref<HTMLElement>();

const agent = useInertiaPlus({
  active: false,
  contentReady: false,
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
    return this.isWorking || props.panel.state.permissions.length > 0 || props.panel.state.forms.length > 0 || retryMessageForm.processing || props.panel.state.loading || Boolean(props.panel.state.error);
  },

  get messageActionsDisabled(): boolean {
    return this.isBusy || Boolean(composer.value?.processing || composer.value?.editing);
  },

  messageSent(result: ChatMessageResult, revision: number): void {
    emit("metadataChanged");

    props.panel.messageSent(result, revision);
  },

  reset(): void {
    this.expandedTurns = {};
    copyMessage.messageId = undefined;
    scroll.stop();
    scroll.buffer = 0;
    retryMessageForm.resetAndClearErrors();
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

// endregion

// region --- Copy Message -----------------------------------------------------------------------------------------------------------------
const clipboard = useClipboard({ legacy: true });
const copyMessage = useInertiaPlus({
  copied: clipboard.copied,
  messageId: undefined as string | undefined,

  async submit(message: ConversationMessage): Promise<void> {
    await clipboard.copy(message.text);
    this.messageId = message.id;
  },
});

// endregion

// region --- Retry Message ----------------------------------------------------------------------------------------------------------------
const retryMessageForm = useHttp<{ id: string }, ChatMessageResult>({ id: "" });

async function retryMessage(message: ConversationMessage): Promise<void> {
  const conversationId = props.panel.state.conversationId;
  const revision = props.panel.state.revision;

  if (!conversationId || agent.messageActionsDisabled) return;

  retryMessageForm.id = `msg_${Array.from(crypto.getRandomValues(new Uint8Array(16)), function (byte) {
    return byte.toString(16).padStart(2, "0");
  }).join("")}`;

  try {
    const result = await retryMessageForm.post(CodeController.retryMessage({
      conversationId: encodeURIComponent(conversationId),
      messageId: encodeURIComponent(message.id),
    }).url);

    if (result) agent.messageSent(result, revision);
  } catch {
    if (revision === props.panel.state.revision) {
      retryMessageForm.setError("id", "Unable to retry your message. Please try again.");
    }
  }
}

// endregion

// region --- Scrolling --------------------------------------------------------------------------------------------------------------------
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

// endregion

// region --- Conversation Updates ---------------------------------------------------------------------------------------------------------
watch(
  function () {
    return props.panel.state.revision;
  },
  function () {
    retryMessageForm.cancel();
    stopForm.cancel();
    permissionForm.cancel();
    actionError.value = "";
    agent.reset();
  },
);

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

// region --- Polling And Lifecycle --------------------------------------------------------------------------------------------------------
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
  retryMessageForm.cancel();
  renameConversationDialog.cancel();
  pinConversationForm.cancel();
  stopForm.cancel();
  permissionForm.cancel();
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

// region --- Formatting -------------------------------------------------------------------------------------------------------------------
function elapsed(startedAt: number, endedAt: number | null): string {
  const total = Math.max(0, Math.floor(((endedAt ?? startedAt) - startedAt) / 1000));
  const seconds = total % 60;
  const minutes = Math.floor(total / 60) % 60;
  const hours = Math.floor(total / 3600);

  if (hours) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes) return `${minutes}m ${seconds}s`;

  return `${seconds}s`;
}

// endregion
</script>

<template>

  <!-- Agent workspace -->
  <div ref="agentContainer" class="relative flex h-full min-h-0 min-w-0 overflow-hidden bg-surface border border-border rounded-2xl shadow-popover!" @pointerdown.capture="emit('focus')" @focusin="emit('focus')" @keydown.esc="navigation.open = false">

    <!-- Project and conversation -->
    <Card class="relative h-full min-w-0 flex-1 overflow-hidden pt-0 bg-transparent noise-texture-none border-0">
      <CardHeader class="group/agent-header relative flex h-header-height w-full min-h-0 shrink-0 flex-col gap-0 p-0 text-center text-foreground-muted">
        <CardTitle class="sr-only">Project and conversation</CardTitle>
        <CardAction :class="[
            'absolute inset-x-0 top-0 z-20 flex w-full min-h-0 flex-col gap-0 overflow-hidden transition-[height] duration-200 ease-in-out motion-reduce:transition-none',
            navigation.open ? 'h-96' : 'h-header-height',
        ]">

          <div class="relative flex h-header-height w-full shrink-0 items-center justify-center bg-surface-muted">

            <!-- Choose project and conversation -->
            <Button ref="navigationTrigger" type="button" variant="ghost" size="default" class="w-56 min-w-0 text-foreground-muted font-normal gap-4" @click="navigation.toggle()">
              <ChevronDown :class="[
                  'size-3 text-foreground-subtle transition-transform duration-200 motion-reduce:transition-none',
                  { 'rotate-180': navigation.open },
              ]" />
              <span class="truncate">{{ (navigation.open ? navigation.selectedProject : navigation.currentProject)?.name ?? "Select Project" }}</span>
              <ChevronDown :class="[
                  'size-3 text-foreground-subtle transition-transform duration-200 motion-reduce:transition-none',
                  { 'rotate-180': navigation.open },
              ]" />
            </Button>

            <!-- Close agent panel -->
            <Button v-if="closable" type="button" variant="ghost" size="icon-sm" class="absolute right-2 top-1/2 -translate-y-1/2 shrink-0 text-foreground-muted opacity-0 group-hover/agent-header:opacity-100 group-focus-within/agent-header:opacity-100" @click.stop="emit('close')">
              <X />
              <span class="sr-only">Close agent panel</span>
            </Button>
          </div>

          <div ref="navigationContent" :inert="!navigation.open" class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 overflow-hidden border-t border-border bg-surface noise-texture solid-surface text-left">

            <!-- Projects -->
            <Sidebar size="sm" collapsible="none" class="min-w-0 shrink-0 border-r border-sidebar-border bg-transparent">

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

            <div v-if="navigation.selectedProject" class="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2">

              <!-- Search conversations -->
              <InputGroup size="sm" class="shrink-0">
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>

                <InputGroupInput v-model="navigation.search" type="search" placeholder="Search conversations…" />
              </InputGroup>

              <!-- New Conversation -->
              <Button type="button" variant="ghost" size="default" class="w-full shrink-0 justify-start" @click="navigation.selectConversation()">
                <Plus />
                New Conversation
              </Button>

              <p v-if="metadataError" class="text-xs text-destructive">{{ metadataError }}</p>

              <div class="min-h-0 flex-1 overflow-y-auto">

                <!-- Conversation -->
                <ContextMenu v-for="conversation in navigation.conversations" :key="conversation.id" :modal="false">
                  <ContextMenuTrigger as-child>
                    <div class="group/conversation relative">

                      <!-- Open conversation -->
                      <Button type="button" variant="ghost" size="default" :class="[
                          'w-full justify-start pr-14',
                          { 'bg-accent text-accent-foreground': conversation.id === activeConversationId },
                      ]" @click="navigation.selectConversation(conversation.id)">
                        <MessageSquare />
                        <span class="truncate">{{ conversation.title || "Untitled conversation" }}</span>
                      </Button>

                      <!-- Pin conversation -->
                      <Button type="button" variant="ghost" size="icon-xs" class="absolute right-7 top-1/2 -translate-y-1/2 md:opacity-0 group-hover/conversation:opacity-100 group-focus-within/conversation:opacity-100 md:disabled:opacity-0 md:disabled:group-hover/conversation:opacity-50 md:disabled:group-focus-within/conversation:opacity-50" :disabled="pinConversationForm.processing" @click="togglePin(conversation)">
                        <Pin :class="[{ 'fill-current': conversation.isPinned }]" />
                        <span class="sr-only">{{ conversation.isPinned ? "Unpin conversation" : "Pin conversation" }}</span>
                      </Button>

                      <!-- Conversation actions -->
                      <DropdownMenu :modal="false">
                        <DropdownMenuTrigger as-child>

                          <!-- Conversation actions -->
                          <Button type="button" variant="ghost" size="icon-xs" class="absolute right-1 top-1/2 -translate-y-1/2 md:opacity-0 group-hover/conversation:opacity-100 group-focus-within/conversation:opacity-100 data-[state=open]:opacity-100" :disabled="renameConversationDialog.processing">
                            <Ellipsis />
                            <span class="sr-only">Conversation actions</span>
                          </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent :data-agent-picker-owner="panel.id" align="start" @close-auto-focus="renameDialog.isOpen && $event.preventDefault()">

                          <!-- Label -->
                          <DropdownMenuLabel class="flex max-w-64 items-center gap-2">
                            <MessageSquare class="size-4 shrink-0" />
                            <span class="truncate">{{ conversation.title || "Untitled conversation" }}</span>
                          </DropdownMenuLabel>

                          <!-- Separator -->
                          <DropdownMenuSeparator />

                          <!-- Rename -->
                          <DropdownMenuItem @select="renameDialog.show({ conversationId: conversation.id, title: conversation.title || '' })">
                            <Pencil />
                            Rename
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </ContextMenuTrigger>

                  <ContextMenuContent :data-agent-picker-owner="panel.id" @close-auto-focus="renameDialog.isOpen && $event.preventDefault()">

                    <!-- Label -->
                    <ContextMenuLabel class="max-w-64">
                      <MessageSquare />
                      <span class="truncate">{{ conversation.title || "Untitled conversation" }}</span>
                    </ContextMenuLabel>

                    <!-- Separator -->
                    <ContextMenuSeparator />

                    <!-- Rename -->
                    <ContextMenuItem @select="renameDialog.show({ conversationId: conversation.id, title: conversation.title || '' })">
                      <Pencil />
                      Rename
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              </div>
            </div>

            <!-- Select a project -->
            <Empty v-else class="p-4 md:p-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageSquare />
                </EmptyMedia>
                <EmptyTitle>Select a project</EmptyTitle>
                <EmptyDescription>Select a project to see its conversations.</EmptyDescription>
              </EmptyHeader>
            </Empty>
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

          <Transition leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
            <div v-if="panel.state.loading" class="pointer-events-none absolute inset-0 flex items-center justify-center">

              <!-- Initial conversation loading -->
              <Spinner class="size-5 text-foreground-muted" />
            </div>
          </Transition>
          <p v-if="panel.state.error" class="p-4 text-sm text-destructive">{{ panel.state.error }}</p>
          <p v-if="retryMessageForm.hasErrors" class="p-4 text-sm text-destructive">{{ Object.values(retryMessageForm.errors)[0] }}</p>

          <!-- What should we work on? -->
          <Empty v-if="!activeConversationId" class="h-full">
            <EmptyHeader>
              <EmptyTitle>What should we work on?</EmptyTitle>
              <EmptyDescription>Describe a task or ask a question in the composer below.</EmptyDescription>
            </EmptyHeader>
          </Empty>

          <Transition enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100" leave-active-class="hidden">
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
                          <GridItem v-for="(file, index) in turn.user.files" :key="index" interactive class="w-24 shrink-0" @click="openAttachmentPreview(turn.user, index)">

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
                          <Button v-if="turn.user.text" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" @click="copyMessage.submit(turn.user)">
                            <Check
                              v-if="copyMessage.copied && copyMessage.messageId === turn.user.id" />
                            <Copy
                              v-if="!copyMessage.copied || copyMessage.messageId !== turn.user.id" />
                          </Button>

                          <!-- Edit Message -->
                          <Button v-if="turn.id === agent.latestTurnId" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" :disabled="agent.messageActionsDisabled" @click="composer?.editMessage(turn.user)">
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

                          <!-- Keep Stop beside the trigger without nesting buttons. -->

                          <!-- eslint-disable strata/require-collapsible-structure -->
                          <div class="mb-1 flex items-center gap-2">
                            <CollapsibleTrigger class="flex min-w-0 cursor-pointer items-center gap-1 py-1 text-xs text-foreground-subtle">

                              <!-- Working indicator -->
                              <Spinner v-if="turn.running" class="size-3" />
                              <span v-if="turn.running">Working for {{ elapsed(turn.startedAt, agent.now) }}</span>
                              <span v-if="turn.stopped">Stopped after {{ elapsed(turn.startedAt, turn.endedAt) }}</span>
                              <span v-if="!turn.running && !turn.stopped">Worked for {{ elapsed(turn.startedAt, turn.endedAt) }}</span>
                            </CollapsibleTrigger>

                            <!-- Stop agent -->
                            <Button v-if="turn.running" type="button" variant="outline" size="sm" :disabled="stopForm.processing" @click="stopAgent()">
                              <Square class="size-3" />
                              {{ stopForm.processing ? "Stopping…" : "Stop" }}
                            </Button>
                          </div>

                          <!-- eslint-enable strata/require-collapsible-structure -->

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
                          <Button v-if="turn.result.text" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" @click="copyMessage.submit(turn.result)">
                            <Check
                              v-if="copyMessage.copied && copyMessage.messageId === turn.result.id" />
                            <Copy
                              v-if="!copyMessage.copied || copyMessage.messageId !== turn.result.id" />
                          </Button>

                          <!-- Retry Message -->
                          <Button v-if="turn.user && turn.id === agent.latestTurnId" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" :disabled="agent.messageActionsDisabled" @click="retryMessage(turn.user)">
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
                <Button type="button" variant="outline" size="sm" :disabled="stopForm.processing" @click="stopAgent()">
                  <Square class="size-3" />
                  {{ stopForm.processing ? "Stopping…" : "Stop" }}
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
              <Button type="button" variant="primary" size="sm" :disabled="permissionForm.processing" @click="replyPermission(permission.id, 'once')">
                Allow once
              </Button>

              <!-- Deny -->
              <Button type="button" variant="outline" size="sm" :disabled="permissionForm.processing" @click="replyPermission(permission.id, 'reject')">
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
            <AgentQuestionDock v-slot="{ active }" :questions="panel.state.forms" :conversation-id="activeConversationId" :selection-revision="panel.state.revision" @answered="panel.refresh()">
            <Composer
              ref="composer"
              mode="reply"
              :conversation-id="activeConversationId"
              :project-id="navigation.currentProject?.id"
              :key="panel.state.revision"
              :focused="focused && !navigation.open && !renameDialog.isOpen"
              :active="active"
              :selection-revision="panel.state.revision"
              :drop-target="agentContainer"
              :preferred-models="preferredModels"
              :agents="agents"
              :busy="agent.isBusy"
              @sent="agent.messageSent"
              @created="emit('metadataChanged')" />
            </AgentQuestionDock>
          </div>
        </div>
      </CardFooter>
    </Card>
  </div>

  <!-- Rename Conversation -->
  <Dialog
    :open="renameDialog.isOpen"
    :dismissible="!renameConversationDialog.processing"
    :processing="renameConversationDialog.processing"
    @update:open="renameDialog.setOpen">
    <DialogContent :data-agent-picker-owner="panel.id">
      <DialogHeader>
        <DialogTitle>Rename Conversation</DialogTitle>
      </DialogHeader>

      <!-- Rename conversation -->
      <Form :id="`${panel.id}-rename-conversation`" @submit.prevent="renameFromDialog()">

        <!-- Name -->
        <Field orientation="vertical" :data-invalid="!!renameConversationDialog.errors.title">
          <FieldLabel :for="`${panel.id}-conversation-title`">Name</FieldLabel>
          <FieldContent>

            <!-- Name -->
            <Input
              :id="`${panel.id}-conversation-title`"
              name="title"
              type="text"
              v-model="renameConversationDialog.title"
              :maxlength="255"
              :disabled="renameConversationDialog.processing" />
            <FieldError :errors="[renameConversationDialog.errors.title]" />
          </FieldContent>
        </Field>
      </Form>

      <DialogFooter>

        <!-- Cancel -->
        <Button type="button" variant="ghost" size="default" :disabled="renameConversationDialog.processing" @click="renameDialog.hide()">
          Cancel
        </Button>

        <!-- Save -->
        <Button type="submit" variant="primary" size="default" :form="`${panel.id}-rename-conversation`" :disabled="renameConversationDialog.processing">
          Save
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
