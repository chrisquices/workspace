<script setup lang="ts">
import { ref } from 'vue';
import { Braces, FileCode2, GraduationCap, SquareTerminal } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from 'workspace-packages/ui/tabs';
import FileTree from '../../workspace/partials/FileTree.vue';
import type { WorkspaceFile } from '../../workspace/partials/FileTree.vue';

type EditorExample = {
    role: string;
    label: string;
    description: string;
    files: WorkspaceFile[];
    output: string;
};

const examples: EditorExample[] = [
    {
        role: 'instructor',
        label: 'Instructor’s editor',
        description: 'Write the example and explain each line to your class.',
        files: [
            {
                id: 'exercise.py',
                label: 'exercise.py',
                language: 'python',
                content: '# A variable stores a value.\nname = "class"\n\n# Use that value in a greeting.\nprint("Hello, " + name)\n\n# What happens if we change name?',
            },
            {
                id: 'notes.md',
                label: 'notes.md',
                language: 'markdown',
                content: '# Variables\n\n1. Explain what a variable stores.\n2. Walk through the greeting.\n3. Ask students to try their own name.',
            },
        ],
        output: 'Hello, class',
    },
    {
        role: 'student',
        label: 'Student’s editor',
        description: 'Try the exercise in the same editor interface your instructor uses.',
        files: [
            {
                id: 'exercise.py',
                label: 'exercise.py',
                language: 'python',
                content: '# Try the example with your own name.\nname = "Sam"\n\n# Use that value in a greeting.\nprint("Hello, " + name)\n\n# Change the name and try again.',
            },
            {
                id: 'notes.md',
                label: 'notes.md',
                language: 'markdown',
                content: '# My notes\n\nThe variable name stores text.\nChanging its value changes the greeting.',
            },
        ],
        output: 'Hello, Sam',
    },
];

const selectedFileId = ref('exercise.py');

function selectFile(file: WorkspaceFile): void {
    selectedFileId.value = file.id;
}

function selectedFile(example: EditorExample): WorkspaceFile | undefined {
    return example.files.find(function (file) {
        return file.id === selectedFileId.value;
    });
}
</script>

<template>
    <figure class="session-preview">
        <figcaption class="preview-topbar">
            <div class="flex items-center gap-3">
                <img src="/android-chrome-192x192.png" alt="" width="24" height="24" class="size-6" />
                <span class="font-semibold tracking-tight">Programming basics</span>
                <span class="hidden text-foreground-subtle sm:inline">/</span>
                <span class="hidden text-foreground-muted sm:inline">Variables</span>
            </div>
            <span class="preview-label">Example lesson</span>
        </figcaption>

        <!-- Instructor and student editors -->
        <Tabs default-value="instructor" class="preview-tabs">
            <TabsList class="preview-tab-list">
                <TabsTrigger value="instructor" class="text-xs"><Braces class="size-3.5" /> Instructor</TabsTrigger>
                <TabsTrigger value="student" class="text-xs"><GraduationCap class="size-3.5" /> Student</TabsTrigger>
            </TabsList>

            <!-- Editor example -->
            <TabsContent v-for="example in examples" :key="example.role" :value="example.role" class="preview-content">
                <div class="workspace-view">
                    <aside class="file-explorer">
                        <span class="preview-section-label px-4">Files</span>
                        <FileTree :files="example.files" :selected-id="selectedFileId" @select="selectFile" />
                    </aside>
                    <div class="editor-and-terminal">
                        <div class="editor-file-tabs">

                            <!-- Open file tab -->
                            <Button v-for="file in example.files" :key="file.id" type="button" :variant="file.id === selectedFileId ? 'secondary' : 'ghost'" size="xs" @click="selectFile(file)">
                                <FileCode2 class="size-3.5" />
                                {{ file.label }}
                            </Button>
                        </div>
                        <div class="code-editor">
                            <div v-for="(line, index) in selectedFile(example)?.content.split('\n')" :key="index" class="code-line">
                                <span class="line-number">{{ index + 1 }}</span>
                                <code :class="[line.startsWith('#') ? 'text-foreground-subtle' : 'text-foreground']">{{ line }}</code>
                            </div>
                        </div>
                        <div class="terminal-preview">
                            <div class="mb-3 flex items-center gap-2 text-foreground-muted">
                                <SquareTerminal class="size-3.5" />
                                <span class="preview-section-label">Terminal</span>
                            </div>
                            <p><span class="text-foreground-subtle">›</span> python exercise.py</p>
                            <p class="mt-1 text-accent">{{ example.output }}</p>
                        </div>
                    </div>
                </div>
                <div class="preview-statusbar">
                    <span class="font-medium text-foreground-muted">{{ example.label }}</span>
                    <span>{{ example.description }}</span>
                </div>
            </TabsContent>
        </Tabs>

        <p class="preview-caption">Example Python lesson · Instructors and students use the same editor.</p>
    </figure>
</template>

<style scoped>
.session-preview {
    position: relative;
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    background: var(--background);
    box-shadow: var(--shadow-surface);
}

.preview-topbar {
    display: flex;
    min-height: 4.5rem;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    border-bottom: 1px solid var(--border);
    padding: 1rem 1.5rem;
    font-size: 0.75rem;
}

.preview-label {
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 0.35rem 0.6rem;
    color: var(--foreground-muted);
    font-size: 0.65rem;
    white-space: nowrap;
}

.preview-tabs {
    gap: 0;
}

.preview-tab-list {
    margin: 1rem 1.5rem;
}

.preview-content {
    gap: 0;
    border-top: 1px solid var(--border);
}

.workspace-view {
    display: grid;
    min-height: 23rem;
    grid-template-columns: 12rem minmax(0, 1fr);
}

.file-explorer {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 0.75rem;
    border-right: 1px solid var(--border);
    padding-block: 1.25rem;
    background: var(--surface);
}

.preview-section-label {
    font-size: 0.6rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--foreground-subtle);
}

.editor-and-terminal {
    display: flex;
    min-width: 0;
    flex-direction: column;
}

.editor-file-tabs {
    display: flex;
    gap: 0.25rem;
    overflow-x: auto;
    border-bottom: 1px solid var(--border);
    padding: 0.65rem 0.75rem;
}

.code-editor {
    flex: 1;
    overflow-x: auto;
    padding-block: 1.5rem;
}

.code-line {
    display: flex;
    min-height: 1.5rem;
    font-family: var(--font-mono);
    font-size: 0.8rem;
    line-height: 1.8;
    white-space: pre;
}

.code-line code {
    padding-right: 1.25rem;
}

.line-number {
    width: 3.5rem;
    flex-shrink: 0;
    padding-right: 1.25rem;
    text-align: right;
    color: var(--foreground-subtle);
    opacity: 0.6;
}

.terminal-preview {
    overflow-x: auto;
    border-top: 1px solid var(--border);
    padding: 1rem 1.25rem;
    font-family: var(--font-mono);
    font-size: 0.72rem;
    white-space: nowrap;
}

.preview-statusbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    border-top: 1px solid var(--border);
    padding: 0.85rem 1.5rem;
    font-size: 0.65rem;
    color: var(--foreground-subtle);
}

.preview-caption {
    position: absolute;
    inset: auto 1rem -2.5rem;
    font-size: 0.65rem;
    line-height: 1.6;
    text-align: center;
    color: var(--foreground-subtle);
}

@media (max-width: 640px) {
    .preview-topbar {
        min-height: 4rem;
        padding: 1rem;
        font-size: 0.65rem;
    }

    .preview-label {
        font-size: 0.55rem;
    }

    .preview-tab-list {
        margin-inline: 1rem;
    }

    .workspace-view {
        grid-template-columns: minmax(0, 1fr);
    }

    .file-explorer {
        display: none;
    }

    .code-line {
        font-size: 0.7rem;
    }

    .preview-statusbar {
        flex-wrap: wrap;
        padding-inline: 1rem;
        line-height: 1.6;
    }
}
</style>
