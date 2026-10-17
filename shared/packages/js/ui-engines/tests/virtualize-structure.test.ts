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
    valid: [createCode(''), createCode("count: 20, getItemKey(index) {return index;}, strategy: 'auto', threshold: 1500, scrollElement: scrollElement.value, overscan: 3, onChange(state) {}, onError(error) {}")],
    invalid: [
        {
            code: createCode('onError(error) {}, onChange(state) {}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config'}}],
            output: createCode('onChange(state) {}, onError(error) {}'),
        },
    ],
});
