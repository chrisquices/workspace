<script setup lang="ts">
import { HttpResponseError, xhrHttpClient } from '@inertiajs/core';
import {
    ArrowLeft,
    FileDiff,
    Eye,
    Bot,
    SquarePen,
    ArrowRight,
    Minus,
    Plus,
    Search,
    Sparkles,
    Trash2,
} from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
} from 'workspace-packages/ui/hover-card';
import {
    Sidebar,
    SidebarContent,
    SidebarHeader,
    SidebarFooter,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from 'workspace-packages/ui/sidebar';
import { Spinner } from 'workspace-packages/ui/spinner';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from 'workspace-packages/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from 'workspace-packages/ui/toggle-group';
import { TruncateMiddle } from 'workspace-packages/ui/truncate-middle';
import {
    computed,
    onActivated,
    onBeforeUnmount,
    onDeactivated,
    onMounted,
    ref,
    watch,
} from 'vue';
import { toast } from 'vue-sonner';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
} from 'workspace-packages/ui/input-group';

import MonacoEditor from '@/components/MonacoEditor.vue';
import type { ReviewComment } from '@/components/MonacoEditor.vue';
import type { OpenCodeFileDiff } from '@/types/opencode';
import CodeController from '@/actions/App/Http/Controllers/CodeController';
import Header from '@/components/Header.vue';
import HeaderActions from '@/components/HeaderActions.vue';
import HeaderTitle from '@/components/HeaderTitle.vue';
import HeaderIcon from '@/components/HeaderIcon.vue';

const props = defineProps<{ conversationId: string | null }>();
type ChangeGroup = 'unstaged' | 'staged';
const changes = ref<Record<ChangeGroup, OpenCodeFileDiff[]>>({
    unstaged: [],
    staged: [],
});
const comments = ref<ReviewComment[]>([]);
const changeGroup = ref<ChangeGroup>('unstaged');
const files = computed(() => changes.value[changeGroup.value]);
const search = ref('');
const filteredFiles = computed(() => {
    const query = search.value.trim().toLowerCase();

    return files.value.filter((file) =>
        file.path.toLowerCase().includes(query),
    );
});
const selectedPath = ref<string>();
const loading = ref(false);
const changingStage = ref(false);
const openingEditor = ref(false);
const error = ref('');
const actionError = ref('');
const sideBySide = ref(false);
const readOnly = ref(true);
const editor = ref<InstanceType<typeof MonacoEditor>>();
const selectedFile = computed(() =>
    files.value.find((file) => file.path === selectedPath.value),
);
let request: AbortController | undefined;
let poll: ReturnType<typeof setInterval> | undefined;
let refreshPending = false;
let active = false;

watch(
    files,
    function (files) {
        if (!files.some((file) => file.path === selectedPath.value)) {
            selectedPath.value = files[0]?.path;
        }
    },
    { flush: 'sync' },
);

async function refresh(): Promise<void> {
    if (
        !active ||
        !props.conversationId ||
        document.hidden ||
        changingStage.value
    ) {
        return;
    }
    if (request) {
        refreshPending = true;

        return;
    }

    await loadChanges();
}

async function loadChanges(): Promise<void> {
    if (!props.conversationId) return;

    const controller = new AbortController();
    request = controller;
    loading.value = true;

    try {
        const response = await fetch(
            CodeController.changes.url(props.conversationId),
            {
                headers: { Accept: 'application/json' },
                cache: 'no-store',
                signal: controller.signal,
            },
        );

        if (!response.ok) throw new Error('Unable to load changes.');

        const result: { data: Record<ChangeGroup, OpenCodeFileDiff[]> } =
            await response.json();

        if (controller.signal.aborted) return;

        changes.value = result.data;
        error.value = '';
    } catch {
        if (!controller.signal.aborted) {
            error.value =
                'Unable to load the project’s Git changes. Use refresh to try again.';
        }
    } finally {
        if (request === controller) {
            request = undefined;
            loading.value = false;

            if (refreshPending) {
                refreshPending = false;
                void refresh();
            }
        }
    }
}

async function changeFileStage(): Promise<void> {
    if (!props.conversationId || !selectedFile.value || changingStage.value) {
        return;
    }

    const stage = changeGroup.value === 'unstaged';
    const path = selectedFile.value.path;
    const route = stage
        ? CodeController.stageFile(props.conversationId)
        : CodeController.unstageFile(props.conversationId);
    changingStage.value = true;
    actionError.value = '';
    request?.abort();
    request = undefined;
    refreshPending = false;
    loading.value = false;

    try {
        await xhrHttpClient.request({
            ...route,
            data: { path },
            headers: { Accept: 'application/json' },
        });

        if (active && !document.hidden) await loadChanges();
    } catch (exception) {
        actionError.value = `Unable to ${stage ? 'stage' : 'unstage'} this file. Please try again.`;

        if (exception instanceof HttpResponseError) {
            try {
                const result: {
                    message?: string;
                    errors?: { path?: string[] };
                } = JSON.parse(exception.response.data);
                actionError.value =
                    result.errors?.path?.[0] ??
                    result.message ??
                    actionError.value;
            } catch {

                // Keep the fallback message when the server returns a non-JSON error.
            }
        }
    } finally {
        changingStage.value = false;
    }
}

async function openInEditor(path: string): Promise<void> {
    if (
        !props.conversationId ||
        changeGroup.value !== 'unstaged' ||
        openingEditor.value ||
        changingStage.value
    ) {
        return;
    }

    openingEditor.value = true;

    try {
        await xhrHttpClient.request({
            ...CodeController.openEditor(props.conversationId),
            data: { path },
            headers: { Accept: 'application/json' },
        });
    } catch (exception) {
        let message = 'Unable to open the editor. Please try again.';

        if (exception instanceof HttpResponseError) {
            try {
                const result: {
                    message?: string;
                    errors?: { path?: string[] };
                } = JSON.parse(exception.response.data);
                message = result.errors?.path?.[0] ?? result.message ?? message;
            } catch {

                // Keep the fallback message when the server returns a non-JSON error.
            }
        }

        toast.error(message);
    } finally {
        openingEditor.value = false;
    }
}

function activate(): void {
    if (active || !props.conversationId) return;

    active = true;
    poll = setInterval(refresh, 5000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    void refresh();
}

function deactivate(): void {
    active = false;
    clearInterval(poll);
    poll = undefined;
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
    refreshPending = false;
    request?.abort();
}

function filename(path: string): string {
    return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

function setEditorMode(value: unknown): void {
    if (value !== 'read' && value !== 'edit') return;

    readOnly.value = value === 'read';
}

function setChangeGroup(value: unknown): void {
    if (value !== 'unstaged' && value !== 'staged') return;

    changeGroup.value = value;
    actionError.value = '';
}

onMounted(activate);
onActivated(activate);
onDeactivated(deactivate);
onBeforeUnmount(deactivate);

const placeholderComments = [
    {
        id: 1,
        file: 'Review.vue',
        rangeLoc: { startLine: 200, endLine: 240 },
        path: 'apps/escode/resources/js/pages/code/partials/Review.vue',
        comment: 'Change the placeholder text to "Search these files".',
    },
    {
        id: 2,
        file: 'MonacoEditor.vue',
        rangeLoc: { startLine: 72, endLine: 104 },
        path: 'apps/escode/resources/js/components/MonacoEditor.vue',
        comment:
            'Keep the selected line range when opening the comment popover.',
    },
    {
        id: 3,
        file: 'HeaderTitle.vue',
        rangeLoc: { startLine: 12, endLine: 18 },
        path: 'apps/escode/resources/js/components/HeaderTitle.vue',
        comment:
            'Keep long file paths on one line and preserve the filename when space is limited.',
    },
    {
        id: 4,
        file: 'Composer.vue',
        rangeLoc: { startLine: 145, endLine: 175 },
        path: 'apps/escode/resources/js/components/Composer.vue',
        comment:
            'Give the message input a little more room above the action buttons.',
    },
    {
        id: 5,
        file: 'Agent.vue',
        rangeLoc: { startLine: 620, endLine: 680 },
        path: 'apps/escode/resources/js/pages/code/partials/Agent.vue',
        comment:
            'Keep the newest review comments at the top so I can scan the latest feedback first.',
    },
].reverse();
</script>

<template>
    <div class="flex h-full items-center rounded-2xl bg-surface">

        <!-- Review file browser -->
        <Sidebar
            collapsible="none"
            class="min-h-0 shrink-0 border-r border-border">
            <SidebarHeader class="contents">
                <Header>

                    <!-- Search files -->
                    <InputGroup>
                        <InputGroupAddon>
                            <Search />
                        </InputGroupAddon>

                        <InputGroupInput v-model="search" type="search" :placeholder="`Search ${changeGroup} files...`" />
                    </InputGroup>
                </Header>
            </SidebarHeader>

            <!-- Changed files -->
            <SidebarContent>
                <SidebarMenu>
                    <SidebarMenuItem
                        v-for="file in filteredFiles"
                        :key="file.path"
                        class="h-auto!">
                        <SidebarMenuButton
                            type="button"
                            class="h-auto items-start gap-2 p-2"
                            :is-active="selectedPath === file.path"
                            :disabled="changingStage"
                            @click="selectedPath = file.path"
                            @dblclick="openInEditor(file.path)">
                            <div class="flex w-full min-w-0 items-start gap-2">
                                <span
                                    v-if="file.status === 'added'"
                                    class="mt-1 flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border border-success text-success">
                                    <Plus class="size-3" />
                                </span>
                                <span
                                    v-if="file.status === 'modified'"
                                    class="mt-1 flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border border-yellow text-yellow">
                                    <span
                                        class="size-1.5 rounded-full bg-current" />
                                </span>
                                <span
                                    v-if="file.status === 'deleted'"
                                    class="mt-1 flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border border-destructive text-destructive">
                                    <Minus class="size-3" />
                                </span>

                                <div class="min-w-0 flex-1">
                                    <div
                                        class="flex min-w-0 items-center gap-2">

                                        <!-- File Name -->
                                        <span class="min-w-0 flex-1 truncate">{{
                                            filename(file.path)
                                        }}</span>
                                    </div>

                                    <!-- File Path -->
                                    <TruncateMiddle class="mt-1 block text-xs text-foreground-subtle">{{ file.path }}</TruncateMiddle>
                                </div>
                            </div>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
                <p
                    v-if="files.length && !filteredFiles.length"
                    class="p-4 text-sm text-foreground-muted">
                    No matching files.
                </p>
            </SidebarContent>

            <!-- Change group selector -->
            <SidebarFooter class="contents">
                <Header>

                    <!-- Change groups -->
                    <Tabs
                        :model-value="changeGroup"
                        @update:model-value="setChangeGroup"
                        class="w-full">
                        <TabsList class="w-full">
                            <TabsTrigger value="unstaged" class="text-xs" :disabled="changingStage">Unstaged ({{ changes.unstaged.length }})</TabsTrigger>
                            <TabsTrigger value="staged" class="text-xs" :disabled="changingStage">Staged ({{ changes.staged.length }})</TabsTrigger>
                        </TabsList>

                        <!-- Unstaged changes -->
                        <TabsContent value="unstaged" class="sr-only">{{ changes.unstaged.length }} unstaged
                            files</TabsContent
                        >

                        <!-- Staged changes -->
                        <TabsContent value="staged" class="sr-only">{{ changes.staged.length }} staged
                            files</TabsContent
                        >
                    </Tabs>
                </Header>
            </SidebarFooter>
        </Sidebar>

        <section class="flex h-full min-h-0 min-w-0 grow flex-col">
            <Header v-if="selectedFile">
                <HeaderIcon>
                    <FileDiff />
                </HeaderIcon>

                <HeaderTitle :key="selectedFile.path">{{
                    selectedFile.path
                }}</HeaderTitle>

                <HeaderActions>

                    <!-- Search -->
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        :disabled="!editor?.ready"
                        @click="editor?.find()">
                        <Search />
                    </Button>

                    <!-- Editor Mode -->
                    <ToggleGroup
                        type="single"
                        :model-value="
                            changeGroup === 'staged' || readOnly
                                ? 'read'
                                : 'edit'
                        "
                        :spacing="0.5"
                        class="border border-border"
                        :disabled="!editor?.ready || changeGroup === 'staged'"
                        @update:model-value="setEditorMode">

                        <!-- Editor mode -->
                        <ToggleGroupItem
                            v-slot="{ pressed }"
                            value="read"
                            as-child>

                            <!-- Read -->
                            <Button
                                :variant="pressed ? 'secondary' : 'ghost'"
                                size="sm">
                                <Eye />
                                Read
                            </Button>
                        </ToggleGroupItem>

                        <!-- Editor mode -->
                        <ToggleGroupItem
                            v-slot="{ pressed }"
                            value="edit"
                            as-child>

                            <!-- Edit -->
                            <Button
                                :variant="pressed ? 'secondary' : 'ghost'"
                                size="sm">
                                <SquarePen />
                                Edit
                            </Button>
                        </ToggleGroupItem>
                    </ToggleGroup>
                </HeaderActions>
            </Header>

            <p
                v-if="error || actionError"
                class="shrink-0 border-b border-border px-3 py-2 text-xs text-destructive">
                {{ actionError || error }}
            </p>

            <div v-if="selectedFile" class="flex min-h-0 min-w-0 flex-1">
                <div class="flex min-h-0 min-w-0 flex-1 flex-col">
                    <MonacoEditor
                        v-if="
                            selectedFile.before !== null &&
                            selectedFile.after !== null
                        "
                        ref="editor"
                        v-model:side-by-side="sideBySide"
                        :path="selectedFile.path"
                        :original="selectedFile.before"
                        :modified="selectedFile.after"
                        :read-only="changeGroup === 'staged' || readOnly"
                        @stack-comment="comments.push($event)"
                        class="flex-1" />
                    <p
                        v-if="selectedFile.notice"
                        class="flex flex-1 items-center justify-center p-6 text-center text-sm text-foreground-muted">
                        {{ selectedFile.notice }}
                    </p>
                </div>
            </div>

            <div
                v-if="!selectedFile"
                class="flex flex-1 items-center justify-center p-6 text-sm text-foreground-muted">

                <!-- Loading changes -->
                <Spinner v-if="loading" class="size-4" />
                <p v-if="!loading && !error">
                    {{
                        conversationId
                            ? `No ${changeGroup} changes.`
                            : 'Select a conversation to review changes.'
                    }}
                </p>

                <!-- Try again -->
                <Button
                    v-if="!loading && error"
                    variant="ghost"
                    size="xs"
                    @click="refresh">
                    Try again
                </Button>
            </div>

            <Header v-if="selectedFile" class="border-t border-b-0">
                <HeaderActions class="ml-0">

                    <!-- Stage File -->
                    <Button
                        variant="secondary"
                        size="sm"
                        :loading="changingStage"
                        @click="changeFileStage">
                        <Bot />
                        Send Comments
                    </Button>

                    <!-- Stacked Comments -->
                    <HoverCard
                        v-for="comment in placeholderComments"
                        :key="comment.id">
                        <HoverCardTrigger as-child>

                            <!-- Comment -->
                            <Button
                                variant="ghost"
                                size="icon-xs">
                                <Sparkles class="size-4 text-accent" />
                            </Button>
                        </HoverCardTrigger>

                        <HoverCardContent
                            side="top"
                            align="start"
                            :side-offset="8"
                            :collision-padding="12"
                            class="flex aspect-[3/2] w-96 max-w-[calc(100vw-2rem)] flex-col gap-4 border-border">
                            <div class="space-y-1">
                                <p class="text-sm font-semibold break-words">
                                    {{ comment.file }} L{{
                                        comment.rangeLoc.startLine
                                    }}-L{{ comment.rangeLoc.endLine }}
                                </p>
                                <p
                                    class="text-xs break-all text-foreground-muted">
                                    /{{ comment.path }}
                                </p>
                            </div>
                            <p
                                class="min-h-0 flex-1 overflow-y-auto text-sm break-words whitespace-pre-wrap">
                                {{ comment.comment }}
                            </p>

                            <!-- Delete -->
                            <Button
                                variant="destructive"
                                size="sm"
                                class="self-end">
                                <Trash2 />
                                Delete
                            </Button>
                        </HoverCardContent>
                    </HoverCard>
                </HeaderActions>

                <HeaderActions>

                    <!-- Stage File -->
                    <Button
                        variant="primary"
                        size="sm"
                        :loading="changingStage"
                        @click="changeFileStage">
                        <ArrowLeft v-if="changeGroup === 'staged'" />
                        {{ changeGroup === 'unstaged' ? 'Stage' : 'Unstage' }}
                        <ArrowRight v-if="changeGroup === 'unstaged'" />
                    </Button>
                </HeaderActions>
            </Header>
        </section>
    </div>
</template>
