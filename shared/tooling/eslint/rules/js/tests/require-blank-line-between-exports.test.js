import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import rule from '../require-blank-line-between-exports.js';
import requireBlankLineAboveComments from '../require-blank-line-above-comments.js';
import noConsecutiveBlankLines from '../no-consecutive-blank-lines.js';

const projectRequire = createRequire(new URL('../../../../../packages/js/package.json', import.meta.url));
const {ESLint, Linter, RuleTester} = projectRequire('eslint');
const parser = projectRequire('@typescript-eslint/parser');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});

tester.run('require-blank-line-between-exports', rule, {
    valid: [
        'export const first = 1;\n\nexport const second = 2;',
        'export const first = 1;\n \t\nexport default 2;',
        'export type First = string;\n\nexport interface Second {}',
        'export const first = 1;\nconst second = 2;\nexport {second};',
        'export const first = 1;\n\n/** Second export. */\nexport const second = 2;',
        "export * from 'first';\n\nexport * from 'second';",
        'const first = 1;\nexport {first};',
    ],
    invalid: [
        {
            code: 'export const first = 1;\nexport const second = 2;',
            output: 'export const first = 1;\n\nexport const second = 2;',
            errors: [{messageId: 'spacing', line: 2}],
        },
        {
            code: 'export {}; export {};',
            output: 'export {}; \n\nexport {};',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: "export * from 'first';\nexport {second} from 'second';\nexport default 3;",
            output: "export * from 'first';\n\nexport {second} from 'second';\n\nexport default 3;",
            errors: [{messageId: 'spacing'}, {messageId: 'spacing'}],
        },
        {
            code: 'export function first() {\n    return 1;\n}\nexport class Second {}',
            output: 'export function first() {\n    return 1;\n}\n\nexport class Second {}',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'export type First = string;\nexport interface Second {}',
            output: 'export type First = string;\n\nexport interface Second {}',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'export const first = 1;\n/** Second export. */\nexport const second = 2;',
            output: 'export const first = 1;\n\n/** Second export. */\nexport const second = 2;',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'export const first = 1; // First export.\nexport const second = 2;',
            output: 'export const first = 1; // First export.\n\nexport const second = 2;',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'export const first = 1;\n/** Second\n\n * export. */\nexport const second = 2;',
            output: 'export const first = 1;\n\n/** Second\n\n * export. */\nexport const second = 2;',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'export const first = 1;\n    export const second = 2;',
            output: 'export const first = 1;\n\n    export const second = 2;',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'export const first = 1;\nexport = first;',
            output: 'export const first = 1;\n\nexport = first;',
            errors: [{messageId: 'spacing'}],
        },
        ...['\r\n', '\r', '\u2028', '\u2029'].map(newline => ({
            code: `export const first = 1;${newline}export const second = 2;`,
            output: `export const first = 1;${newline}${newline}export const second = 2;`,
            errors: [{messageId: 'spacing'}],
        })),
    ],
});

test('export spacing fixes agree with comment and consecutive blank line rules', function () {
    const linter = new Linter();
    const config = [{
        plugins: {local: {rules: {exports: rule, comments: requireBlankLineAboveComments, blanks: noConsecutiveBlankLines}}},
        rules: {'local/exports': 'error', 'local/comments': 'error', 'local/blanks': 'error'},
    }];
    const code = 'export const first = 1;\n/** Second export. */\nexport const second = 2;';

    const result = linter.verifyAndFix(code, config);

    assert.equal(result.output, 'export const first = 1;\n\n/** Second export. */\nexport const second = 2;');
    assert.deepEqual(result.messages, []);
    assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
});

test('package configuration enables export spacing for engines and shared helpers', async function () {
    const eslint = new ESLint({
        cwd: fileURLToPath(new URL('../../../../../packages/js/', import.meta.url)),
        overrideConfigFile: fileURLToPath(new URL('../../../packages.config.js', import.meta.url)),
    });

    for (const filePath of ['ui-engines/src/pdf/index.ts', 'ui-engines/src/shared/core.ts']) {
        const config = await eslint.calculateConfigForFile(filePath);

        assert.equal(config.rules['strata/require-blank-line-between-exports'][0], 2);
    }
});
