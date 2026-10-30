<script setup lang="ts">
import {computed} from 'vue';
import {FileCode2, FolderOpen} from '@lucide/vue';
import {ScrollArea} from 'workspace-packages/ui/scroll-area';
import {Tree} from 'workspace-packages/ui/tree';

export type WorkspaceFile = {
    id: string;
    label: string;
    language: string;
    content: string;
};

type FileTreeNode = Record<string, unknown> & {
    id: string;
    label: string;
    icon?: typeof FileCode2 | typeof FolderOpen;
    file?: WorkspaceFile;
    children?: FileTreeNode[];
};

const props = defineProps<{
    files: WorkspaceFile[];
    selectedId: string;
}>();

const emit = defineEmits<{
    select: [file: WorkspaceFile];
}>();

const tree = computed(function (): FileTreeNode[] {
    const roots: FileTreeNode[] = [];

    for (const file of props.files) {
        const parts = file.label.split('/');
        let nodes = roots;

        for (let index = 0; index < parts.length; index++) {
            const id = parts.slice(0, index + 1).join('/');
            let node = nodes.find(function (candidate) {
                return candidate.id === id;
            });

            if (!node) {
                node = {
                    id,
                    label: parts[index] ?? '',
                    icon: index === parts.length - 1 ? FileCode2 : FolderOpen,
                    children: index === parts.length - 1 ? undefined : [],
                    file: index === parts.length - 1 ? file : undefined,
                };
                nodes.push(node);
            }

            if (node.children) {
                nodes = node.children;
            }
        }
    }

    return roots;
});

function select(node: Record<string, unknown>): void {
    const file = node.file;

    if (isWorkspaceFile(file)) {
        emit('select', file);
    }
}

function isWorkspaceFile(value: unknown): value is WorkspaceFile {
    return (
        typeof value === 'object' &&
        value !== null &&
        'id' in value &&
        'label' in value &&
        'language' in value &&
        'content' in value
    );
}
</script>

<template>
    <ScrollArea class="min-h-0 flex-1 py-2">
        <Tree :data="tree" :selected-id="selectedId" @activate="select"/>
    </ScrollArea>
</template>
