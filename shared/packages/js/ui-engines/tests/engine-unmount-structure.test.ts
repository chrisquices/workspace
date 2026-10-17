import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import vueParser from 'vue-eslint-parser';
import rule from '../rules/consumer/require-engine-unmount-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = `import {onMounted, onBeforeUnmount} from 'vue';
    import {createCanvas} from 'workspace-packages/ui-engines/canvas';
    let engine = null;
    const canvasElement = {value: null};`;
const mounting = `onMounted(function () {
    if (!canvasElement.value) return;
    engine = createCanvas({element: canvasElement.value, config: {}});
});`;
const cleanup = 'engine?.destroy(); engine = null;';

function createCode(contents: string) {
    return `${imports}\n${mounting}\nonBeforeUnmount(function () {${contents}});`;
}

tester.run('require-engine-unmount-structure', rule, {
    valid: [
        createCode(cleanup),
        createCode(`saveDraft(); ${cleanup} observer.disconnect();`),
        createCode('engine?.destroy(); // Clear the destroyed instance.\nengine = null;'),
        createCode("engine?.['destroy'](); engine = null;"),
        createCode('(engine as CanvasEngine | null)?.destroy(); engine = null;'),
        createCode(cleanup).replace('onMounted, onBeforeUnmount', 'onMounted, onBeforeUnmount as beforeUnmount')
            .replace('onBeforeUnmount(function', 'beforeUnmount(function'),
        createCode(cleanup).replace('{createCanvas}', '{createCanvas as createSurface}')
            .replace('createCanvas({', 'createSurface({'),
        createCode(cleanup).replace("{onMounted, onBeforeUnmount} from 'vue'", "* as Vue from 'vue'")
            .replace('onMounted(function', 'Vue.onMounted(function')
            .replace('onBeforeUnmount(function', 'Vue.onBeforeUnmount(function'),
        createCode(cleanup).replace("{createCanvas} from", '* as canvas from')
            .replace('createCanvas({', 'canvas.createCanvas({'),
        createCode(cleanup).replace('let engine = null;', 'const engine = {value: null};')
            .replace('engine = createCanvas', 'engine.value = createCanvas')
            .replace(cleanup, 'engine.value?.destroy(); engine.value = null;'),
        `${imports}\n${mounting}\nfunction cleanupCanvas() {saveDraft(); ${cleanup}} onBeforeUnmount(cleanupCanvas);`,
        `${imports}\n${mounting}\nconst cleanupCanvas = function () {${cleanup}}; onBeforeUnmount(cleanupCanvas);`,
        `${imports}\n${mounting}\nonBeforeUnmount(() => {${cleanup}});`,
        `${imports}\nonBeforeUnmount(function () {${cleanup}});\n${mounting}`,
        `${imports}\nimport {createAudio} from 'workspace-packages/ui-engines/audio';
            let audioEngine = null;
            ${mounting}
            onMounted(function () {audioEngine = createAudio({element: audioElement.value, config: {}});});
            onBeforeUnmount(function () {
                saveDraft();
                ${cleanup}
                audioEngine?.destroy();
                audioEngine = null;
                stopWatching();
            });`,
        'function createCanvas() {} createCanvas({element: canvasElement.value, config: {}});',
        "import {createCanvas} from 'another-package'; createCanvas({element: canvasElement.value, config: {}});",
        "import {createNotifier} from 'workspace-packages/ui-engines/shared/core'; createNotifier(getState);",
        {
            filename: 'Canvas.vue',
            languageOptions: {parser: vueParser, parserOptions: {parser}},
            code: `<script setup lang="ts">${createCode(`saveDraft(); ${cleanup} stopWatching();`)}</script><template><canvas ref="canvasElement" /></template>`,
        },
    ],
    invalid: [
        {code: `${imports}\n${mounting}`, errors: [{messageId: 'cleanup'}], output: null},
        ...[
            '',
            'engine?.destroy();',
            'engine = null;',
            'engine = null; engine?.destroy();',
            'engine?.destroy(); saveDraft(); engine = null;',
            'otherEngine?.destroy(); engine = null;',
            'engine?.destroy(); otherEngine = null;',
            'engine.destroy(); engine = null;',
            'engine?.destroy?.(); engine = null;',
            'engine?.destroy(true); engine = null;',
            'engine?.destroy(); engine = undefined;',
            'engine?.destroy(); engine ??= null;',
            `if (enabled) {${cleanup}}`,
            `function later() {${cleanup}}`,
        ].map(contents => ({code: createCode(contents), errors: [{messageId: 'cleanup' as const}], output: null})),
        {
            code: createCode(cleanup).replace('onBeforeUnmount', 'onUnmounted').replace('onBeforeUnmount', 'onUnmounted'),
            errors: [{messageId: 'cleanup'}],
        },
        {
            code: createCode(cleanup).replace("import {onMounted, onBeforeUnmount} from 'vue';",
                "import {onMounted} from 'vue'; import {onBeforeUnmount} from 'another-package';"),
            errors: [{messageId: 'cleanup'}],
        },
        {
            code: `${imports}\n${mounting}\nfunction other(onBeforeUnmount) {onBeforeUnmount(function () {${cleanup}});}`,
            errors: [{messageId: 'cleanup'}],
        },
        {
            code: createCode('let engine = otherEngine; engine?.destroy(); engine = null;'),
            errors: [{messageId: 'cleanup'}],
        },
        {
            code: createCode(cleanup).replace('engine = createCanvas', 'createCanvas'),
            errors: [{messageId: 'reference'}],
        },
        {
            code: createCode(cleanup).replace('engine = createCanvas', 'const localEngine = createCanvas'),
            errors: [{messageId: 'cleanup'}],
        },
        ...['Audio', 'Draggable', 'Droppable', 'Dropzone', 'Image', 'Pdf', 'Search', 'Selection', 'Video', 'Virtualize'].map(name => ({
            code: `import {create${name === 'Virtualize' ? 'Virtualizer' : name}} from 'workspace-packages/ui-engines/${name.toLowerCase()}';
                let engine = null; engine = create${name === 'Virtualize' ? 'Virtualizer' : name}({element: host, config: {}});`,
            errors: [{messageId: 'cleanup' as const}],
        })),
    ],
});
