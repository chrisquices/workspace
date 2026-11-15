import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import vueParser from 'vue-eslint-parser';
import rule from '../rules/consumer/require-engine-mount-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = `import {onMounted} from 'vue';
    import {createCanvas} from 'workspace-packages/ui-engines/canvas';
    const canvasElement = {value: null};`;
const creation = 'createCanvas({element: canvasElement.value, config: {}});';

function createCode(contents: string) {
    return `${imports}\nonMounted(function () {${contents}});`;
}

tester.run('require-engine-mount-structure', rule, {
    valid: [
        createCode(`if (!canvasElement.value) return; ${creation}`),
        createCode(`if (!canvasElement.value)return;${creation}`),
        createCode(`// Comments do not count as statements.\nif (!canvasElement.value) {return;} ${creation}`),
        createCode(`if (!canvasElement['value']) return; ${creation}`),
        createCode(`if (!(canvasElement.value as HTMLCanvasElement | null)) return; ${creation}`),
        createCode(`if (!canvasElement.value) return; if (enabled) {${creation}}`),
        createCode(`if (!canvasElement.value) return; ${creation}`).replace('{onMounted}', '{onMounted as mounted}')
            .replace('onMounted(function', 'mounted(function'),
        createCode(`if (!canvasElement.value) return; ${creation}`).replace('{createCanvas}', '{createCanvas as createSurface}')
            .replace('createCanvas({', 'createSurface({'),
        createCode(`if (!canvasElement.value) return; ${creation}`).replace("{onMounted} from 'vue'", "* as Vue from 'vue'")
            .replace('onMounted(function', 'Vue.onMounted(function'),
        createCode(`if (!canvasElement.value) return; ${creation}`).replace("{createCanvas} from", '* as canvas from')
            .replace('createCanvas({', 'canvas.createCanvas({'),
        `${imports}\nfunction mountCanvas() {if (!canvasElement.value) return; ${creation}} onMounted(mountCanvas);`,
        `${imports}\nconst mountCanvas = function () {if (!canvasElement.value) return; ${creation}}; onMounted(mountCanvas);`,
        `${imports}\nonMounted(() => {if (!canvasElement.value) return; ${creation}});`,
        `${imports}\nimport {createAudio} from 'workspace-packages/ui-engines/audio';
            const audioElement = {value: null};
            onMounted(function () {
                if (!canvasElement.value || !audioElement.value) return;
                ${creation}
                createAudio({element: audioElement.value, config: {}});
            });`,
        'function createCanvas() {} createCanvas({element: canvasElement.value, config: {}});',
        "import {createCanvas} from 'another-package'; createCanvas({element: canvasElement.value, config: {}});",
        "import {createNotifier} from 'workspace-packages/ui-engines/shared/core'; createNotifier(getState);",
        {
            filename: 'Canvas.vue',
            languageOptions: {parser: vueParser, parserOptions: {parser}},
            code: `<script setup lang="ts">${createCode(`if (!canvasElement.value) return; ${creation}`)}</script><template><canvas ref="canvasElement" /></template>`,
        },
    ],
    invalid: [
        {code: `${imports}\n${creation}`, errors: [{messageId: 'mounted'}], output: null},
        {code: `${imports}\nfunction createEngine() {${creation}}`, errors: [{messageId: 'mounted'}]},
        {code: createCode(creation), errors: [{messageId: 'guard'}], output: null},
        {
            code: createCode(`prepare(); if (!canvasElement.value) return; ${creation}`),
            errors: [{messageId: 'guard'}],
        },
        {
            code: createCode(`if (!anotherElement.value) return; ${creation}`),
            errors: [{messageId: 'guard'}],
        },
        {
            code: createCode(`if (canvasElement.value) return; ${creation}`),
            errors: [{messageId: 'guard'}],
        },
        {
            code: createCode(`if (!canvasElement.value && disabled) return; ${creation}`),
            errors: [{messageId: 'guard'}],
        },
        {
            code: createCode(`if (!canvasElement.value) {warn();} ${creation}`),
            errors: [{messageId: 'guard'}],
        },
        {
            code: createCode(`if (!canvasElement.value) return ${creation}`),
            errors: [{messageId: 'guard'}],
        },
        {
            code: createCode(`if (!canvasElement.value) return; const host = canvasElement.value; createCanvas({element: host, config: {}});`),
            errors: [{messageId: 'guard'}],
        },
        {
            code: createCode(`if (!canvasElement.value) return; {const canvasElement = otherRef; ${creation}}`),
            errors: [{messageId: 'guard'}],
        },
        {
            code: createCode(`if (!canvasElement.value) return; setTimeout(function () {${creation}});`),
            errors: [{messageId: 'mounted'}],
        },
        {
            code: createCode(`if (!canvasElement.value) return; ${creation}`).replace("{onMounted} from 'vue'", "{onMounted} from 'another-package'"),
            errors: [{messageId: 'mounted'}],
        },
        {
            code: `${imports}\nfunction other(onMounted) {onMounted(function () {if (!canvasElement.value) return; ${creation}});}`,
            errors: [{messageId: 'mounted'}],
        },
        {
            code: createCode(`if (!resolveElement()) return; createCanvas({element: resolveElement(), config: {}});`),
            errors: [{messageId: 'element'}],
        },
        {
            code: createCode(`if (!canvasElement.value) return; createCanvas(options);`),
            errors: [{messageId: 'element'}],
        },
        {
            code: createCode(`if (!canvasElement.value) return; createCanvas({element: canvasElement.value, ...options});`),
            errors: [{messageId: 'element'}],
        },
        ...['Audio', 'Draggable', 'Droppable', 'Dropzone', 'Image', 'Pdf', 'Search', 'Selection', 'Video', 'Virtualize'].map(name => ({
            code: `import {create${name === 'Virtualize' ? 'Virtualizer' : name}} from 'workspace-packages/ui-engines/${name.toLowerCase()}'; create${name === 'Virtualize' ? 'Virtualizer' : name}({element: host, config: {}});`,
            errors: [{messageId: 'mounted' as const}],
        })),
    ],
});
