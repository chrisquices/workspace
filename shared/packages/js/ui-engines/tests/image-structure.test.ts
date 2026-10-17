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
        createCode(`
            viewport: viewport,
            src: '/image.png',
            canvasWidth: 1000,
            canvasHeight: 800,
            canvasBackgroundColor: '#ffffff',
            fitMode: 'contain',
            zoom: 1,
            pan: {x: 0, y: 0},
            rotation: 0,
            flipHorizontalEnabled: false,
            flipVerticalEnabled: false,
            minZoom: 'fit',
            maxZoom: 8,
            zoomStep: 1.25,
            panBounds: 'contain',
            rotationStep: 90,
            wheelZoomEnabled: true,
            dragPanEnabled: true,
            pinchZoomEnabled: true,
            doubleClickZoomEnabled: true,
            keyboardShortcutsEnabled: true,
            onChange(state) {},
            onError(error) {},
        `),
    ],
    invalid: [
        {
            code: createCode('onError(error) {}, onChange(state) {}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config'}}],
            output: createCode('onChange(state) {}, onError(error) {}'),
        },
        {
            code: createCode('pan: {y: 10, x: 20}'),
            errors: [{messageId: 'order', data: {expected: 'x', actual: 'y', path: 'config.pan'}}],
            output: createCode('pan: {x: 20, y: 10}'),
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
