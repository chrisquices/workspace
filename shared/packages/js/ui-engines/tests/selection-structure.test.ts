import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-selection-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createSelection} from 'workspace-packages/ui-engines/selection';";

function createCode(config: string) {
    return `${imports}\ncreateSelection({element: selectionElement.value, config: {${config}}});`;
}

tester.run('require-selection-structure', rule, {
    valid: [
        createCode(''),
        createCode(`
            count: 6,
            getItemKey(index) {return items[index].id;},
            mode: 'multi',
            keyboardShortcutsEnabled: true,
            calculateColumnCount() {return 3;},
            marqueeEnabled: true,
            collectIndicesInRect: null,
            itemSelector: '.item',
            onEnter(context) {},
            onFocusRequest(context) {},
            onChange(state) {},
            onError(error) {},
        `),
        `${imports}\ncreateSelection<string>({element: selectionElement.value, config: {count: 3, onChange(state) {}, onError(error) {}}});`,
    ],
    invalid: [
        {
            code: createCode('onError(error) {}, onChange(state) {}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config'}}],
            output: createCode('onChange(state) {}, onError(error) {}'),
        },
        {
            code: createCode("mode: 'multi', count: 4"),
            errors: [{messageId: 'order', data: {expected: 'count', actual: 'mode', path: 'config'}}],
            output: createCode("count: 4, mode: 'multi'"),
        },
        {
            code: createCode('keyboard: true, marquee: true'),
            errors: ['keyboard', 'marquee'].map(function (name) {
                return {messageId: 'unlisted', data: {name, path: 'config'}};
            }),
            output: null,
        },
    ],
});
