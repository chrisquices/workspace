<script setup lang="ts">

// region --- Imports --------------------------------------------------------------------------------------------------
import { Link, usePoll } from '@inertiajs/vue3';
import {
    Bot,
    Check,
    ChevronRight,
    ChevronsUpDown,
    Copy,
    FolderOpen,
    Pencil,
    RotateCcw,
    Search,
} from '@lucide/vue';
import { useClipboard } from '@vueuse/core';
import {
    useInertiaPlus,
    useInertiaPlusForm,
} from 'workspace-packages/inertia-plus';
import { Bubble, BubbleContent } from 'workspace-packages/ui/bubble';
import { Button } from 'workspace-packages/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
} from 'workspace-packages/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from 'workspace-packages/ui/collapsible';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from 'workspace-packages/ui/empty';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
} from 'workspace-packages/ui/input-group';
import {
    Message,
    MessageContent,
    MessageGroup,
} from 'workspace-packages/ui/message';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from 'workspace-packages/ui/popover';
import { ScrollArea } from 'workspace-packages/ui/scroll-area';
import { Separator } from 'workspace-packages/ui/separator';
import {
    Sidebar,
    SidebarContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from 'workspace-packages/ui/sidebar';
import { Spinner } from 'workspace-packages/ui/spinner';

import {
    computed,
    nextTick,
    onActivated,
    onBeforeUnmount,
    onDeactivated,
    onMounted,
    ref,
    watch,
} from 'vue';
import * as CodeController from '@/actions/App/Http/Controllers/CodeController';
import Composer from '@/components/Composer.vue';
import Header from '@/components/Header.vue';
import HeaderIcon from '@/components/HeaderIcon.vue';
import type {
    OpenCodeConversation,
    OpenCodeProject,
    PreferredModel,
} from '@/types/opencode';

// endregion

// region --- Types And Props ------------------------------------------------------------------------------------------
interface ConversationMessage {
    id: string;
    text: string;
    files: unknown[];
}

interface ConversationActivity {
    id: string;
    label: string;
    status: 'pending' | 'running' | 'completed' | 'stopped' | 'failed';
    text: string;
    details: string;
}

export interface ConversationTurn {
    id: string;
    status: 'running' | 'completed' | 'stopped' | 'failed';
    startedAt: number;
    startedAtFormatted: string;
    endedAt: number | null;
    endedAtFormatted: string | null;
    user: ConversationMessage | null;
    activity: ConversationActivity[];
    result: ConversationMessage | null;
}

const props = defineProps<{
    projects: OpenCodeProject[];
    preferredModels: PreferredModel[];
    conversation: { data: { turns: ConversationTurn[] } } | null;
    activeProjectId: string | null;
    activeConversationId: string | null;
}>();

// endregion

// region --- Project And Conversation Picker --------------------------------------------------------------------------
const picker = useInertiaPlus({
    open: false,
    search: '',
    selectedProjectId: null as string | null,

    get activeProject(): OpenCodeProject | undefined {
        return props.projects.find(
            (project) => project.id === props.activeProjectId,
        );
    },

    get triggerProject(): OpenCodeProject | undefined {
        if (!props.activeConversationId) {
            return (
                props.projects.find(
                    (project) => project.id === this.selectedProjectId,
                ) ?? props.projects[0]
            );
        }

        return this.activeProject ?? props.projects[0];
    },

    get activeConversation(): OpenCodeConversation | undefined {
        return this.activeProject?.conversations.find(
            (conversation) => conversation.id === props.activeConversationId,
        );
    },

    get selectedProject(): OpenCodeProject | undefined {
        return (
            props.projects.find(
                (project) => project.id === this.selectedProjectId,
            ) ?? this.triggerProject
        );
    },

    get conversations(): OpenCodeConversation[] {
        const query = this.search.trim().toLowerCase();

        return (this.selectedProject?.conversations ?? []).filter(
            (conversation) =>
                (conversation.title || 'Untitled conversation')
                    .toLowerCase()
                    .includes(query),
        );
    },

    setOpen(value: boolean): void {
        this.open = value;

        if (!value) return;

        this.selectedProjectId = this.triggerProject?.id ?? null;
        this.search = '';
    },
});

// endregion

// region --- Agent ----------------------------------------------------------------------------------------------------
const composer = ref<InstanceType<typeof Composer>>();
const scrollContainer = ref<HTMLElement>();

const agent = useInertiaPlus({
    active: false,
    contentReady: false,
    now: Date.now(),
    expandedTurns: {} as Record<string, boolean>,
    pendingMessageId: undefined as string | undefined,
    turns: computed(() =>
        (props.conversation?.data.turns ?? []).map((turn) => {
            const running = turn.status === 'running';
            const stopped =
                turn.status === 'stopped' || turn.status === 'failed';

            return {
                ...turn,
                running,
                stopped,
                showActivity: Boolean(
                    turn.user || turn.result || running || stopped,
                ),
            };
        }),
    ),

    get latestTurnId(): string | undefined {
        return this.turns.at(-1)?.id;
    },

    get isWorking(): boolean {
        return (
            Boolean(props.activeConversationId) &&
            (Boolean(this.pendingMessageId) ||
                this.turns.some((turn) => turn.running))
        );
    },

    get isBusy(): boolean {
        return this.isWorking || retryMessageForm.processing;
    },

    get messageActionsDisabled(): boolean {
        return (
            this.isBusy ||
            Boolean(composer.value?.processing || composer.value?.editing)
        );
    },

    messageSent(id: string): void {
        if (!this.turns.some((turn) => turn.user?.id === id)) {
            this.pendingMessageId = id;

            return;
        }

        void scroll.toMessage(id);
    },

    reset(): void {
        this.expandedTurns = {};
        this.pendingMessageId = undefined;
        copyMessage.messageId = undefined;
        scroll.stop();
        scroll.buffer = 0;
        retryMessageForm.resetAndClearErrors();
    },

    async activate(): Promise<void> {
        if (this.active) return;

        this.active = true;
        await nextTick();
        const content = scrollContainer.value;

        if (!this.active || !content) return;

        const top = this.contentReady
            ? scroll.lastTop
            : content.scrollHeight - content.clientHeight;
        content.scrollTo({ top, behavior: 'instant' });
        scroll.lastTop = content.scrollTop;
        this.contentReady = true;
    },

    deactivate(): void {
        this.active = false;
        scroll.stop();
    },
});

// endregion

// region --- Copy Message ---------------------------------------------------------------------------------------------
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

// region --- Retry Message --------------------------------------------------------------------------------------------
const retryMessageForm = useInertiaPlusForm(
    { openable: false, minimumLoading: false },
    {
        id: '',

        beforeSubmit(
            message: ConversationMessage,
        ): { url: string; id: string } | undefined {
            const conversationId = props.activeConversationId;

            if (!conversationId || agent.messageActionsDisabled) return;

            this.id = `msg_${Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
            const url = CodeController.retryMessage({
                conversationId: encodeURIComponent(conversationId),
                messageId: encodeURIComponent(message.id),
            }).url;

            return { url, id: this.id };
        },

        submit(message: ConversationMessage): void {
            if (this.processing) return;

            const request = this.beforeSubmit(message);

            if (!request) return;

            this.post(request.url, {
                showProgress: false,
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => agent.messageSent(request.id),
            });
        },
    },
);

// endregion

// region --- Scrolling ------------------------------------------------------------------------------------------------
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
        const conversationId = props.activeConversationId;
        await nextTick();
        const content = scrollContainer.value;

        if (
            !content ||
            !agent.active ||
            conversationId !== props.activeConversationId
        ) {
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
        const historyHeight =
            content.firstElementChild?.getBoundingClientRect().height ?? 0;

        // Leave enough space below the latest message to align it near the top.
        this.buffer = Math.max(
            0,
            target + content.clientHeight - historyHeight - 32,
        );
        await nextTick();

        if (
            !agent.active ||
            content !== scrollContainer.value ||
            conversationId !== props.activeConversationId
        ) {
            return;
        }

        this.animate(content, target);
    },
});

// endregion

// region --- Conversation Updates -------------------------------------------------------------------------------------
watch(
    () => props.activeConversationId,
    () => agent.reset(),
);

watch(
    () => agent.turns,
    (current, previous = []) => {
        const previousRunning = new Map(
            previous.map((turn) => [turn.id, turn.running]),
        );

        // Preserve manual expansion until a turn starts or stops running.
        agent.expandedTurns = Object.fromEntries(
            current.map((turn) => {
                const unchanged = previousRunning.get(turn.id) === turn.running;
                const expanded = unchanged
                    ? (agent.expandedTurns[turn.id] ?? turn.running)
                    : turn.running;

                return [turn.id, expanded];
            }),
        );

        const pendingId = agent.pendingMessageId;

        if (pendingId && current.some((turn) => turn.user?.id === pendingId)) {
            agent.pendingMessageId = undefined;
            void scroll.toMessage(pendingId);
        }
    },
    { immediate: true },
);

// endregion

// region --- Polling And Lifecycle ------------------------------------------------------------------------------------
const { start: startPolling, stop: stopPolling } = usePoll(
    2000,
    { only: ['conversation'] },
    { autoStart: false, mode: 'rest' },
);

watch(
    () => agent.active && agent.isWorking,
    (working, _, onCleanup) => {
        if (!working) return;

        agent.now = Date.now();
        startPolling();
        const clock = setInterval(() => (agent.now = Date.now()), 1000);

        onCleanup(() => {
            stopPolling();
            clearInterval(clock);
        });
    },
    { flush: 'sync' },
);

onMounted(() => agent.activate());
onActivated(() => agent.activate());
onDeactivated(() => agent.deactivate());
onBeforeUnmount(() => agent.deactivate());

// endregion

// region --- Formatting -----------------------------------------------------------------------------------------------
function elapsed(startedAt: number, endedAt: number | null): string {
    const total = Math.max(
        0,
        Math.floor(((endedAt ?? startedAt) - startedAt) / 1000),
    );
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

    <!-- Agent -->
    <Card class="relative h-full w-full overflow-hidden rounded-2xl pt-0">
        <CardHeader class="contents">
            <CardTitle class="sr-only">Agent</CardTitle>
            <CardAction class="contents">
                <Header>
                    <HeaderIcon>
                        <Bot />
                    </HeaderIcon>

                    <div class="min-w-0 flex-1 text-sm">

                        <!-- Project And Conversation Picker -->
                        <Popover
                            :open="picker.open"
                            @update:open="picker.setOpen($event)">

                            <!-- Project And Conversation -->
                            <PopoverTrigger as-child>
                                <div
                                    type="button"
                                    size="xs"
                                    class="flex w-full items-center gap-2 text-sm">

                                    <!-- Project -->
                                    <span
                                        class="max-w-32 truncate text-foreground-muted">{{
                                            picker.triggerProject?.name ??
                                            'Select project'
                                        }}</span
                                    >

                                    <!-- Slash -->
                                    <span class="text-foreground-subtle">/</span
                                    >

                                    <!-- Conversation -->
                                    <span class="min-w-0 truncate text-left">
                                        {{
                                            activeConversationId
                                                ? picker.activeConversation
                                                      ?.title ||
                                                  'Untitled Conversation'
                                                : 'New Conversation'
                                        }}
                                    </span>
                                    <ChevronsUpDown class="size-3" />
                                </div>
                            </PopoverTrigger>

                            <PopoverContent
                                side="bottom"
                                align="start"
                                :side-offset="8"
                                :collision-padding="12"
                                class="w-[min(48rem,calc(100vw-2rem))] overflow-hidden p-0 [&>[data-slot=card]]:border-0 [&>[data-slot=card]]:p-0 [&>[data-slot=card]>[data-slot=card-content]]:p-0">
                                <div
                                    class="flex h-[min(24rem,calc(100svh-var(--topbar-height)-2rem))] min-h-0 overflow-hidden">

                                    <!-- Projects -->
                                    <Sidebar
                                        size="sm"
                                        collapsible="none"
                                        class="w-2/5 shrink-0 border-r border-sidebar-border sm:w-(--sidebar-width-sm)">
                                        <SidebarHeader
                                            class="shrink-0 border-b border-sidebar-border px-4">
                                            <h2 class="text-sm font-medium">
                                                Projects
                                            </h2>
                                        </SidebarHeader>

                                        <!-- Project list -->
                                        <SidebarContent class="py-2">
                                            <SidebarMenu v-if="projects.length">
                                                <SidebarMenuItem
                                                    v-for="project in projects"
                                                    :key="project.id">
                                                    <SidebarMenuButton
                                                        type="button"
                                                        :is-active="
                                                            project.id ===
                                                            picker
                                                                .selectedProject
                                                                ?.id
                                                        "
                                                        @click="
                                                            picker.selectedProjectId =
                                                                project.id
                                                        ">
                                                        <FolderOpen />
                                                        <span>
                                                            {{ project.name }}
                                                        </span>
                                                    </SidebarMenuButton>
                                                </SidebarMenuItem>
                                            </SidebarMenu>

                                            <!-- No projects -->
                                            <Empty
                                                v-if="!projects.length"
                                                class="mx-2 rounded-sm bg-foreground/5 p-4 md:p-4">
                                                <EmptyHeader class="contents">
                                                    <EmptyTitle class="text-xs text-foreground-muted">No projects</EmptyTitle>
                                                    <EmptyDescription class="sr-only">Add a project to start a conversation.</EmptyDescription>
                                                </EmptyHeader>
                                            </Empty>
                                        </SidebarContent>
                                    </Sidebar>

                                    <!-- Conversations -->
                                    <div
                                        class="flex min-h-0 min-w-0 flex-1 flex-col">
                                        <div
                                            class="flex h-heading-height shrink-0 items-center border-b border-border px-3">

                                            <!-- Search conversations -->
                                            <InputGroup class="min-w-0 flex-1">
                                                <InputGroupAddon>
                                                    <Search />
                                                </InputGroupAddon>

                                                <InputGroupInput v-model="picker.search" type="search" placeholder="Search conversations…" />
                                            </InputGroup>
                                        </div>

                                        <!-- Scrollable conversations -->
                                        <ScrollArea
                                            v-if="picker.conversations.length"
                                            class="min-h-0 flex-1 py-2">
                                            <SidebarMenu>
                                                <SidebarMenuItem
                                                    v-for="conversation in picker.conversations"
                                                    :key="conversation.id">
                                                    <SidebarMenuButton
                                                        as-child
                                                        :is-active="
                                                            conversation.id ===
                                                            activeConversationId
                                                        ">
                                                        <Link
                                                            :href="
                                                                CodeController.index(
                                                                    conversation.id,
                                                                )
                                                            "
                                                            @click="
                                                                picker.open = false
                                                            ">
                                                            <span>
                                                                {{
                                                                    conversation.title ||
                                                                    'Untitled conversation'
                                                                }}
                                                            </span>
                                                        </Link>
                                                    </SidebarMenuButton>
                                                </SidebarMenuItem>
                                            </SidebarMenu>
                                        </ScrollArea>

                                        <!-- Choose another project or search to find a conversation. -->
                                        <Empty
                                            v-if="!picker.conversations.length"
                                            class="m-2 rounded-sm bg-foreground/5 p-4 md:p-4">
                                            <EmptyHeader class="contents">
                                                <EmptyTitle class="text-xs text-foreground-muted">{{ picker.search.trim() ? 'No matching conversations' : 'No conversations' }}</EmptyTitle>
                                                <EmptyDescription class="sr-only">Choose another project or search to find a conversation.</EmptyDescription>
                                            </EmptyHeader>
                                        </Empty>
                                    </div>
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>
                </Header>
            </CardAction>
        </CardHeader>

        <!-- Conversation -->
        <CardContent class="contents">
            <section
                ref="scrollContainer"
                data-slot="agent-content"
                :class="['min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto [overflow-anchor:none]', { invisible: !agent.contentReady }]"
                @scroll="scroll.onScroll($event)"
                @wheel.passive="scroll.stop()"
                @touchstart.passive="scroll.stop()"
                @pointerdown="scroll.stop()"
                @keydown="scroll.stop()">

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
                    <MessageGroup
                        v-for="turn in agent.turns"
                        :key="turn.id"
                        class="contents">

                        <!-- User Message -->
                        <Message
                            v-if="turn.user"
                            :data-user-message-id="turn.user.id"
                            align="end">
                            <MessageContent class="items-end">

                                <!-- Message -->
                                <Bubble variant="secondary">
                                    <BubbleContent>

                                        <!-- Text -->
                                        <p v-if="turn.user.text">
                                            {{ turn.user.text }}
                                        </p>

                                        <!-- Files/Attachments

                    <p v-for="(file, index) in turn.user.files" :key="index" class="mt-2 text-xs text-foreground-muted">
                      {{ file.name ?? (file.source.type === 'uri' ? file.source.uri : file.mime) }}
                    </p>
                    -->
                                    </BubbleContent>
                                </Bubble>

                                <!-- Timestamp & Actions -->
                                <Bubble variant="link" class="contents">
                                    <BubbleContent
                                        as-child
                                        class="w-auto max-w-full overflow-visible rounded-none border-0 bg-transparent p-0 text-[length:inherit]! leading-[inherit]! text-foreground-subtle!">
                                        <div
                                            :class="[
                                                'flex items-center text-foreground-subtle transition-opacity',
                                                {
                                                'opacity-0 group-hover/message:opacity-100':
                                                    turn.id !==
                                                    agent.latestTurnId,
                                            },
                                            ]">

                                            <!-- Started At -->
                                            <time
                                                class="pr-2 text-xs tracking-widest">{{
                                                    turn.startedAtFormatted
                                                }}</time
                                            >

                                            <!-- Copy Message -->
                                            <Button
                                                v-if="turn.user.text"
                                                type="button"
                                                variant="ghost"
                                                size="icon-xs"
                                                class="text-inherit hover:text-inherit"
                                                @click="
                                                    copyMessage.submit(
                                                        turn.user,
                                                    )
                                                ">
                                                <Check
                                                    v-if="
                                                        copyMessage.copied &&
                                                        copyMessage.messageId ===
                                                            turn.user.id
                                                    " />
                                                <Copy
                                                    v-if="
                                                        !copyMessage.copied ||
                                                        copyMessage.messageId !==
                                                            turn.user.id
                                                    " />
                                            </Button>

                                            <!-- Edit Message -->
                                            <Button
                                                v-if="
                                                    turn.id ===
                                                    agent.latestTurnId
                                                "
                                                type="button"
                                                variant="ghost"
                                                size="icon-xs"
                                                class="text-inherit hover:text-inherit"
                                                :disabled="
                                                    agent.messageActionsDisabled
                                                "
                                                @click="
                                                    composer?.editMessage(
                                                        turn.user,
                                                    )
                                                ">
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
                                <Bubble
                                    v-if="turn.showActivity"
                                    variant="link"
                                    class="contents">
                                    <BubbleContent
                                        class="w-full max-w-none overflow-visible rounded-none border-0 bg-transparent p-0 text-[length:inherit]! leading-[inherit]! text-inherit!">

                                        <!-- Turn activity details -->
                                        <Collapsible v-model:open=" agent.expandedTurns[turn.id] " class="group/work">

                                            <!-- Turn Status -->
                                            <CollapsibleTrigger
                                                class="mb-1 flex w-full cursor-pointer items-center gap-1 py-1 text-xs text-foreground-subtle">

                                                <!-- Working indicator -->
                                                <Spinner v-if="turn.running" class="size-3" />
                                                <span v-if="turn.running">Working for
                                                    {{
                                                        elapsed(
                                                            turn.startedAt,
                                                            agent.now,
                                                        )
                                                    }}</span
                                                >
                                                <span v-if="turn.stopped">Stopped after
                                                    {{
                                                        elapsed(
                                                            turn.startedAt,
                                                            turn.endedAt,
                                                        )
                                                    }}</span
                                                >
                                                <span
                                                    v-if="
                                                        !turn.running &&
                                                        !turn.stopped
                                                    ">Worked for
                                                    {{
                                                        elapsed(
                                                            turn.startedAt,
                                                            turn.endedAt,
                                                        )
                                                    }}</span
                                                >
                                            </CollapsibleTrigger>

                                            <!-- Activity Log -->
                                            <CollapsibleContent>
                                                <div
                                                    class="mt-2 mb-4 space-y-2 text-sm">
                                                    <p
                                                        v-if="
                                                            !turn.running &&
                                                            !turn.activity
                                                                .length
                                                        "
                                                        class="text-foreground-muted">
                                                        No activity recorded
                                                    </p>

                                                    <!-- Activity details -->
                                                    <Collapsible v-for="activity in turn.activity" :key="activity.id" class="group/activity min-w-0 space-y-2">
                                                        <CollapsibleTrigger
                                                            class="flex cursor-pointer items-center gap-2 text-left text-foreground-muted">

                                                            <!-- Pending / Running Indicator -->
                                                            <Spinner v-if=" turn.running && (activity.status === 'pending' || activity.status === 'running') " class="size-3" />

                                                            <!-- Collapsible Chevron -->
                                                            <ChevronRight
                                                                v-if="
                                                                    !turn.running ||
                                                                    (activity.status !==
                                                                        'pending' &&
                                                                        activity.status !==
                                                                            'running')
                                                                "
                                                                class="size-3 shrink-0 transition-transform group-data-[state=open]/activity:rotate-90" />

                                                            <!-- Activity Label -->
                                                            <span>{{
                                                                activity.label
                                                            }}</span>

                                                            <!-- Activity Status -->
                                                            <span
                                                                v-if="
                                                                    activity.status ===
                                                                    'failed'
                                                                "
                                                                class="text-destructive">Failed</span
                                                            >
                                                            <span
                                                                v-if="
                                                                    activity.status ===
                                                                    'stopped'
                                                                "
                                                                class="text-foreground-subtle">Stopped</span
                                                            >
                                                        </CollapsibleTrigger>

                                                        <CollapsibleContent
                                                            class="pb-2 pl-5 text-foreground-subtle">

                                                            <!-- Activity Text -->
                                                            <p
                                                                v-if="
                                                                    activity.text
                                                                "
                                                                :class="[
                                                                    'whitespace-pre-wrap',
                                                                    {
                                                                    'text-destructive':
                                                                        activity.status ===
                                                                        'failed',
                                                                },
                                                                ]">
                                                                {{
                                                                    activity.text
                                                                }}
                                                            </p>

                                                            <!-- Activity Details -->
                                                            <pre
                                                                v-if="
                                                                    activity.details
                                                                "
                                                                class="max-h-96 overflow-auto rounded-lg bg-surface p-4 wrap-break-word whitespace-pre-wrap">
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
                                <Bubble
                                    v-if="turn.result"
                                    variant="link"
                                    class="contents">
                                    <BubbleContent
                                        class="w-full max-w-none space-y-4 overflow-visible rounded-none border-0 bg-transparent p-0 text-[length:inherit]! leading-[inherit]! text-inherit!">
                                        <p
                                            v-if="turn.result.text"
                                            class="whitespace-pre-wrap">
                                            {{ turn.result.text }}
                                        </p>
                                    </BubbleContent>
                                </Bubble>

                                <!-- Timestamps & Actions -->
                                <Bubble
                                    v-if="
                                        !turn.running &&
                                        turn.result &&
                                        turn.endedAt !== null
                                    "
                                    variant="link"
                                    class="contents">
                                    <BubbleContent
                                        as-child
                                        class="w-auto max-w-full overflow-visible rounded-none border-0 bg-transparent p-0 text-[length:inherit]! leading-[inherit]! text-foreground-subtle!">
                                        <div
                                            :class="[
                                                'flex items-center text-foreground-subtle transition-opacity',
                                                {
                                                'opacity-0 group-hover/message:opacity-100':
                                                    turn.id !==
                                                    agent.latestTurnId,
                                            },
                                            ]">

                                            <!-- Copy Message -->
                                            <Button
                                                v-if="turn.result.text"
                                                type="button"
                                                variant="ghost"
                                                size="icon-xs"
                                                class="text-inherit hover:text-inherit"
                                                @click="
                                                    copyMessage.submit(
                                                        turn.result,
                                                    )
                                                ">
                                                <Check
                                                    v-if="
                                                        copyMessage.copied &&
                                                        copyMessage.messageId ===
                                                            turn.result.id
                                                    " />
                                                <Copy
                                                    v-if="
                                                        !copyMessage.copied ||
                                                        copyMessage.messageId !==
                                                            turn.result.id
                                                    " />
                                            </Button>

                                            <!-- Retry Message -->
                                            <Button
                                                v-if="
                                                    turn.user &&
                                                    turn.id ===
                                                        agent.latestTurnId
                                                "
                                                type="button"
                                                variant="ghost"
                                                size="icon-xs"
                                                class="text-inherit hover:text-inherit"
                                                :disabled="
                                                    agent.messageActionsDisabled
                                                "
                                                @click="
                                                    retryMessageForm.submit(
                                                        turn.user,
                                                    )
                                                ">
                                                <RotateCcw />
                                            </Button>

                                            <!-- Ended At -->
                                            <time
                                                class="pl-2 text-xs tracking-widest">{{
                                                    turn.endedAtFormatted
                                                }}</time
                                            >
                                        </div>
                                    </BubbleContent>
                                </Bubble>
                            </MessageContent>
                        </Message>
                    </MessageGroup>
                </div>

                <!-- Scroll Buffer -->
                <div
                    v-if="activeConversationId"
                    :style="{ height: `${scroll.buffer + 128}px` }" />
            </section>
        </CardContent>

        <!-- Composer -->
        <CardFooter class="contents">
            <div class="absolute inset-x-0 bottom-4 px-4">
                <div class="mx-auto w-full max-w-3xl">

                    <!--        &lt;!&ndash; Stacked Comments &ndash;&gt;-->

                    <!--        <div class="mb-0.25 flex max-h-128 flex-col gap-1 overflow-y-auto overscroll-contain rounded-t-xl bg-surface px-2 pb-1">-->

                    <!--          <div v-for="comment in placeholderComments" :key="comment.id" class="flex shrink-0 items-center gap-3 rounded-lg border border-border bg-background p-3 shadow-sm last:pb-5">-->

                    <!--            <div class="flex size-10 shrink-0 items-center justify-center rounded-sm bg-accent/5">-->

                    <!--              <Sparkles class="size-4 text-accent"/>-->

                    <!--            </div>-->

                    <!--            <div class="min-w-0 flex-1">-->

                    <!--              <TruncateMiddle class="block text-sm font-medium text-foreground">--> <!--                {{ comment.file }} L{{ comment.rangeLoc.startLine }} - L{{ comment.rangeLoc.endLine }} /{{ comment.path }}--> <!--              </TruncateMiddle>-->

                    <!--              <p class="mt-1 truncate text-sm text-foreground-muted" :title="comment.comment">{{ comment.comment }}</p>-->

                    <!--            </div>-->

                    <!--          </div>-->

                    <!--        </div>-->

                    <Composer
                        ref="composer"
                        mode="reply"
                        :conversation-id="activeConversationId"
                        :project-id="picker.triggerProject?.id"
                        :key="activeConversationId ?? 'new'"
                        :preferred-models="preferredModels"
                        :busy="agent.isBusy"
                        @sent="agent.messageSent($event)" />
                </div>
            </div>
        </CardFooter>
    </Card>
</template>
