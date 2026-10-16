import assert from 'node:assert/strict';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {ESLint, RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/provider/require-valid-function-prefixes.js';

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

test('package lint scopes engine names to implementations and keeps general rules on helpers and other packages', async () => {
    const eslint = new ESLint({
        cwd: fileURLToPath(new URL('../../', import.meta.url)),
        overrideConfigFile: fileURLToPath(new URL('../../../../tooling/eslint/packages.config.js', import.meta.url)),
    });

    for (const filePath of ['ui-engines/src/pdf/index.ts', 'ui-engines/src/pdf/types.ts']) {
        const [result] = await eslint.lintText('function fetchVolume() {}', {filePath});
        const messages = result.messages.filter(function (message) {
            return message.ruleId === 'ui-engines/require-valid-function-prefixes';
        });

        assert.equal(messages.length, 1);
        assert.match(messages[0].message, /Function "fetchVolume"/);
    }

    for (const filePath of [
        'ui-engines/tests/example.test.ts',
        'ui-engines/src/pdf/tests/example.test.ts',
        'ui-engines/src/shared/tests/example.test.ts',
        'ui-engines/src/shared/vendor/signalsmith-stretch.ts',
    ]) {
        assert.equal(await eslint.isPathIgnored(filePath), true, filePath);
    }

    for (const filePath of ['ui-engines/src/shared/core.ts', 'inertia-helper/src/index.ts']) {
        assert.equal(await eslint.isPathIgnored(filePath), false);

        const config = await eslint.calculateConfigForFile(filePath);

        assert.equal(config.rules['ui-engines/require-valid-function-prefixes'], undefined);
        assert.equal(config.rules['strata/no-blank-lines-between-imports'][0], 2);
    }
});
