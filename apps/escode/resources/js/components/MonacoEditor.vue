<script setup lang="ts">
import { FileDiff, MessageSquare } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuLabel,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from 'workspace-packages/ui/context-menu';
import {
    Popover,
    PopoverAnchor,
    PopoverContent,
    PopoverTitle,
} from 'workspace-packages/ui/popover';
import { Textarea } from 'workspace-packages/ui/textarea';
import type * as Monaco from 'monaco-editor';
import type { editor } from 'monaco-editor';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import CssWorker from 'monaco-editor/language/css/css.worker?worker';
import HtmlWorker from 'monaco-editor/language/html/html.worker?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker?worker';
import TypeScriptWorker from 'monaco-editor/language/typescript/ts.worker?worker';
import {
    nextTick,
    onActivated,
    onBeforeUnmount,
    onMounted,
    ref,
    watch,
} from 'vue';

export type ReviewComment = {
    file: string;
    rangeLoc: { startLine: number; endLine: number };
    path: string;
    comment: string;
};

const props = withDefaults(
    defineProps<{
        path: string;
        original: string;
        modified: string;
        readOnly?: boolean;
    }>(),
    { readOnly: true },
);

const emit = defineEmits<{
    'stack-comment': [comment: ReviewComment];
}>();

const sideBySide = defineModel<boolean>('sideBySide', { default: false });
const container = ref<HTMLElement>();
const failed = ref(false);
const ready = ref(false);
const commentOpen = ref(false);
const commentText = ref('');
const commentContext = ref<Omit<ReviewComment, 'comment'>>();
const commentAnchor = ref<{ getBoundingClientRect: () => DOMRect }>();
let monaco: typeof Monaco | undefined;
let instance: editor.IStandaloneDiffEditor | undefined;
let currentPath: string | undefined;
let disposed = false;

function fileLanguage(): string {
    const name = props.path.split(/[\\/]/).pop()!.toLowerCase();

    if (name.endsWith('.vue') || name.endsWith('.blade.php')) return 'html';

    const languages = monaco!.languages.getLanguages();
    const match =
        languages.find((language) =>
            language.filenames?.some(
                (filename) => filename.toLowerCase() === name,
            ),
        ) ??
        languages.find((language) =>
            language.extensions?.some((extension) =>
                name.endsWith(extension.toLowerCase()),
            ),
        );

    return match?.id ?? 'plaintext';
}

function updateModels(): void {
    if (!monaco || !instance) return;

    const previous = instance.getModel();

    if (previous && currentPath === props.path) {
        const view = instance.saveViewState();

        if (previous.original.getValue() !== props.original) {
            previous.original.setValue(props.original);
        }
        if (previous.modified.getValue() !== props.modified) {
            previous.modified.setValue(props.modified);
        }

        instance.restoreViewState(view);

        return;
    }

    const language = fileLanguage();
    instance.setModel({
        original: monaco.editor.createModel(props.original, language),
        modified: monaco.editor.createModel(props.modified, language),
    });
    previous?.original.dispose();
    previous?.modified.dispose();
    currentPath = props.path;
    instance.revealFirstDiff();
}

async function find(): Promise<void> {
    let target = instance?.getModifiedEditor();

    if (!props.modified && props.original) {
        sideBySide.value = true;
        await nextTick();
        target = instance?.getOriginalEditor();
    }

    target?.focus();
    await target?.getAction('actions.find')?.run();
}

function goToChange(direction: 'previous' | 'next'): void {
    instance?.goToDiff(direction);
}

function setCommentAnchor(event: MouseEvent): void {
    const position = new DOMRect(event.clientX, event.clientY, 0, 0);
    commentAnchor.value = { getBoundingClientRect: () => position };
}

function captureCommentContext(target: editor.IStandaloneCodeEditor): void {
    const selection = target.getSelection();
    commentContext.value = undefined;

    if (!selection || selection.isEmpty()) return;

    const startLine = selection.startLineNumber;
    const endLine =
        selection.endLineNumber -
        (selection.endColumn === 1 && selection.endLineNumber > startLine
            ? 1
            : 0);
    commentContext.value = {
        file: props.path.split(/[\\/]/).pop()!,
        rangeLoc: { startLine, endLine },
        path: props.path,
    };
}

function openComment(): void {
    if (!commentContext.value) return;

    commentText.value = '';
    commentOpen.value = true;
}

function stackComment(): void {
    const comment = commentText.value.trim();

    if (!commentContext.value || !comment) return;

    emit('stack-comment', { ...commentContext.value, comment });
    commentText.value = '';
    commentOpen.value = false;
}

async function mountEditor(): Promise<void> {
    try {
        self.MonacoEnvironment = {
            getWorker(_workerId, language) {
                if (language === 'json') return new JsonWorker();
                if (
                    language === 'css' ||
                    language === 'scss' ||
                    language === 'less'
                ) {
                    return new CssWorker();
                }
                if (
                    language === 'html' ||
                    language === 'handlebars' ||
                    language === 'razor'
                ) {
                    return new HtmlWorker();
                }
                if (language === 'typescript' || language === 'javascript') {
                    return new TypeScriptWorker();
                }

                return new EditorWorker();
            },
        };

        monaco = await import('monaco-editor');

        if (disposed || !container.value) return;

        monaco.editor.defineTheme('escode', {
            base: 'vs-dark',
            inherit: true,
            rules: [],
            colors: {
                'editor.background': '#00000000',
                'editorGutter.background': '#00000000',
                'diffEditor.unchangedRegionBackground': '#00000000',
            },
        });

        instance = monaco.editor.createDiffEditor(container.value, {
            contextmenu: false,
            readOnly: props.readOnly,
            originalEditable: false,
            renderSideBySide: sideBySide.value,
            useInlineViewWhenSpaceIsLimited: false,
            renderMarginRevertIcon: false,
            renderGutterMenu: false,
            renderOverviewRuler: false,
            ignoreTrimWhitespace: false,
            hideUnchangedRegions: { enabled: true, contextLineCount: 3 },
            theme: 'escode',
            automaticLayout: true,
            minimap: { enabled: false },
            scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
            fontFamily: getComputedStyle(container.value)
                .getPropertyValue('--font-mono')
                .trim(),
            fontSize: 12,
            lineHeight: 22,
            lineDecorationsWidth: 24,
            padding: { top: 16, bottom: 16 },
            scrollBeyondLastLine: false,
        });

        instance
            .getModifiedEditor()
            .addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyF, find);

        for (const target of [
            instance.getOriginalEditor(),
            instance.getModifiedEditor(),
        ]) {
            target.onContextMenu(() => captureCommentContext(target));
        }

        updateModels();
        ready.value = true;
    } catch (error) {
        failed.value = true;
        console.error('Unable to load the editor.', error);
    }
}

watch(() => [props.path, props.original, props.modified], updateModels);

watch(sideBySide, function (renderSideBySide) {
    instance?.updateOptions({ renderSideBySide });
});

watch(
    () => props.readOnly,
    function (readOnly) {
        instance?.updateOptions({ readOnly });
    },
);

onMounted(mountEditor);

onActivated(async function () {
    await nextTick();
    instance?.layout();
});

onBeforeUnmount(function () {
    disposed = true;
    const model = instance?.getModel();
    instance?.dispose();
    model?.original.dispose();
    model?.modified.dispose();
});

defineExpose({ find, goToChange, ready });
</script>

<template>
    <div class="relative min-h-0 min-w-0 overflow-hidden">

        <!-- Editor review actions -->
        <ContextMenu :modal="false">
            <ContextMenuTrigger as-child>
                <div
                    ref="container"
                    class="absolute inset-0"
                    @contextmenu="setCommentAnchor" />
            </ContextMenuTrigger>

            <ContextMenuContent
                @close-auto-focus="commentOpen && $event.preventDefault()">

                <!-- Label -->
                <ContextMenuLabel> <FileDiff /> Review Changes </ContextMenuLabel>

                <!-- Separator -->
                <ContextMenuSeparator />

                <!-- Comment on selected lines -->
                <ContextMenuItem
                    :disabled="!commentContext"
                    @select="openComment">
                    <MessageSquare />
                    Comment
                </ContextMenuItem>
            </ContextMenuContent>
        </ContextMenu>

        <!-- Selected line comment -->
        <Popover v-model:open="commentOpen" :modal="false">
            <PopoverAnchor :reference="commentAnchor"><span class="hidden" /></PopoverAnchor>

            <PopoverContent
                side="right"
                align="start"
                :collision-padding="8"
                class="w-96">
                <PopoverTitle>Write a comment</PopoverTitle>

                <!-- Comment text -->
                <Textarea v-model="commentText" placeholder="Enter comment..." :rows="6" class="min-h-36" />
                <div class="flex justify-end gap-2">

                    <!-- Cancel -->
                    <Button
                        variant="ghost"
                        size="sm"
                        @click="commentOpen = false">
                        Cancel
                    </Button>

                    <!-- Stack -->
                    <Button
                        variant="secondary"
                        size="sm"
                        :disabled="!commentText.trim()"
                        @click="stackComment">
                        Stack
                    </Button>

                    <!-- Save -->
                    <Button
                        size="sm"
                        disabled>
                        Save
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
        <p
            v-if="failed"
            class="absolute inset-0 flex items-center justify-center p-4 text-sm text-foreground-muted">
            Unable to load the editor.
        </p>
    </div>
</template>

<style scoped>
:deep(.monaco-editor),
:deep(.monaco-diff-editor) {
    /* Text & Focus */
    --vscode-foreground: var(--foreground);
    --vscode-descriptionForeground: var(--foreground-muted);
    --vscode-icon-foreground: var(--foreground-muted);
    --vscode-focusBorder: var(--ring);

    /* Search Popup */
    --vscode-editorWidget-background: var(--popover);
    --vscode-editorWidget-foreground: var(--popover-foreground);
    --vscode-editorWidget-border: var(--border);
    --vscode-widget-border: var(--border);

    /* Hover Popups */
    --vscode-editorHoverWidget-background: var(--popover);
    --vscode-editorHoverWidget-foreground: var(--popover-foreground);
    --vscode-editorHoverWidget-border: var(--border);
    --vscode-editorHoverWidget-statusBarBackground: var(--surface-muted);

    /* Context Menus */
    --vscode-menu-background: var(--popover);
    --vscode-menu-foreground: var(--popover-foreground);
    --vscode-menu-border: var(--border);
    --vscode-menu-separatorBackground: var(--border);
    --vscode-menu-selectionBackground: var(--secondary);
    --vscode-menu-selectionForeground: var(--secondary-foreground);

    /* Inputs */
    --vscode-input-background: var(--input);
    --vscode-input-foreground: var(--foreground);
    --vscode-input-border: var(--input-border);
    --vscode-input-placeholderForeground: var(--foreground-subtle);
    --vscode-inputOption-activeBackground: var(--secondary);
    --vscode-inputOption-activeForeground: var(--secondary-foreground);
    --vscode-inputOption-activeBorder: var(--ring);
    --vscode-inputOption-hoverBackground: var(--secondary);

    /* Toolbar Buttons */
    --vscode-toolbar-hoverBackground: var(--secondary);
    --vscode-toolbar-activeBackground: var(--secondary);

    /* Line Numbers */
    --vscode-editorLineNumber-foreground: var(--foreground-subtle);
    --vscode-editorLineNumber-activeForeground: var(--foreground);

    /* Selection */
    --vscode-editor-selectionBackground: color-mix(
        in oklab,
        var(--accent) 20%,
        transparent
    );
    --vscode-editor-inactiveSelectionBackground: color-mix(
        in oklab,
        var(--accent) 10%,
        transparent
    );

    /* Search Matches */
    --vscode-editor-findMatchBackground: color-mix(
        in oklab,
        var(--accent) 25%,
        transparent
    );
    --vscode-editor-findMatchBorder: var(--accent);
    --vscode-editor-findMatchHighlightBackground: color-mix(
        in oklab,
        var(--accent) 12%,
        transparent
    );

    /* Scrollbars */
    --vscode-scrollbarSlider-background: color-mix(
        in oklab,
        var(--foreground) 15%,
        transparent
    );
    --vscode-scrollbarSlider-hoverBackground: color-mix(
        in oklab,
        var(--foreground) 25%,
        transparent
    );
    --vscode-scrollbarSlider-activeBackground: color-mix(
        in oklab,
        var(--foreground) 35%,
        transparent
    );
    --vscode-scrollbar-shadow: transparent;

    /* Diff Highlights */
    --vscode-diffEditor-insertedLineBackground: color-mix(
        in oklab,
        var(--success) 20%,
        transparent
    );
    --vscode-diffEditor-insertedTextBackground: color-mix(
        in oklab,
        var(--success) 35%,
        transparent
    );
    --vscode-diffEditor-removedLineBackground: color-mix(
        in oklab,
        var(--destructive) 20%,
        transparent
    );
    --vscode-diffEditor-removedTextBackground: color-mix(
        in oklab,
        var(--destructive) 35%,
        transparent
    );
    --vscode-diffEditor-border: var(--border);

    /* Collapsed Unchanged Code */
    --vscode-diffEditor-unchangedRegionBackground: var(--surface-muted);
    --vscode-diffEditor-unchangedRegionForeground: var(--foreground-muted);

    /* Popup Shape & Shadow */
    --vscode-cornerRadius-large: var(--radius);
    --vscode-cornerRadius-small: var(--radius-xs);
    --vscode-shadow-lg: var(--shadow-popover);
}

/* Current Line */
:deep(.monaco-editor .view-overlays .current-line),
:deep(.monaco-editor .margin-view-overlays .current-line-margin) {
    border-color: transparent;
}

:deep(.monaco-editor.focused .view-overlays .current-line),
:deep(.monaco-editor.focused .margin-view-overlays .current-line-margin) {
    background-color: color-mix(
        in oklab,
        var(--surface-muted) 50%,
        transparent
    );
}

/* Indentation Guides */
:deep(.monaco-editor .lines-content .core-guide.core-guide-indent) {
    --indent-color: var(--border);
    --indent-color-active: var(--foreground-subtle);
}

/* Collapsed Line Count */
:deep(
    .monaco-editor
        .diff-hidden-lines
        .center
        > div:nth-child(2)
        > span:first-child
) {
    display: none;
}

/* Diff Indicators */
:deep(.monaco-editor .insert-sign),
:deep(.monaco-editor .delete-sign) {
    justify-content: center;
    opacity: 1 !important;
}

:deep(.monaco-editor .insert-sign) {
    color: var(--success);
}

:deep(.monaco-editor .delete-sign) {
    color: var(--destructive);
}
</style>
