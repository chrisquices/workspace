import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-draggable-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createDraggable} from 'workspace-packages/ui-engines/draggable';";
function createCode(config: string) {
    return imports + '\ncreateDraggable({element: element.value, config: {' + config + '}});';
}

tester.run('require-draggable-structure', rule, {
    valid: [createCode(''), createCode(`enabled: true, position: { x: 0, y: 0 }, size: { width: 100, height: 80 },
    drag: {
        handle: null, axis: 'both', bounds: 'parent', threshold: 5
    },
    resize: {
        enabled: true, handles: ['se'],
        limits: {
            minWidth: 0, minHeight: 0, maxWidth: Infinity, maxHeight: Infinity
        },
        aspectRatio: null, edgeSize: 12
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
        {
            code: createCode("resizable: true"),
            errors: [{messageId: 'unlisted', data: {name: 'resizable', path: 'config'}}],
            output: null,
        },
    ],
});
