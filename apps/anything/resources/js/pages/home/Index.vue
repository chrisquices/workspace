<script setup lang="ts">

import {Message, MessageContent, MessageGroup} from "workspace-packages/ui/message";
import {Grid, GridItem, GridItemAction, GridItemActionRemove, GridItemContent, GridItemLabel} from "workspace-packages/ui/grid";
import {ArrowUp, Paperclip, Upload, Check, ChevronRight, Copy, File as FileIcon, FolderOpen, MessageSquare, Pencil, RotateCcw, Plus, Search, Square, X} from "@lucide/vue";
import {Empty, EmptyHeader, EmptyTitle} from "workspace-packages/ui/empty";
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from "workspace-packages/ui/select";
import {Separator} from "workspace-packages/ui/separator";
import {InputGroup, InputGroupAddon, InputGroupTextarea} from "workspace-packages/ui/input-group";
import {Bubble, BubbleContent} from "workspace-packages/ui/bubble";
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from "workspace-packages/ui/collapsible";
import {Card, CardContent, CardFooter, CardHeader} from "workspace-packages/ui/card";
import {Button} from "workspace-packages/ui/button";
import {Spinner} from "workspace-packages/ui/spinner";
import {useInertiaPlus, useInertiaPlusForm} from "workspace-packages/inertia-plus";
import {useHttp, usePage} from "@inertiajs/vue3";
import {computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, onUnmounted, ref, shallowRef, watch} from "vue";
import type {DropzoneEngine, DropzoneState} from "workspace-packages/ui-interactions/dropzone";
import {createDropzone} from "workspace-packages/ui-interactions/dropzone";

export type Mode = { id: string; name: string; description: string };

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

export type Project = {
    id: string;
    name: string;
    canonical: string;
    conversations: Conversation[];
};

export type Conversation = {
    id: string;
    title?: string;
    outcome?: string | null;
    updatedAt?: number | null;
};

const page = usePage();
const props = defineProps<{
    projects: Project[];
    preferredModels: PreferredModel[];
    modes: Mode[];
}>();

// region --- Agent ------------------------------------------------------------------------------------------------------------------------
const agentElement = ref<InstanceType<typeof Card> | null>(null);

const agent = useInertiaPlus({
    isConnected: false,
})
// endregion

// region --- Projects ------------------------------------------------------------------------------------------------------------------------
const project = useInertiaPlus({
    selectedProject: null,
})
// endregion

// region --- Conversations ------------------------------------------------------------------------------------------------------------------------
const conversation = useInertiaPlus({
    selectedConversation: null, // previously agent.conversation
    turns: [],

    async setConversation(conversationId: string) {
        // Selects a conversation, updating selectedConversation
    },

})
// endregion

// region --- Composer ------------------------------------------------------------------------------------------------------------------
const composer = useInertiaPlus({
    selectedMode: "build",
    selectedModel: props.preferredModels[0],
    selectedVariant: null,

    // Models (Like Luna, Sol, Astra, Fable, Mythos, etc).
    setModel(modelId): void {
        // Selects a model, updating selectedModel
    },

    // Variants (low, medium, high, xhigh, max, etc)
    selectVariant(variantId): void {
        // Selects a variant, updating selectedVariant
    },

    // Message (The text inside the composer's textarea)
    message: useInertiaPlus({
        text: "",

        async send(): Promise<void> {
            // sends the message
        },

    }),
});

// endregion

// region --- Dropzone -----------------------------------------------------------------------------------------------------------------
const dropzone = useInertiaPlus({
    engine: shallowRef<DropzoneEngine>(),
    state: shallowRef<DropzoneState>(),

    initialize() {
        const element = agentElement.value?.element;
        if (!element) return;

        const config = page.props.config.composer.code.attachmentsAllowedExtensions;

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
            },
        });
        dropzone.state = dropzone.engine.getState();
    },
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
    <Card ref="agentElement" class="relative h-full min-w-0 flex-1 overflow-hidden pt-0 noise-texture-none bg-surface border border-border rounded-2xl shadow-popover!">
        <CardHeader>
            <Button type="button" variant="ghost" size="default">
                <span class="truncate">{{ project.selectedProject?.name ?? 'No Project Selected' }}</span>
            </Button>
        </CardHeader>

        <!-- Conversation -->
        <CardContent class="contents">
            <section class="relative min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto [overflow-anchor:none]">

                <!-- What should we work on? -->
                <Empty v-if="!project.selectedProject && !conversation.selectedConversation" class="h-full">
                    <EmptyHeader>
                        <EmptyTitle>What should we work on?</EmptyTitle>
                    </EmptyHeader>
                </Empty>

                <!-- Messages -->
                <Transition enter-active-class="transition-opacity duration-200 ease-out" enter-from-class="opacity-0" enter-to-class="opacity-100" leave-active-class="hidden">
                    <div v-if="conversation.selectedConversation" class="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-2 px-6 py-8">

                        <!-- Conversation Turns -->
                        <MessageGroup v-for="turn in conversation.turns" :key="turn.id" class="contents">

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
                                                    { 'opacity-0 group-hover/message:opacity-100': turn.id !== agent.latestTurnId },
                                                ]">

                                                <!-- Started At -->
                                                <time class="pr-2 text-xs tracking-widest">
                                                    {{ turn.startedAtFormatted }}
                                                </time>

                                                <!-- Copy Message -->
                                                <Button v-if="turn.user.text" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" @click="messages.copy(turn.user)">
                                                    <Check
                                                        v-if="composer.clipboard.copied && composer.copiedMessageId === turn.user.id"/>
                                                    <Copy
                                                        v-if="!composer.clipboard.copied || composer.copiedMessageId !== turn.user.id"/>
                                                </Button>

                                                <!-- Edit Message -->
                                                <Button v-if="turn.id === agent.latestTurnId" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" :disabled="agent.working || conversationRequest.processing"
                                                        @click="composer.editMessage(turn.user)">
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
                                            <Collapsible v-model:open="agent.expandedActivity[turn.id]" class="group/work">

                                                <CollapsibleTrigger class="flex min-w-0 cursor-pointer items-center gap-1 py-1 text-xs text-foreground-subtle">

                                                    <!-- Working indicator -->
                                                    <Spinner v-if="turn.running" class="size-3"/>
                                                    <span v-if="turn.running">Working for {{ agent.formatElapsedTime(turn.startedAt, agent.currentTime) }}</span>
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
                                                                <Spinner v-if="turn.running && (activity.status === 'pending' || activity.status === 'running')" class="size-3"/>

                                                                <!-- Collapsible Chevron -->
                                                                <ChevronRight
                                                                    v-if="!turn.running || (activity.status !== 'pending' && activity.status !== 'running')"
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
                                                    { 'opacity-0 group-hover/message:opacity-100': turn.id !== agent.latestTurnId },
                                                  ]">

                                                <!-- Copy Message -->
                                                <Button v-if="turn.result.text" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" @click="messages.copy(turn.result)">
                                                    <Check v-if="composer.clipboard.copied && composer.copiedMessageId === turn.result.id"/>
                                                    <Copy v-if="!composer.clipboard.copied || composer.copiedMessageId !== turn.result.id"/>
                                                </Button>

                                                <!-- Retry Message -->
                                                <Button v-if="turn.user && turn.id === agent.latestTurnId" type="button" variant="ghost" size="icon-xs" class="text-inherit hover:text-inherit" :disabled="agent.working || conversationRequest.processing"
                                                        @click="messages.retry(turn.user)">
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
                        <div v-if="agent.working && !agent.hasRunningTurn" class="flex items-center gap-2 text-xs text-foreground-subtle">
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
                            v-model="composer.message.text"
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
                                    @update:model-value="composer.selectModel($event)">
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
                                    :model-value="composer.selectedVariant ?? automaticVariantId"
                                    @update:model-value="composer.selectVariant($event)">
                                    <SelectTrigger
                                        size="sm"
                                        class="border-transparent bg-transparent font-normal text-foreground-muted shadow-none">
                                        <SelectValue placeholder="Auto"/>
                                    </SelectTrigger>

                                    <SelectContent>
                                        <SelectItem :value="automaticVariantId">Auto</SelectItem>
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
                                    :disabled="!composer.selectedMode || !composer.selectedModel || (!composer.message.text.trim() && !dropzone.state?.count)"
                                    @click="composer.message.send()"
                                >
                                    <ArrowUp/>
                                </Button>
                            </div>
                        </InputGroupAddon>
                    </InputGroup>
                </div>
            </div>
        </CardFooter>

    </Card>
</template>
