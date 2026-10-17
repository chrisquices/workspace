import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-droppable-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createDroppable} from 'workspace-packages/ui-engines/droppable';";
function createCode(config: string) {
    return imports + '\ncreateDroppable({element: element.value, config: {' + config + '}});';
}

tester.run('require-droppable-structure', rule, {
    valid: [createCode(''), createCode("getPayload(event) {return null;}, canDrop(payload, target) {return true;}, dragThreshold: 4, onDrop(payload, target) {}, onChange(state) {}, onError(error) {}")],
    invalid: [
        {
            code: createCode('onError(error) {}, onChange(state) {}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config'}}],
            output: createCode('onChange(state) {}, onError(error) {}'),
        },
    ],
});
