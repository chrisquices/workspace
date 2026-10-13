<script setup lang="ts">
import type { editor } from 'monaco-editor';
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import CssWorker from 'monaco-editor/language/css/css.worker.js?worker';
import HtmlWorker from 'monaco-editor/language/html/html.worker.js?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker.js?worker';
import TypeScriptWorker from 'monaco-editor/language/typescript/ts.worker.js?worker';

const props = withDefaults(
    defineProps<{
        modelValue: string;
        language?: string;
        readOnly?: boolean;
        options?: editor.IStandaloneEditorConstructionOptions;
    }>(),
    {
        language: 'typescript',
        readOnly: false,
    },
);

const emit = defineEmits<{
    'update:modelValue': [value: string];
}>();

const container = useTemplateRef<HTMLDivElement>('container');
let instance: editor.IStandaloneCodeEditor | undefined;

self.MonacoEnvironment = {
    getWorker(_moduleId, label) {
        switch (label) {
            case 'json':
                return new JsonWorker();
            case 'css':
            case 'scss':
            case 'less':
                return new CssWorker();
            case 'html':
            case 'handlebars':
            case 'razor':
                return new HtmlWorker();
            case 'typescript':
            case 'javascript':
                return new TypeScriptWorker();
            default:
                return new EditorWorker();
        }
    },
};

watch(
    function () {
        return props.modelValue;
    },
    function (value) {
        if (instance && instance.getValue() !== value) {
            instance.setValue(value);
        }
    },
);

watch(
    function () {
        return props.language;
    },
    function (language) {
        const model = instance?.getModel();

        if (model) {
            monaco.editor.setModelLanguage(model, language);
        }
    },
);

watch(
    function () {
        return props.options;
    },
    function (options) {
        if (options) {
            instance?.updateOptions(options);
        }
    },
    { deep: true },
);

watch(
    function () {
        return props.readOnly;
    },
    function (readOnly) {
        instance?.updateOptions({ readOnly });
    },
);

onMounted(function () {
    if (!container.value) {
        return;
    }

    monaco.editor.defineTheme('pragma', {
        base: 'vs-dark',
        inherit: true,
        rules: [],
        colors: {
            'editor.background': '#00000000',
            'editorGutter.background': '#00000000',
            'minimap.background': '#00000000',
            'scrollbarSlider.background': '#ffffff24',
            'scrollbarSlider.hoverBackground': '#ffffff40',
            'scrollbarSlider.activeBackground': '#ffffff59',
        },
    });

    instance = monaco.editor.create(container.value, {
        value: props.modelValue,
        language: props.language,
        readOnly: props.readOnly,
        theme: 'pragma',
        lineNumbersMinChars: 1,
        minimap: { enabled: false },
        scrollbar: {
            verticalScrollbarSize: 10,
            horizontalScrollbarSize: 10,
            verticalSliderSize: 6,
            horizontalSliderSize: 6,
            useShadows: false,
        },
        automaticLayout: true,
        ...props.options,
    });

    instance.onDidChangeModelContent(function () {
        if (instance && instance.getValue() !== props.modelValue) {
            emit('update:modelValue', instance.getValue());
        }
    });
});

onBeforeUnmount(function () {
    const model = instance?.getModel();

    instance?.dispose();
    model?.dispose();
});
</script>

<template>
    <div ref="container" class="h-full min-h-0 w-full min-w-0" />
</template>

<style scoped>
:deep(.monaco-scrollable-element > .scrollbar > .slider) {
    border-radius: 999px;
}
</style>
