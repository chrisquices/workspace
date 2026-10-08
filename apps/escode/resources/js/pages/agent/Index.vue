<script setup lang="ts">
import {useHttp, usePage} from "@inertiajs/vue3";
import {ArrowUp, Paperclip, Upload, Check, ChevronRight, Copy, File as FileIcon, FolderOpen, MessageSquare, Pencil, RotateCcw, Plus, Search, Square, X} from "@lucide/vue";
import {onClickOutside, useClipboard, useElementSize, useTimestamp} from "@vueuse/core";
import {useInertiaPlus, useInertiaPlusForm} from "workspace-packages/inertia-plus";
import {createDropzone} from "workspace-packages/ui-interactions/dropzone";
import type {DropzoneEngine, DropzoneState} from "workspace-packages/ui-interactions/dropzone";
import {Composer, ComposerGrid, ComposerGridItem, ComposerGridItemContent, ComposerGridItemAction, ComposerGridItemLabel, ComposerText, ComposerToolbar} from "workspace-packages/ui/composer";
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from "workspace-packages/ui/select";
import type {AcceptableValue} from "reka-ui";
import {toast} from "vue-sonner";
import {Bubble, BubbleContent} from "workspace-packages/ui/bubble";
import {Button} from "workspace-packages/ui/button";
import {Card, CardAction, CardContent, CardFooter, CardHeader} from "workspace-packages/ui/card";
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from "workspace-packages/ui/collapsible";
import {Grid, GridItem, GridItemContent, GridItemLabel, GridItemAction, GridItemActionRemove} from "workspace-packages/ui/grid";
import {InputGroup, InputGroupAddon, InputGroupInput, InputGroupTextarea} from "workspace-packages/ui/input-group";
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from "workspace-packages/ui/empty";
import { FieldError } from "workspace-packages/ui/field";
import {Message, MessageContent, MessageGroup} from "workspace-packages/ui/message";
import {Separator} from "workspace-packages/ui/separator";
import {Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem} from "workspace-packages/ui/sidebar";
import {Spinner} from "workspace-packages/ui/spinner";
import {computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, onUnmounted, ref, shallowRef, watch} from "vue";
import type {
  ConversationData,
  ConversationMessage,
  ConversationTurn,
  AgentMode,
  AgentConversation,
  AgentProject,
  PreferredModel,
} from "@/types/agent";
import ProjectAndConversationPickerDialog from "@/pages/agent/partials/ProjectAndConversationPickerDialog.vue";

type SessionConversationTurn = ConversationTurn & {
  running: boolean;
  stopped: boolean;
  showActivity: boolean;
};

const page = usePage();

const props = defineProps<{
  projects: AgentProject[];
  preferredModels: PreferredModel[];
  modes: AgentMode[];
}>();

// region --- Agent ------------------------------------------------------------------------------------------------------------------------
const agentCard = ref<InstanceType<typeof Card> | null>(null);
const pickerOpen = ref(false);
// endregion

// region --- Session ------------------------------------------------------------------------------------------------------------------------
const session = useInertiaPlus({
  selectedProject: null as AgentProject | null,
  selectedConversation: null as (AgentConversation & Partial<ConversationData>) | null,
  expandedActivity: {} as Record<string, boolean>,
  working: false,
  loadingConversation: false,
  currentTime: useTimestamp({ interval: 1000 }),

  formatElapsedTime(startedAt: number, endedAt: number | null): string {
    const seconds = Math.max(
      0,
      Math.floor(((endedAt ?? this.currentTime) - startedAt) / 1000),
    );
    const minutes = Math.floor(seconds / 60);

    return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
  },

  get hasRunningTurn(): boolean {
    return this.conversationTurns.some(function (turn) {
      return turn.running;
    });
  },

  get conversationTurns(): SessionConversationTurn[] {
    return (this.selectedConversation?.data?.turns ?? []).map(function (turn: ConversationTurn) {
      return {
        ...turn,
        running: turn.status === "running",
        stopped: turn.status === "stopped",
        showActivity: turn.status === "running" || turn.activity.length > 0,
      };
    });
  },

  get latestConversationTurnId(): string | undefined {
    return this.conversationTurns.at(-1)?.id;
  },

  setProject(projectId: string): void {
    const project = props.projects.find(function (project) {
      return project.id === projectId;
    });

    if (!project) return;

    this.selectedProject = project;
    this.selectedConversation = null;
  },

  setConversation(conversationId: string): void {
    const conversation = this.selectedConversation?.id === conversationId
      ? this.selectedConversation
      : this.selectedProject?.conversations.find(function (conversation) {
          return conversation.id === conversationId;
        });

    if (!conversation) return;

    this.selectedConversation = conversation;

  },
})

// endregion

// region --- Composer ------------------------------------------------------------------------------------------------------------------
const composer = useInertiaPlus({
  selectedMode: "build",
  selectedModel: props.preferredModels[0],
  selectedVariant: null as string | null,

  // Models
  setModel(value: AcceptableValue): void {
    const model = props.preferredModels.find(function (model) {
      return model.id === value && model.metadata?.enabled === true;
    });

    if (!model) return;

    this.selectedModel = model;
    this.selectedVariant = null;
  },

  // Variants
  setVariant(value: AcceptableValue): void {
    if (value === "__automatic__") {
      this.selectedVariant = null;
      return;
    }

    if (typeof value !== "string") return;
    if (!this.selectedModel?.metadata?.variants?.includes(value)) return;

    this.selectedVariant = value;
  },

  // Message
  message: useInertiaPlus({
    clipboard: useClipboard({ legacy: true }),
    copiedMessageId: null as string | null,

    async copy(message: ConversationMessage): Promise<void> {
      await this.clipboard.copy(message.text);
      this.copiedMessageId = message.id;
    },

    form: useHttp({
      id: "",
      projectId: null as string | null,
      conversationId: null as string | null,
      text: "",
      mode: "",
      model: {
        id: "",
        providerID: "",
        variant: null as string | null,
      },
      files: [] as File[],
    }),

    canSend(): boolean {
      return false;
    },

    send(): void {
      this.form.setError("text", "Message sending is not connected yet.");
    },

  }),
});


// endregion

// region --- Dropzone -----------------------------------------------------------------------------------------------------------------
const dropzone = useInertiaPlus({
  engine: shallowRef<DropzoneEngine>(),
  state: shallowRef<DropzoneState>(),

  initialize() {
    const element = agentCard.value?.element;
    if (!element) return;

    const config = page.props.config.agent.composer.attachmentsAllowedExtensions;

    dropzone.engine = createDropzone(element, {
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
      disabled: false,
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
  },
});

watch(() => composer.message.form.processing, (processing) => {
  dropzone.engine?.setDisabled(processing);
});

onMounted(async function () {
  await nextTick();
  dropzone.initialize();
});

onUnmounted(function () {
  dropzone.engine?.destroy();
  dropzone.engine = undefined;
});

// endregion


</script>

<template>
  <Card ref="agentCard" class="relative isolate h-full min-w-0 flex-1 overflow-hidden pt-0 noise-texture-none bg-surface border border-border rounded-2xl shadow-popover!">
    <CardHeader>
      <Button type="button" variant="ghost" size="default" @click="pickerOpen = true">
        <span class="truncate">{{ session.selectedProject?.name ?? "Select project" }}</span>
        <ChevronRight v-if="session.selectedProject" class="size-3 shrink-0" />
        <span v-if="session.selectedProject" class="truncate text-muted-foreground">
          {{ session.selectedConversation ? session.selectedConversation.title || "Untitled conversation" : "New conversation" }}
        </span>
      </Button>
    </CardHeader>

    <!-- Conversation -->
    <CardContent class="contents">
      <section class="relative min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto [overflow-anchor:none]">

        <!-- What should we work on? -->
        <Empty v-if="!session.selectedConversation || (!session.loadingConversation && !session.conversationTurns.length)" class="h-full">
          <EmptyHeader>
            <EmptyTitle>What should we work on?</EmptyTitle>
          </EmptyHeader>
        </Empty>

        <!-- Messages -->
        <Transition enter-active-class="transition-opacity duration-200 ease-out" enter-from-class="opacity-0" enter-to-class="opacity-100" leave-active-class="hidden">
          <div v-if="session.selectedConversation" class="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-2 px-6 py-8">

            <div v-if="session.loadingConversation && !session.conversationTurns.length" class="flex justify-center p-6">
              <Spinner class="size-5" />
            </div>

            <!-- Conversation Turns -->
            <MessageGroup v-for="turn in session.conversationTurns" :key="turn.id" class="contents">

              <!-- User Message -->
              <Message v-if="turn.user" :data-user-message-id="turn.user.id" align="end">
                <MessageContent class="items-end">

                  <!-- Message -->
                  <Bubble variant="secondary">
                    <BubbleContent>

                      <!-- Attachments -->
                      <Grid v-if="turn.user.files.length" gap="sm" class="py-2 flex max-w-full flex-wrap">
                        <GridItem v-for="(file, index) in turn.user.files" :key="index" interactive class="w-24 shrink-0">

                          <!-- Attachment Preview -->
                          <GridItemContent aspect="square" class="flex items-center justify-center">
                            <img
                                v-if="file.mime.startsWith('image/')"
                                :src="file.url"
                                :alt="file.name ?? 'Attachment'"
                                class="size-full object-cover"
                                loading="lazy"/>
                            <video
                                v-else-if="file.mime.startsWith('video/')"
                                :src="file.url"
                                class="size-full object-cover"
                                autoplay muted loop playsinline/>
                            <FileIcon v-else class="size-6 text-foreground-muted"/>
                          </GridItemContent>

                          <!-- Attachment Name -->
                          <GridItemLabel :name="file.name ?? 'Attachment'"/>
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
                            { 'opacity-0 group-hover/message:opacity-100': turn.id !== session.latestConversationTurnId },
                          ]">

                        <!-- Started At -->
                        <time class="pr-2 text-xs tracking-widest">
                          {{ turn.startedAtFormatted }}
                        </time>

                        <!-- Copy Message -->
                        <Button v-if="turn.user.text" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" @click="composer.message.copy(turn.user)">
                          <Check
                              v-if="composer.message.clipboard.copied && composer.message.copiedMessageId === turn.user.id"/>
                          <Copy
                              v-if="!composer.message.clipboard.copied || composer.message.copiedMessageId !== turn.user.id"/>
                        </Button>

                        <!-- Edit Message -->
                        <Button v-if="turn.id === session.latestConversationTurnId" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" disabled>
                          <Pencil/>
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
                      <Collapsible v-model:open="session.expandedActivity[turn.id]" class="group/work">

                        <CollapsibleTrigger class="flex min-w-0 cursor-pointer items-center gap-1 py-1 text-xs text-foreground-subtle">

                          <!-- Working indicator -->
                          <Spinner v-if="turn.running" class="size-3"/>
                          <span v-if="turn.running">Working for {{ session.formatElapsedTime(turn.startedAt, session.currentTime) }}</span>
                          <span v-if="turn.stopped">Stopped after {{ session.formatElapsedTime(turn.startedAt, turn.endedAt) }}</span>
                          <span v-if="!turn.running && !turn.stopped">Worked for {{ session.formatElapsedTime(turn.startedAt, turn.endedAt) }}</span>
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
                                <Spinner v-if="turn.running && (activity.status === 'pending' || activity.status === 'running')" class="size-3"/>

                                <!-- Collapsible Chevron -->
                                <ChevronRight
                                    v-if="
                                      !turn.running ||
                                      (activity.status !== 'pending' && activity.status !== 'running')
                                    "
                                    class="size-3 shrink-0 transition-transform group-data-[state=open]/activity:rotate-90"/>

                                <!-- Activity Label -->
                                <span>{{ activity.label }}</span>

                                <!-- Activity Status -->
                                <span v-if="activity.status === 'failed'" class="text-destructive">Failed</span>
                                <span v-if="activity.status === 'stopped'" class="text-foreground-subtle">Stopped</span>
                              </CollapsibleTrigger>

                              <CollapsibleContent class="pb-2 pl-5 text-foreground-subtle">

                                <!-- Activity Text -->
                                <p v-if="activity.text" class="whitespace-pre-wrap">{{ activity.text }}</p>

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
                      <Separator/>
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
                            { 'opacity-0 group-hover/message:opacity-100': turn.id !== session.latestConversationTurnId },
                          ]">

                        <!-- Copy Message -->
                        <Button v-if="turn.result.text" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" @click="composer.message.copy(turn.result)">
                          <Check v-if="composer.message.clipboard.copied && composer.message.copiedMessageId === turn.result.id"/>
                          <Copy v-if="!composer.message.clipboard.copied || composer.message.copiedMessageId !== turn.result.id"/>
                        </Button>

                        <!-- Retry Message -->
                        <Button v-if="turn.user && turn.id === session.latestConversationTurnId" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" disabled>
                          <RotateCcw/>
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

            <!-- Working Indicator -->
            <div v-if="session.working && !session.hasRunningTurn" class="flex items-center gap-2 text-xs text-foreground-subtle">
              <Spinner class="size-3"/>
              <span>Working</span>
            </div>
          </div>
        </Transition>

      </section>
    </CardContent>

    <!-- Composer -->
    <CardFooter class="contents bg-transparent">
      <div class="absolute inset-x-0 bottom-4 px-4">
        <div class="mx-auto w-full max-w-3xl">

          <!-- Message composer -->
          <InputGroup class="h-auto flex-col rounded-2xl">

            <!-- Attachments -->
            <InputGroupAddon v-if="dropzone.state?.count" align="block-start">
              <Grid>
                <GridItem v-for="entry in dropzone.state.files" :key="`${entry.file.name}:${entry.file.size}:${entry.file.lastModified}`">
                  <GridItemContent :mime-type="entry.file.type" :thumbnail-url="entry.thumbnail" :animated-thumbnail-url="entry.videoPreview" :alt="entry.file.name"/>

                  <!-- Attachment Name -->
                  <GridItemLabel :name="entry.file.name"/>

                  <GridItemAction>

                    <!-- Remove Attachment -->
                    <GridItemActionRemove :disabled="dropzone.state?.disabled" @click.stop="dropzone.engine?.removeFile(entry.file)"/>
                  </GridItemAction>
                </GridItem>
              </Grid>
            </InputGroupAddon>

            <!-- Textarea -->
            <InputGroupTextarea
                v-model="composer.message.form.text"
                :disabled="composer.message.form.processing"
                placeholder="Type here..."
                class="max-h-64 min-h-18 rounded-2xl p-5 text-sm"
            />

            <InputGroupAddon align="block-end" class="min-w-0 justify-between gap-2 px-3 pb-3 flex-nowrap">

              <!-- Attach Files -->
              <Button type="button" variant="ghost" size="icon-sm" :disabled="!dropzone.engine || dropzone.state?.disabled" @click="dropzone.engine?.openFilePicker()">
                <Paperclip/>
              </Button>

              <div class="contents">

                <!-- Select mode -->
                <Select v-if="modes.length" v-model="composer.selectedMode">
                  <SelectTrigger size="sm">
                    <SelectValue placeholder="Mode"/>
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem v-for="mode in modes" :key="mode.id" :value="mode.id">
                      <span>{{ mode.name }}</span>
                    </SelectItem>
                  </SelectContent>
                </Select>

                <!-- Select Model -->
                <Select
                    :model-value="composer.selectedModel?.id ?? ''"
                    :disabled="!props.preferredModels.length"
                    @update:model-value="composer.setModel($event)">
                  <SelectTrigger size="sm" class="min-w-0 max-w-40 border-transparent bg-transparent font-normal shadow-none">
                    <SelectValue :placeholder="preferredModels.length ? 'Select model' : 'No preferred models'"/>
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
                    :model-value="composer.selectedVariant ?? '__automatic__'"
                    @update:model-value="composer.setVariant($event)">
                  <SelectTrigger
                      size="sm"
                      class="border-transparent bg-transparent font-normal text-foreground-muted shadow-none">
                    <SelectValue placeholder="Auto"/>
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="__automatic__">Auto</SelectItem>
                    <SelectItem
                        v-for="(variant, index) in composer.selectedModel?.metadata?.variants"
                        :key="variant"
                        :value="variant">
                      {{ composer.selectedModel?.metadata?.variantsFormatted?.[index] ?? variant }}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <!-- Send message -->
              <div class="flex items-center gap-1 ml-auto">

                <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    :disabled="!composer.message.canSend()"
                    @click="composer.message.send()"
                >
                  <ArrowUp/>
                </Button>
              </div>
            </InputGroupAddon>
          </InputGroup>
          <FieldError :errors="Object.values(composer.message.form.errors)" />
        </div>
      </div>
    </CardFooter>

    <ProjectAndConversationPickerDialog
        v-model:open="pickerOpen"
        v-model:project="session.selectedProject"
        v-model:conversation="session.selectedConversation"
        :projects="props.projects"
        @select-conversation="session.setConversation"
    />
  </Card>
</template>
