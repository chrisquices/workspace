import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/provider/require-event-listeners-region-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const listeners = `// region ----- Event Listeners -----
    const cleanups: (() => void)[] = [];
    function registerEventListener() {}
    function registerAllEventListeners() {}
    // endregion`;

function createEngine(contents: string) {
    return `export function createWidget() {
        // region ----- Configuration -----
        // endregion
        // region ----- Init -----
        function init() {}
        // endregion
        ${contents}
    }`;
}

tester.run('require-event-listeners-region-structure', rule, {
    valid: [
        createEngine(listeners),
        createEngine(`// Ordinary comments are allowed between regions.
            ${listeners}`),
        createEngine(`// region ----- Event Listeners -----
            const cleanups = [];
            function registerEventListener() {}
            function registerAllEventListeners() {
                // region ----- Event Listeners -----
                // endregion
            }
            // endregion`),
        'function createWidget() {}',
    ],
    invalid: [
        {code: createEngine(''), errors: [{messageId: 'structure'}]},
        {
            code: createEngine(`// region ----- State -----
                // endregion
                ${listeners}`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`const outside = 0;
                ${listeners}`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`${listeners}
                // region ----- Event Listeners -----
                // endregion`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine('// region ----- Event Listeners -----'),
            errors: [{messageId: 'closing'}],
        },
        {
            code: createEngine(listeners.replace('const cleanups: (() => void)[] = [];', 'let cleanups = [];')),
            errors: [{messageId: 'constant', data: {constant: 'cleanups'}}],
        },
        {
            code: createEngine(listeners.replace('function registerEventListener() {}', '')),
            errors: [{messageId: 'method', data: {method: 'registerEventListener'}}],
        },
        {
            code: createEngine(listeners.replace('function registerAllEventListeners() {}', '')
                + '\nfunction registerAllEventListeners() {}'),
            errors: [{messageId: 'method', data: {method: 'registerAllEventListeners'}}],
        },
        {
            code: createEngine(listeners.replace('function registerEventListener() {}', '')
                .replace('function registerAllEventListeners() {}', `function registerAllEventListeners() {
                    function registerEventListener() {}
                }`)),
            errors: [{messageId: 'method', data: {method: 'registerEventListener'}}],
        },
        {
            code: createEngine(listeners.replace('const cleanups: (() => void)[] = [];', '')
                + '\nconst cleanups = [];'),
            errors: [{messageId: 'constant', data: {constant: 'cleanups'}}],
        },
    ],
});
