import assert from 'node:assert/strict';
import {describe, test} from 'node:test';
import {Linter, RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/provider/require-code-regions.js';
import commentSpacing from '../../../../tooling/eslint/rules/js/require-blank-line-above-comments.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});

function opening(name: string, indent = '    ') {
    const prefix = `// region ----- ${name} `;
    return indent + prefix + '-'.repeat(120 - prefix.length);
}

function createEngine(contents: string, gap = '\n') {
    return `export function createWidget() {

${opening('Init')}${gap}${contents}

    // endregion

    init();

    return {};
}`;
}

const contents = '    const value = 1;\n    function init() {}';

tester.run('require-code-regions', rule, {
    valid: [
        createEngine(contents),
        createEngine('    // Playback\n' + contents),
        createEngine('    /* Playback */\n' + contents),
        createEngine(contents).replaceAll('\n', '\r\n'),
        'function getWidget() {\n// region ----- Other -----\n\nconst value = 1;\n}',
    ],
    invalid: [
        {
            code: createEngine(contents, '\n\n'),
            output: createEngine(contents),
            errors: [{messageId: 'openingPadding'}],
        },
        {
            code: createEngine(contents, '\n  \n\t\n'),
            output: createEngine(contents),
            errors: [{messageId: 'openingPadding'}],
        },
        {
            code: createEngine(contents, '\n\n').replaceAll('\n', '\r\n'),
            output: createEngine(contents).replaceAll('\n', '\r\n'),
            errors: [{messageId: 'openingPadding'}],
        },
        {
            code: createEngine('    function init() {}', '\n\n'),
            output: createEngine('    function init() {}'),
            errors: [{messageId: 'openingPadding'}],
        },
        {
            code: createEngine('    // Playback\n' + contents, '\n\n'),
            output: createEngine('    // Playback\n' + contents),
            errors: [{messageId: 'openingPadding'}],
        },
        {
            code: createEngine('    /* Playback */\n' + contents, '\n\n'),
            output: createEngine('    /* Playback */\n' + contents),
            errors: [{messageId: 'openingPadding'}],
        },
        {
            code: createEngine('    // eslint-disable-next-line no-console\n    console.log(1);\n    function init() {}', '\n\n'),
            output: createEngine('    // eslint-disable-next-line no-console\n    console.log(1);\n    function init() {}'),
            rules: {'no-console': 'error'},
            errors: [{messageId: 'openingPadding'}],
        },
        {
            code: createEngine(`    function init() {
${opening('Playback', '        ')}

        const value = 1;

        // endregion
    }`),
            output: createEngine(`    function init() {
${opening('Playback', '        ')}
        const value = 1;

        // endregion
    }`),
            errors: [{messageId: 'openingPadding'}],
        },
    ],
});

test('opening padding fixes agree with comment spacing and preserve other comment gaps', function () {
    const linter = new Linter();
    const config = [{
        files: ['**/*.ts'],
        languageOptions: {parser},
        plugins: {local: {rules: {regions: rule, comments: commentSpacing}}},
        rules: {'local/regions': 'error', 'local/comments': 'error'},
    }];
    const code = createEngine('    /* Playback */\n    const value = 1;\n    /* Another comment */\n    function init() {}', '\n\n');
    const expected = createEngine('    /* Playback */\n    const value = 1;\n\n    /* Another comment */\n    function init() {}');
    const result = linter.verifyAndFix(code, config, {filename: 'fixture.ts'});
    assert.equal(result.output, expected);
    assert.deepEqual(result.messages, []);
    const repeated = linter.verifyAndFix(result.output, config, {filename: 'fixture.ts'});
    assert.equal(repeated.fixed, false);
    assert.deepEqual(repeated.messages, []);
});
