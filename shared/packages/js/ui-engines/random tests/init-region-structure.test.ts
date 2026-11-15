import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/provider/require-init-region-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});

function createEngine(contents: string) {
    return `export function createWidget() {
        // region ----- Configuration -----
        // endregion
        ${contents}
    }`;
}

const init = `// region ----- Init -----
    const value = 0;
    function init() {}
    // endregion`;

tester.run('require-init-region-structure', rule, {
    valid: [
        createEngine(init),
        createEngine(`// An ordinary comment may separate the regions.
            ${init}`),
        createEngine(`// region ----- Init -----
            function init() {
                // region ----- Init -----
                // endregion
            }
            // endregion`),
        `export const createWidget = () => {
            // region ----- Configuration -----
            // endregion
            ${init}
        };`,
        'function createWidget() {}',
        'export function getWidget() {}',
    ],
    invalid: [
        {
            code: createEngine(''),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`// region ----- Instance State -----
                // endregion`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`// region ----- Input Validation -----
                // endregion
                ${init}`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`const outside = 0;
                ${init}`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`${init}
                ${init.replace('const value = 0;', 'const other = 0;')}`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine('// region ----- Init -----'),
            errors: [{messageId: 'closing'}],
        },
        {
            code: createEngine(`// region ----- Init -----
                const value = 0;
                // endregion`),
            errors: [{messageId: 'method'}],
        },
        {
            code: createEngine(`// region ----- Init -----
                // endregion
                function init() {}`),
            errors: [{messageId: 'method'}],
        },
    ],
});
