import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/provider/require-state-region-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const state = `// region ----- State -----
    function subscribe() {}
    function notify() {}
    function getState() {}
    // endregion`;

function createEngine(contents: string) {
    return `export function createWidget() {
        // region ----- Configuration -----
        // endregion
        // region ----- Init -----
        function init() {}
        // endregion
        // region ----- Event Listeners -----
        const cleanups = [];
        function registerEventListener() {}
        function registerAllEventListeners() {}
        // endregion
        ${contents}
    }`;
}

tester.run('require-state-region-structure', rule, {
    valid: [
        createEngine(state),
        createEngine(`// An ordinary comment may separate the regions.
            ${state}`),
        createEngine(state.replace('function subscribe() {}', 'function subscribe() { return function unsubscribe() {}; }')),
        createEngine(state.replace('function subscribe() {}', 'const notifier = createNotifier(function () { return {}; });\nfunction subscribe() {}')),
        'function createWidget() {}',
    ],
    invalid: [
        {code: createEngine(''), errors: [{messageId: 'structure'}]},
        {
            code: createEngine(`// region ----- Geometry -----
                // endregion
                ${state}`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`const outside = 0;
                ${state}`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`${state}
                // region ----- State -----
                // endregion`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine('// region ----- State -----'),
            errors: [{messageId: 'closing'}],
        },
        {
            code: createEngine(state.replace('function notify() {}', '')),
            errors: [{messageId: 'method', data: {method: 'notify'}}],
        },
        {
            code: createEngine(state.replace('function getState() {}', '') + '\nfunction getState() {}'),
            errors: [{messageId: 'method', data: {method: 'getState'}}],
        },
        {
            code: createEngine(state.replace('function subscribe() {}', '')
                .replace('function notify() {}', 'function notify() { function subscribe() {} }')),
            errors: [{messageId: 'method', data: {method: 'subscribe'}}],
        },
        {
            code: createEngine(state.replace('function notify() {}', 'const notify = function () {};')),
            errors: [{messageId: 'method', data: {method: 'notify'}}],
        },
        {
            code: createEngine(state.replace('function subscribe() {}\n    function notify() {}',
                'function notify() {}\n    function subscribe() {}')),
            errors: [{messageId: 'methodOrder'}],
        },
        {
            code: createEngine(state.replace('function notify() {}\n    function getState() {}',
                'function getState() {}\n    function notify() {}')),
            errors: [{messageId: 'methodOrder'}],
        },
        {
            code: createEngine(state.replace('function notify() {}', 'function other() {}\nfunction notify() {}')),
            errors: [{messageId: 'extraMethod', data: {method: 'other'}}],
        },
        {
            code: createEngine(state.replace('function getState() {}', 'function getState() {}\nconst other = function () {};')),
            errors: [{messageId: 'extraMethod', data: {method: 'other'}}],
        },
        {
            code: createEngine(state.replace('function getState() {}', 'function getState() {}\nconst other = () => {};')),
            errors: [{messageId: 'extraMethod', data: {method: 'other'}}],
        },
        {
            code: createEngine(state.replace('function getState() {}', 'function getState() {}\nconst other = (() => {}) as () => void;')),
            errors: [{messageId: 'extraMethod', data: {method: 'other'}}],
        },
    ],
});
