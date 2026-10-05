
<script setup lang="ts">
import { HttpCancelledError } from "@inertiajs/core";
import { useHttp } from "@inertiajs/vue3";
import { Check, ChevronRight, Copy, File as FileIcon, FolderOpen, Ellipsis, MessageSquare, Pencil, Pin, RotateCcw, PanelLeftClose, PanelLeftOpen, Plus, Search } from "@lucide/vue";
import { useClipboard, useElementSize } from "@vueuse/core";
import { toastFirstValidationError, useInertiaPlus } from "workspace-packages/inertia-plus";
import { Bubble, BubbleContent } from "workspace-packages/ui/bubble";
import { Button } from "workspace-packages/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Editable, EditableArea, EditableInput, EditablePreview } from "workspace-packages/ui/editable";
import { Field, FieldContent, FieldError, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { usePreview } from "workspace-packages/ui/preview";
import type { PreviewFile } from "workspace-packages/ui/preview";
import { Input } from "workspace-packages/ui/input";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "workspace-packages/ui/empty";
import { Message, MessageContent, MessageGroup } from "workspace-packages/ui/message";
import { Separator } from "workspace-packages/ui/separator";
import { Sidebar, SidebarContent, SidebarHeader, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem } from "workspace-packages/ui/sidebar";
import { Spinner } from "workspace-packages/ui/spinner";
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from "vue";
import * as CodeController from "@/actions/App/Http/Controllers/CodeController";
import PinnedConversationController from "@/actions/App/Http/Controllers/PinnedConversationController";
import type { ChatPanel } from "@/composables/useChatPanels";
import Composer from "@/components/Composer.vue";
import Header from "@/components/Header.vue";
import type { ChatMessageResult, ConversationMessage, OpenCodeConversation, OpenCodeProject, PreferredModel } from "@/types/opencode";

export interface ConversationGroup {
  id: string;
  project: OpenCodeProject | null;
  conversations: OpenCodeConversation[];
  hasMore: boolean;
}

export interface ConversationSection {
  title: string;
  groups: ConversationGroup[];
}

const props = defineProps<{
  projects: OpenCodeProject[];
  preferredModels: PreferredModel[];
  panel: ChatPanel;
  focused: boolean;
  metadataError: string;
}>();
const emit = defineEmits<{ focus: []; metadataChanged: [] }>();
const activeConversationId = computed(function () {
  return props.panel.state.conversationId;
});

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
const navigation = useInertiaPlus({
  collapsed: false,
  expandedProjects: {} as Record<string, boolean>,

  get activeProject(): OpenCodeProject | undefined {
    return props.projects.find(function (project) {
      return project.id === props.panel.state.projectId;
    });
  },

  get currentProject(): OpenCodeProject | undefined {
    if (props.panel.state.conversationId) return this.activeProject;

    return this.activeProject ?? props.projects[0];
  },

  get activeConversation(): OpenCodeConversation | undefined {
    return this.activeProject?.conversations.find(function (conversation) {
      return conversation.id === props.panel.state.conversationId;
    });
  },

  get sections(): ConversationSection[] {
    const pinned = props.projects.flatMap(function (project) {
      return project.conversations.filter(function (conversation) {
        return conversation.isPinned;
      });
    });

    return [
      ...(pinned.length
        ? [
            {
              title: "Pinned",
              groups: [{ id: "pinned", project: null, conversations: pinned, hasMore: false }],
            },
          ]
        : []),
      {
        title: "Projects",
        groups: props.projects.map((project) => {
          const conversations = project.conversations;
          const expanded = this.expandedProjects[project.id];

          return {
            id: project.id,
            project,
            conversations: expanded ? conversations : conversations.slice(0, 5),
            hasMore: !expanded && conversations.length > 5,
          };
        }),
      },
    ];
  },

  selectProject(projectId: string): void {
    props.panel.select(projectId);
  },

  selectConversation(conversationId: string): void {
    const project = props.projects.find(function (project) {
      return project.conversations.some(function (conversation) {
        return conversation.id === conversationId;
      });
    });
    props.panel.select(project?.id ?? null, conversationId);
  },

  showMore(projectId: string): void {
    this.expandedProjects[projectId] = true;
  },

  async toggleSidebar(): Promise<void> {
    this.collapsed = !this.collapsed;
    await nextTick();
    agentContainer.value
      ?.querySelector<HTMLButtonElement>("[data-agent-sidebar-toggle]")
      ?.focus({ preventScroll: true });
  },

  newConversation(): void {
    props.panel.select(this.currentProject?.id ?? null);
  },
});

// endregion

// region --- Rename Conversation ---------------------------------------------------------------------------------------------------------
const renameConversationForm = useHttp({ title: "" });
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

async function renameConversation(title: string | null | undefined): Promise<void> {
  const conversationId = props.panel.state.conversationId;

  if (!conversationId || renameConversationForm.processing || renameConversationDialog.processing) return;

  renameConversationForm.title = title?.trim() ?? "";

  if (renameConversationForm.title === navigation.activeConversation?.title) return;

  try {
    const result = await renameConversationForm.patch(CodeController.renameConversation(conversationId).url);

    if (result) emit("metadataChanged");
  } catch (error) {
    if (error instanceof HttpCancelledError) return;

    renameConversationForm.setError("title", "Unable to rename the conversation. Please try again.");
  }

  toastFirstValidationError(renameConversationForm.errors);
}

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

  get isWorking(): boolean {
    return (
      Boolean(props.panel.state.conversationId) &&
      (Boolean(props.panel.state.pendingMessageId) ||
        this.turns.some(function (turn) {
          return turn.running;
        }))
    );
  },

  get isBusy(): boolean {
    return this.isWorking || retryMessageForm.processing || props.panel.state.loading || Boolean(props.panel.state.error);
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
    const historyHeight = content.firstElementChild?.getBoundingClientRect().height ?? 0;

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
    renameConversationForm.cancel();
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
  renameConversationForm.cancel();
  renameConversationDialog.cancel();
  pinConversationForm.cancel();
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
  <div ref="agentContainer" class="relative flex h-full min-h-0 min-w-0 overflow-hidden bg-surface border border-border rounded-2xl shadow-popover!" @pointerdown.capture="emit('focus')" @focusin="emit('focus')">

    <!-- Expand projects -->
    <Button v-if="navigation.collapsed" type="button" variant="ghost" size="icon-sm" data-agent-sidebar-toggle class="absolute left-2 top-[calc((var(--header-height)-var(--control-height-sm)-1px)/2)] z-10" @click="navigation.toggleSidebar()">
      <PanelLeftOpen />
      <span class="sr-only">Expand projects</span>
    </Button>

    <!-- Local project navigation -->
    <Sidebar
      collapsible="none"
      :inert="navigation.collapsed"
      :class="[
        'min-w-0 shrink-0 overflow-hidden border-sidebar-border motion-safe:transition-[width] motion-safe:duration-200',
        navigation.collapsed ? 'w-0 border-r-0' : 'w-60 border-r',
      ]">

      <!-- Sidebar Toolbar -->
      <SidebarHeader class="gap-2 border-b flex-row items-center justify-start">

        <!-- Collapse Projects -->
        <Button v-if="!navigation.collapsed" data-agent-sidebar-toggle type="button" variant="ghost" size="icon-sm" @click="navigation.toggleSidebar()">
          <PanelLeftClose />
          <span class="sr-only">Collapse Projects</span>
        </Button>

        <!-- New Conversation -->
        <Button v-if="!navigation.collapsed" type="button" variant="ghost" size="icon-sm" @click="navigation.newConversation()">
          <Plus />
          <span class="sr-only">New Conversation</span>
        </Button>

        <!-- Search -->
        <Button v-if="!navigation.collapsed" type="button" variant="ghost" size="icon-sm" class="ml-auto">
          <Search />
          <span class="sr-only">Search</span>
        </Button>
      </SidebarHeader>

      <!-- Projects and Conversations -->
      <SidebarContent
        :inert="navigation.collapsed"
        :class="[
          'w-[calc(--spacing(60)-1px)] motion-safe:transition-[opacity,visibility] motion-safe:duration-150',
          { 'invisible opacity-0': navigation.collapsed },
        ]">

        <p v-if="metadataError" class="px-4 text-xs text-destructive">{{ metadataError }}</p>

        <!-- Projects -->
        <SidebarGroup v-for="section in navigation.sections" :key="section.title">

          <!-- Project Section -->
          <SidebarGroupLabel>
            {{ section.title }}
          </SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem v-for="group in section.groups" :key="group.id">

                <!-- Project Name -->
                <SidebarMenuButton v-if="group.project" type="button" :is-active="group.project.id === navigation.currentProject?.id" @click="navigation.selectProject(group.project.id)">
                  <FolderOpen />
                  <span>{{ group.project.name }}</span>
                </SidebarMenuButton>

                <SidebarMenuSub :class="[{ 'mx-0 border-l-0 px-0': !group.project }]">
                  <SidebarMenuSubItem v-for="conversation in group.conversations" :key="conversation.id">
                    <SidebarMenuSubButton as="div" :is-active="conversation.id === activeConversationId" class="pr-14">

                      <!-- Conversation -->
                      <ContextMenu :modal="false">
                        <ContextMenuTrigger as-child>
                          <div
                            :class="[
                              'absolute inset-0 flex items-center pr-14',
                              group.project ? 'pl-10' : 'pl-2',
                            ]">

                            <!-- Select conversation -->
                            <Button type="button" variant="ghost" size="default" class="flex h-full min-w-0 flex-1 justify-start gap-2 px-0" @click="navigation.selectConversation(conversation.id)">
                              <Pin v-if="group.id === 'pinned'" class="size-4 shrink-0" />
                              <span class="truncate">
                                {{ conversation.title || "Untitled conversation" }}
                              </span>
                            </Button>

                            <!-- Pin conversation -->
                            <Button type="button" variant="ghost" size="icon-xs" class="absolute right-7 top-1/2 -translate-y-1/2 md:opacity-0 group-hover/menu-sub-item:opacity-100 group-focus-within/menu-sub-item:opacity-100 md:disabled:opacity-0 md:disabled:group-hover/menu-sub-item:opacity-50 md:disabled:group-focus-within/menu-sub-item:opacity-50" :disabled="pinConversationForm.processing" @click="togglePin(conversation)">
                              <Pin :class="[{ 'fill-current': conversation.isPinned }]" />
                              <span class="sr-only">
                                {{
                                  conversation.isPinned
                                    ? "Unpin conversation"
                                    : "Pin conversation"
                                }}
                              </span>
                            </Button>

                            <!-- Conversation actions -->
                            <DropdownMenu :modal="false">
                              <DropdownMenuTrigger as-child>

                                <!-- Conversation actions -->
                                <Button type="button" variant="ghost" size="icon-xs" class="absolute right-1 top-1/2 -translate-y-1/2 md:opacity-0 group-hover/menu-sub-item:opacity-100 group-focus-within/menu-sub-item:opacity-100 data-[state=open]:opacity-100" :disabled="renameConversationDialog.processing">
                                  <Ellipsis />
                                  <span class="sr-only">Conversation actions</span>
                                </Button>
                              </DropdownMenuTrigger>

                              <DropdownMenuContent
                                align="start"
                                @close-auto-focus="renameDialog.isOpen && $event.preventDefault()">

                                <!-- Label -->
                                <DropdownMenuLabel class="flex max-w-64 items-center gap-2">
                                  <MessageSquare class="size-4 shrink-0" />
                                  <span class="truncate">
                                    {{ conversation.title || "Untitled conversation" }}
                                  </span>
                                </DropdownMenuLabel>

                                <!-- Separator -->
                                <DropdownMenuSeparator />

                                <!-- Rename -->
                                <DropdownMenuItem
                                  @select="
                                    renameDialog.show({
                                      conversationId: conversation.id,
                                      title: conversation.title || '',
                                    })
                                  ">
                                  <Pencil />
                                  Rename
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </ContextMenuTrigger>

                        <ContextMenuContent @close-auto-focus="renameDialog.isOpen && $event.preventDefault()">

                          <!-- Label -->
                          <ContextMenuLabel class="max-w-64">
                            <MessageSquare />
                            <span class="truncate">
                              {{ conversation.title || "Untitled conversation" }}
                            </span>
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
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>

                  <SidebarMenuSubItem v-if="group.hasMore">
                    <SidebarMenuSubButton as="button" type="button" @click="navigation.showMore(group.id)">
                      <span>Show more</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                </SidebarMenuSub>
              </SidebarMenuItem>
            </SidebarMenu>
            <p v-if="section.title === 'Projects' && !projects.length" class="px-4 py-2 text-xs text-foreground-muted">
              No projects
            </p>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>

    <!-- Agent -->
    <Card class="relative h-full min-w-0 flex-1 overflow-hidden pt-0 bg-transparent noise-texture-none border-0">
      <CardHeader class="contents">
        <CardTitle class="sr-only">Agent</CardTitle>
        <CardAction class="contents">
          <Header
            :class="[{ 'pl-[calc(--spacing(4)+var(--control-height-sm))]': navigation.collapsed }]">
            <div class="flex min-w-0 flex-1 items-center gap-2 text-sm">
              <span class="max-w-32 truncate">
                {{ navigation.currentProject?.name ?? "Select project" }}
              </span>

              <span class="text-foreground-subtle ml-2 font-bold">·</span>

              <!-- Rename conversation -->
              <Editable
                v-if="activeConversationId"
                :key="activeConversationId"
                :model-value="navigation.activeConversation?.title ?? ''"
                :disabled="renameConversationForm.processing || renameConversationDialog.processing"
                placeholder="Untitled Conversation"
                select-on-focus
                class="min-w-0 max-w-full"
                @submit="renameConversation">
                <EditableArea>
                  <EditablePreview size="sm" class="truncate" />
                  <EditableInput size="sm" :maxlength="255" @keydown.esc.stop />
                </EditableArea>
              </Editable>
              <span v-else class="min-w-0 truncate">New Conversation</span>
            </div>
          </Header>
        </CardAction>
      </CardHeader>

      <!-- Conversation -->
      <CardContent class="contents">
        <section
          ref="scrollContainer"
          data-slot="agent-content"
          :class="[
            'min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto [overflow-anchor:none]',
            { invisible: !agent.contentReady },
          ]"
          @scroll="scroll.onScroll($event)"
          @wheel.passive="scroll.stop()"
          @touchstart.passive="scroll.stop()"
          @pointerdown="scroll.stop()"
          @keydown="scroll.stop()">

          <p v-if="panel.state.loading" class="p-4 text-sm text-foreground-muted">Loading conversation…</p>
          <p v-if="panel.state.error" class="p-4 text-sm text-destructive">{{ panel.state.error }}</p>
          <p v-if="retryMessageForm.hasErrors" class="p-4 text-sm text-destructive">{{ Object.values(retryMessageForm.errors)[0] }}</p>

          <!-- What should we work on? -->
          <Empty v-if="!activeConversationId" class="h-full">
            <EmptyHeader>
              <EmptyTitle>What should we work on?</EmptyTitle>
              <EmptyDescription>Describe a task or ask a question in the composer below.</EmptyDescription>
            </EmptyHeader>
          </Empty>

          <div
            v-if="activeConversationId"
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

                        <!-- Turn Status -->
                        <CollapsibleTrigger class="mb-1 flex w-full cursor-pointer items-center gap-1 py-1 text-xs text-foreground-subtle">

                          <!-- Working indicator -->
                          <Spinner v-if="turn.running" class="size-3" />
                          <span v-if="turn.running">Working for {{ elapsed(turn.startedAt, agent.now) }}</span>
                          <span v-if="turn.stopped">Stopped after {{ elapsed(turn.startedAt, turn.endedAt) }}</span>
                          <span v-if="!turn.running && !turn.stopped">Worked for {{ elapsed(turn.startedAt, turn.endedAt) }}</span>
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
          </div>

          <!-- Scroll Buffer -->
          <div v-if="activeConversationId" :style="{ height: `${scroll.buffer + composerHeight + 16}px` }" />
        </section>
      </CardContent>

      <!-- Composer -->
      <CardFooter class="contents bg-transparent">
        <div class="absolute inset-x-0 bottom-4 px-4">
          <div ref="composerContainer" class="mx-auto w-full max-w-3xl">
            <Composer
              ref="composer"
              mode="reply"
              :conversation-id="activeConversationId"
              :project-id="navigation.currentProject?.id"
              :key="panel.state.revision"
              :focused="focused"
              :selection-revision="panel.state.revision"
              :drop-target="agentContainer"
              :preferred-models="preferredModels"
              :busy="agent.isBusy"
              @sent="agent.messageSent"
              @created="emit('metadataChanged')" />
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
    <DialogContent>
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
