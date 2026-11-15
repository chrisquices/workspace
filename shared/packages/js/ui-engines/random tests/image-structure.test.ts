import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-image-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createImage} from 'workspace-packages/ui-engines/image';";

function createCode(config: string) {
    return `${imports}\ncreateImage({element: imageElement.value, config: {${config}}});`;
}

tester.run('require-image-structure', rule, {
    valid: [
        createCode(''),
        createCode(`src: '/image.png',
    document: {
        width: 1000,
        height: 800,
        background: '#ffffff'
    },
    viewport: {
        element: viewport,
        fit: 'contain',
        zoom: {
            value: 1,
            min: 'fit',
            max: 8,
            step: 1.25,
            wheel: {
                enabled: true
            },
            pinch: {
                enabled: true
            },
            doubleClick: {
                enabled: true
            }
        },
        pan: {
            offset: { x: 0, y: 0 },
            bounds: 'contain',
            dragPan: {
                enabled: true
            }
        },
        rotation: {
            value: 0,
            step: 90
        },
        flip: {
            horizontal: {
                enabled: false
            },
            vertical: {
                enabled: false
            }
        }
    },
    shortcuts: {
        enabled: true
    },
    events: {
        onChange(state) { },
        onError(error) { }
    }`),
    ],
    invalid: [
        {code: createCode('onChange() {}, onError() {}'), errors: [{messageId: 'unlisted', data: {name: 'onChange', path: 'config'}}, {messageId: 'unlisted', data: {name: 'onError', path: 'config'}}], output: null},
        {
            code: createCode('events: {onError(error) {}, onChange(state) {}}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config.events'}}],
            output: createCode('events: {onChange(state) {}, onError(error) {}}'),
        },
        {
            code: createCode('viewport: {pan: {offset: {y: 10, x: 20}}}'),
            errors: [{messageId: 'order', data: {expected: 'x', actual: 'y', path: 'config.viewport.pan.offset'}}],
            output: createCode('viewport: {pan: {offset: {x: 20, y: 10}}}'),
        },
        {
            code: createCode("canvasBackground: 'white', wheelZoom: true, dragPan: true, pinchZoom: true, doubleClickZoom: true, keyboardShortcuts: true"),
            errors: ['canvasBackground', 'wheelZoom', 'dragPan', 'pinchZoom', 'doubleClickZoom', 'keyboardShortcuts'].map(function (name) {
                return {messageId: 'unlisted', data: {name, path: 'config'}};
            }),
            output: null,
        },
    ],
});
