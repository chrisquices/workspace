import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-pdf-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createPdf} from 'workspace-packages/ui-engines/pdf';";

function createCode(config: string) {
    return `${imports}\ncreatePdf({element: canvasElement.value, config: {${config}}});`;
}

tester.run('require-pdf-structure', rule, {
    valid: [
        createCode(`source: '/document.pdf'`),
        createCode(`source: '/document.pdf',
    page: 1,
    viewport: {
        element: null,
        fit: 'none',
        rotation: 0,
        zoom: {
            value: 1,
            min: 0.25,
            max: 4,
            step: 1.25
        },
        rendering: {
            pixelRatio: 1,
            maxCanvasPixels: 16777216
        }
    },
    shortcuts: {
        enabled: true
    },
    request: {
        password: '',
        httpHeaders: { 'X-Document-Key': 'example', Authorization: 'Bearer example' },
        withCredentials: false
    },
    events: {
        onChange(state) { showState(state); },
        onError(error) { showError(error); }
    }`),
        "import {createPdf as createDocument} from 'workspace-packages/ui-engines/pdf'; createDocument({element: canvas, config: {source: data, events: {onChange: handleChange, onError: handleError}}});",
        "import * as pdf from 'workspace-packages/ui-engines/pdf'; pdf.createPdf({element: canvas, config: {source: data}});",
        "import {createPdf} from 'another-package'; createPdf(options);",
    ],
    invalid: [
        {code: createCode('onChange() {}, onError() {}'), errors: [{messageId: 'unlisted', data: {name: 'onChange', path: 'config'}}, {messageId: 'unlisted', data: {name: 'onError', path: 'config'}}], output: null},
        {
            code: `${imports}\ncreatePdf({config: {source: data}, element: canvas});`,
            errors: [{messageId: 'options'}],
            output: null,
        },
        {
            code: `${imports}\ncreatePdf({element: canvas, config: settings});`,
            errors: [{messageId: 'config', data: {path: 'config'}}],
            output: null,
        },
        {
            code: createCode('source, ...settings'),
            errors: [{messageId: 'config', data: {path: 'config'}}],
            output: null,
        },
        {
            code: createCode("source: '/document.pdf', events: {onError(error) {showError(error);}, onChange(state) {showState(state);}}"),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config.events'}}],
            output: createCode("source: '/document.pdf', events: {onChange(state) {showState(state);}, onError(error) {showError(error);}}"),
        },
        {
            code: createCode("viewport: {zoom: {value: 2}}, source: '/document.pdf', page: 3"),
            errors: [{messageId: 'order', data: {expected: 'source', actual: 'viewport', path: 'config'}}],
            output: createCode("source: '/document.pdf', page: 3, viewport: {zoom: {value: 2}}"),
        },
        {
            code: createCode('viewport: {zoom: {value: getZoom()}}, source: getSource()'),
            errors: [{messageId: 'order', data: {expected: 'source', actual: 'viewport', path: 'config'}}],
            output: null,
        },
        {
            code: createCode("source: '/document.pdf', initialPage: 1, initialZoom: 1, initialRotation: 0, initialFit: 'none', keyboardShortcuts: true"),
            errors: ['initialPage', 'initialZoom', 'initialRotation', 'initialFit', 'keyboardShortcuts'].map(function (name) {
                return {messageId: 'unlisted', data: {name, path: 'config'}};
            }),
            output: null,
        },
    ],
});
