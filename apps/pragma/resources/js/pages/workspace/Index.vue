<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import {computed, ref} from 'vue';
import {FileCode2} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {Card, CardContent, CardHeader, CardTitle} from 'workspace-packages/ui/card';
import {ResizableHandle, ResizablePanel, ResizablePanelGroup} from 'workspace-packages/ui/resizable';
import {Sidebar, SidebarContent} from 'workspace-packages/ui/sidebar';
import FileTree from './partials/FileTree.vue';
import type {WorkspaceFile} from './partials/FileTree.vue';
import MonacoEditor from './partials/MonacoEditor.vue';
import TerminalPanel from './partials/TerminalPanel.vue';
import VideoCallWindow from './partials/VideoCallWindow.vue';

const files = ref<WorkspaceFile[]>([
    {
        id: 'welcome',
        label: 'src/welcome.ts',
        language: 'typescript',
        content:
            'export function welcome(name: string): string {\n    return `Welcome, ${name}.`;\n}\n',
    },
    {
        id: 'styles',
        label: 'src/styles.css',
        language: 'css',
        content: '.workspace {\n    display: grid;\n    min-height: 100%;\n}\n',
    },
    {
        id: 'readme',
        label: 'README.md',
        language: 'markdown',
        content: '# Workspace\n\nStart writing here.\n',
    },
]);

const selectedFileId = ref(files.value[0]?.id ?? '');
const workspacePanelsVisible = ref(true);
const selectedFile = computed(function (): WorkspaceFile | undefined {
    return files.value.find(function (file) {
        return file.id === selectedFileId.value;
    });
});

function selectFile(file: WorkspaceFile): void {
    selectedFileId.value = file.id;
}

function fileName(file: WorkspaceFile): string {
    return file.label.split('/').at(-1) ?? file.label;
}

function updateContent(content: string): void {
    const file = selectedFile.value;

    if (file) {
        file.content = content;
    }
}

function updateWorkspacePanelsVisibility(visible: boolean): void {
    workspacePanelsVisible.value = visible;
}
</script>

<template>
    <Head>
        <title>Workspace</title>
    </Head>

    <div class="h-full w-full flex items-center">
        <!-- File Tree -->
        <Sidebar collapsible="none" class="shrink-0 bg-transparent">

            <!-- Workspace file content -->
            <SidebarContent>
                <FileTree
                    :files="files"
                    :selected-id="selectedFileId"
                    @select="selectFile"/>
            </SidebarContent>
        </Sidebar>

        <!-- Workspace panels -->
        <ResizablePanelGroup direction="vertical" class="min-h-0 min-w-0 grow p-2 pl-0">

            <!-- Workspace -->
            <ResizablePanel :default-size="50" :min-size="20" class="min-h-0 w-full overflow-hidden">
                <div class="flex h-full min-h-0 flex-col bg-surface rounded-md">
                    <div class="flex h-header-height shrink-0 items-center gap-1 overflow-x-auto border-b border-border px-2">

                        <!-- Open file tab -->
                        <Button size="xs" v-for="file in files" :key="file.id" type="button" :variant="file.id === selectedFileId ? 'secondary': 'ghost'" class="max-w-44 shrink-0" @click="selectFile(file)">
                            <FileCode2 class="size-3.5 shrink-0"/>
                            <span class="truncate">
                        {{ fileName(file) }}
                    </span>
                        </Button>
                    </div>

                    <div
                        class="min-h-0 min-w-0 flex-1 overflow-hidden py-3 pl-2">
                        <MonacoEditor
                            v-if="selectedFile"
                            :key="selectedFile.id"
                            :model-value="selectedFile.content"
                            :language="selectedFile.language"
                            @update:model-value="updateContent"/>
                    </div>
                </div>
            </ResizablePanel>

            <!-- Handle -->
            <ResizableHandle class="my-1 bg-transparent"/>

            <!-- Terminal -->
            <ResizablePanel :default-size="50" :min-size="15" class="min-h-0 w-full overflow-hidden">
                <div class="flex h-full min-h-0 flex-col bg-surface rounded-md">
                    <TerminalPanel/>
                </div>
            </ResizablePanel>
        </ResizablePanelGroup>
    </div>

    <!-- Workspace -->
    <!--    <VideoCallWindow @workspace-panels-visibility="updateWorkspacePanelsVisibility"/>-->
</template>
