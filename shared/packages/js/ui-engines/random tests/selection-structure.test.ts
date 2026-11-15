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
        createCode(`items: {
        count: 6,
        getItemKey(index) { return items[index].id; },
        selector: '.item',
        calculateColumnCount() { return 3; }
    },
    mode: 'multi',
    shortcuts: {
        enabled: true
    },
    marquee: {
        enabled: true,
        collectIndicesInRect: null
    },
    events: {
        onChange(state) { },
        onError(error) { },
        onEnter(context) { },
        onFocusRequest(context) { }
    }`),
        `${imports}\ncreateSelection<string>({element: selectionElement.value, config: {items: {count: 3}, events: {onChange(state) {}, onError(error) {}}}});`,
    ],
    invalid: [
        {code: createCode('onChange() {}, onError() {}'), errors: [{messageId: 'unlisted', data: {name: 'onChange', path: 'config'}}, {messageId: 'unlisted', data: {name: 'onError', path: 'config'}}], output: null},
        {
            code: createCode('events: {onError(error) {}, onChange(state) {}}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config.events'}}],
            output: createCode('events: {onChange(state) {}, onError(error) {}}'),
        },
        {
            code: createCode("mode: 'multi', items: {count: 4}"),
            errors: [{messageId: 'order', data: {expected: 'items', actual: 'mode', path: 'config'}}],
            output: createCode("items: {count: 4}, mode: 'multi'"),
        },
        {
            code: createCode('keyboard: true, marqueeEnabled: true'),
            errors: ['keyboard', 'marqueeEnabled'].map(function (name) {
                return {messageId: 'unlisted', data: {name, path: 'config'}};
            }),
            output: null,
        },
    ],
});
