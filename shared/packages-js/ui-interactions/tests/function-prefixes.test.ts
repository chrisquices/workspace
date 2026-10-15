import assert from 'node:assert/strict';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {ESLint, RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../../../tooling/eslint/rules/ui-interactions/require-valid-function-prefixes.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const allowedNames = [
    'addFiles', 'applyLoop', 'callConsumer', 'clampSeekTime', 'clearFiles',
    'collectDroppedFiles', 'createVideo', 'decreaseVolume', 'deselect',
    'disableComments', 'enableComments', 'enterFullscreen', 'exitFullscreen',
    'findNextVttPayloadLine', 'formatTime', 'getState', 'handleKeyboardShortcut',
    'hasEnded', 'hideComments', 'increaseVolume', 'isPlaying', 'listKeyboardShortcuts',
    'load', 'loadPreviewThumbnails', 'openFilePicker', 'parseVolume',
    'readNextDirectoryBatch', 'registerAllEventListeners', 'removeFile',
    'replaceFile', 'reportError', 'resetPlaybackRate', 'revokeThumbnail',
    'resolvePreviewThumbnailUrl', 'resumeWatchProgress', 'rotateClockwise',
    'saveWatchProgress', 'scrollToIndex', 'seek', 'seekForward', 'select',
    'selectAll', 'setVolume', 'settleWith', 'shouldIgnoreKeyboardShortcut',
    'showComments', 'startAutoplay', 'syncAbLoop', 'togglePlayback',
    'validateConfig', 'zoomIn', 'play', 'pause', 'stop', 'retry', 'destroy',
    'init', 'notify', 'subscribe', 'unsubscribe',
];

tester.run('require-valid-function-prefixes', rule, {
    valid: [
        ...allowedNames.map(name => `function ${name}() {}`),
        'const getVolume = function () {};',
        'const getVolume = () => 1;',
        'const getVolume = function readVolume() {};',
        'const getVolume = (() => 1) satisfies () => number;',
        'items.map(function (item) { return item.id; });',
        'items.map(item => item.id);',
        'export default function () {}',
        'const fetchVolume = 1;',
        'const fetchVolume = getVolume;',
        'type Callback = (value: number) => void;',
        'function getVolume(value: number): number; function getVolume(value: number) { return value; }',
    ],
    invalid: [
        {code: 'function fetchVolume() {}', errors: [{messageId: 'invalid', column: 10}], output: null},
        {code: 'function getaway() {}', errors: [{messageId: 'invalid'}], output: null},
        {code: 'function destroyCache() {}', errors: [{messageId: 'invalid'}], output: null},
        {code: 'function GetVolume() {}', errors: [{messageId: 'invalid'}], output: null},
        {code: 'const fetchVolume = function () {};', errors: [{messageId: 'invalid'}], output: null},
        {code: 'const fetchVolume = () => 1;', errors: [{messageId: 'invalid'}], output: null},
        {code: 'items.map(function fetchVolume() {});', errors: [{messageId: 'invalid'}], output: null},
        {code: 'const getVolume = function fetchVolume() {};', errors: [{messageId: 'invalid'}], output: null},
        {code: 'const fetchVolume = function readVolume() {};', errors: [{messageId: 'invalid'}], output: null},
        {code: 'const fetchVolume = function buildVolume() {};', errors: [{messageId: 'invalid'}, {messageId: 'invalid'}], output: null},
        {code: 'const fetchVolume = (() => 1) as () => number;', errors: [{messageId: 'invalid'}], output: null},
        {code: 'const fetchVolume = (() => 1) satisfies () => number;', errors: [{messageId: 'invalid'}], output: null},
        {code: 'const fetchVolume = (<() => number>(() => 1))!;', errors: [{messageId: 'invalid'}], output: null},
        {code: 'function createWidget() { async function fetchVolume() {} }', errors: [{messageId: 'invalid'}], output: null},
        {code: 'declare function fetchVolume(): number;', errors: [{messageId: 'invalid'}], output: null},
    ],
});

test('package lint enforces names in engine sources and helpers without touching tests, vendor code, or other packages', async () => {
    const eslint = new ESLint({cwd: fileURLToPath(new URL('../../', import.meta.url))});

    for (const filePath of ['ui-interactions/src/pdf/pdf.ts', 'ui-interactions/src/pdf/types.ts', 'ui-interactions/src/shared/core.ts']) {
        const [result] = await eslint.lintText('function fetchVolume() {}', {filePath});
        assert.equal(result.errorCount, 1);
        assert.equal(result.messages[0].ruleId, 'ui-interactions/require-valid-function-prefixes');
        assert.match(result.messages[0].message, /Function "fetchVolume"/);
    }

    for (const filePath of [
        'ui-interactions/tests/example.test.ts',
        'ui-interactions/src/pdf/tests/example.test.ts',
        'ui-interactions/src/shared/tests/example.test.ts',
        'ui-interactions/src/shared/vendor/signalsmith-stretch.ts',
        'inertia-plus/src/index.ts',
    ]) {
        assert.equal(await eslint.isPathIgnored(filePath), true, filePath);
    }
});
