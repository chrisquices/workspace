import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-canvas-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;
const tester = new RuleTester({languageOptions: {parser}});
function createCode(config: string) {
    return `import {createCanvas} from 'workspace-packages/ui-engines/canvas';\ncreateCanvas({element: canvas, config: {${config}}});`;
}

tester.run('require-canvas-structure', rule, {
    valid: [
        createCode(''),
        createCode(`readOnly: false, document: {version: 1, background: 'white', shapes: [], groups: []},
            viewport: {camera: {x: 0, y: 0, zoom: 1}, wheel: {mode: 'none'}, zoom: {enabled: true, min: 0.1, max: 5, step: 1.25, pinch: {enabled: true}}, pan: {enabled: true, dragPan: {enabled: true}}, rendering: {pixelRatio: 1}},
            tools: {activeTool: 'select', select: {enabled: true}, hand: {enabled: false}, draw: {enabled: true}, eraser: {enabled: true}, rectangle: {enabled: true}, ellipse: {enabled: true}, diamond: {enabled: true}, triangle: {enabled: true}, line: {enabled: true}, arrow: {enabled: true}, text: {enabled: true}, note: {enabled: true}},
            grid: {enabled: true, size: 20, dot: {color: 'gray', size: 1.5}, fade: {start: 12, end: 4}, snapping: {enabled: true}},
            alignment: {enabled: true, guide: {color: 'red', width: 1, dash: 'dashed', pulse: {duration: 1000, minOpacity: 0.75}}, snapping: {enabled: true, distance: 6}},
            selection: {marquee: 'blue', outline: 'blue', handle: {fill: 'white', border: 'blue', size: 6}},
            shapes: {overlap: {enabled: true}, text: {fontFamily: 'sans-serif', fontWeight: 'normal', fontSize: 24, color: 'black', lineHeight: 1.25, align: 'left'}, fill: 'transparent', stroke: {color: 'black', width: 2, dash: 'solid'}, hover: {fill: 'blue', pulse: {duration: 1000, minOpacity: 0.75}}, selected: {fill: 'red', pulse: {duration: 1000, minOpacity: 1}}, lock: {enabled: true, icon: {enabled: true}}, label: {enabled: true}, groupLabel: {enabled: true}},
            measurements: {enabled: true, system: 'metric', baseUnit: 'm', unitsPerGridSpace: 1, display: 'auto', connector: 'gray'},
            shortcuts: {enabled: true}, history: {enabled: true, limit: 100}, limits: {maxShapes: 100, maxPointsPerShape: 1000, maxTextLength: 100},
            events: {onChange() {}, onError() {}, onShapeDoubleClick() {}, onLabelDoubleClick() {}, onGroupLabelDoubleClick() {}, onLockDoubleClick() {}}`),
    ],
    invalid: [
        {
            code: createCode('viewport: {zoom: {max: 5, min: 0.1}}'),
            errors: [{messageId: 'order', data: {expected: 'min', actual: 'max', path: 'config.viewport.zoom'}}],
            output: createCode('viewport: {zoom: {min: 0.1, max: 5}}'),
        },
        {
            code: createCode('events: {onError() {}, onChange() {}}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config.events'}}],
            output: createCode('events: {onChange() {}, onError() {}}'),
        },
        {
            code: createCode('camera: {}, tool: "select", style: {}, gridEnabled: true, snapping: {}, onChange() {}'),
            errors: ['camera', 'tool', 'style', 'gridEnabled', 'snapping', 'onChange'].map(name => ({messageId: 'unlisted', data: {name, path: 'config'}})),
            output: null,
        },
        {
            code: createCode('measurements: {labels: true, connectorColor: "red"}'),
            errors: ['labels', 'connectorColor'].map(name => ({messageId: 'unlisted', data: {name, path: 'config.measurements'}})),
            output: null,
        },
    ],
});
