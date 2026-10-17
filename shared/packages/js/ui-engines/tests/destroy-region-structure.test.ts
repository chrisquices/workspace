import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/provider/require-destroy-region-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const destroy = `// region ----- Destroy -----
    function destroy() {}
    // endregion`;

function createEngine(contents: string) {
    return `export function createWidget() {
        // region ----- Configuration -----
        // endregion
        // region ----- Init -----
        function init() {}
        // endregion
        // region ----- Event Listeners -----
        // endregion
        // region ----- State -----
        // endregion
        // region ----- Error Handling -----
        // endregion
        ${contents}
        init();

        return {};
    }`;
}

tester.run('require-destroy-region-structure', rule, {
    valid: [
        createEngine(destroy),
        createEngine(`// region ----- Engine Specific -----
            function applyWork() {}
            // endregion
            ${destroy}`),
        createEngine(destroy.replace('function destroy() {}', 'async function destroy() {}')),
        createEngine(destroy.replace('function destroy() {}', `function destroy() {
            // region ----- Destroy -----
            // endregion
        }`)),
        'function createWidget() {}',
    ],
    invalid: [
        {code: createEngine(''), errors: [{messageId: 'structure'}]},
        {
            code: createEngine(destroy.replace('Destroy', 'Tear Down')),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`${destroy}\n// region ----- Other -----\n// endregion`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`${destroy}\n// region ----- Destroy -----\n// endregion`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine('// region ----- Destroy -----'),
            errors: [{messageId: 'closing'}],
        },
        {
            code: createEngine(destroy.replace('function destroy() {}', '')),
            errors: [{messageId: 'method', data: {method: 'destroy'}}],
        },
        {
            code: createEngine(destroy.replace('function destroy() {}', 'function helper() { function destroy() {} }')),
            errors: [{messageId: 'method', data: {method: 'destroy'}}],
        },
        {
            code: createEngine(`${destroy}\nconst outside = 0;`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(destroy).replace('init();', 'start();'),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(destroy).replace('return {};', 'return handle;'),
            errors: [{messageId: 'structure'}],
        },
    ],
});
