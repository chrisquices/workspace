import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-virtualize-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createVirtualizer} from 'workspace-packages/ui-engines/virtualize';";
function createCode(config: string) {
    return imports + '\ncreateVirtualizer({element: element.value, config: {' + config + '}});';
}

tester.run('require-virtualize-structure', rule, {
    valid: [createCode(''), createCode(`items: {
        count: 20, getItemKey(index) { return index; }
    },
    layout: {
        strategy: 'auto', threshold: 1500
    },
    viewport: {
        scrollElement: scrollElement.value, overscan: 3
    },
    events: {
        onChange(state) { }, onError(error) { }
    }`)],
    invalid: [
        {code: createCode('onChange() {}, onError() {}'), errors: [{messageId: 'unlisted', data: {name: 'onChange', path: 'config'}}, {messageId: 'unlisted', data: {name: 'onError', path: 'config'}}], output: null},
        {
            code: createCode('events: {onError(error) {}, onChange(state) {}}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config.events'}}],
            output: createCode('events: {onChange(state) {}, onError(error) {}}'),
        },
    ],
});
