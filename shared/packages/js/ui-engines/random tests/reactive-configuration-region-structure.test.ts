import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/provider/require-reactive-configuration-region-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const reactive = `// region ----- Reactive Configuration -----
    const configuration = createReactiveConfig({});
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
        ${contents}
    }`;
}

tester.run('require-reactive-configuration-region-structure', rule, {
    valid: [
        createEngine(reactive),
        createEngine(reactive + '\n// region ----- Error Handling -----\n// endregion'),
        'function createWidget() {}',
    ],
    invalid: [
        {code: createEngine(''), errors: [{messageId: 'structure'}]},
        {
            code: createEngine('// region ----- Other -----\n// endregion\n' + reactive),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine('const outside = 0;\n' + reactive),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(reactive + '\n' + reactive.replace('const configuration = createReactiveConfig({});', '')),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine('// region ----- Reactive Configuration -----'),
            errors: [{messageId: 'closing'}],
        },
        {
            code: createEngine(reactive).replace('        // region ----- State -----\n        // endregion\n', ''),
            errors: [{messageId: 'structure'}],
        },
    ],
});
