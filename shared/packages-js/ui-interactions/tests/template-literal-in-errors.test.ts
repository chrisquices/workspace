import assert from 'node:assert/strict';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {ESLint, Linter, RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../../../tooling/eslint/rules/ui-interactions/require-template-literal-in-errors.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const errorNames = ['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError'];

tester.run('require-template-literal-in-errors', rule, {
    valid: [
        ...errorNames.map(name => `new ${name}(\`Invalid 'value'.\`);`),
        'new AggregateError([], `Failed.`);',
        'new TypeError(`Invalid ${value}.`);',
        'new Error();',
        'new AggregateError([]);',
        'new CustomError("Failed.");',
        'function createError(TypeError) { return new TypeError("Custom."); }',
        'import {Error} from "custom"; new Error("Custom.");',
        'const globalThis = {Error: factory}; globalThis.Error("Custom.");',
        'new library.Error("Custom.");',
        'new Error(...args);',
        'new AggregateError(...args);',
        'new globalThis.Error(`Failed.`);',
    ],
    invalid: [
        ...errorNames.flatMap(name => [
            {
                code: `new ${name}("Failed.", {cause});`,
                output: `new ${name}(\`Failed.\`, {cause});`,
                errors: [{messageId: 'template', data: {name}}],
            },
            {
                code: `${name}('Failed.');`,
                output: `${name}(\`Failed.\`);`,
                errors: [{messageId: 'template', data: {name}}],
            },
        ]),
        {
            code: 'new AggregateError([new Error(`Cause.`)], "Failed.", {cause});',
            output: 'new AggregateError([new Error(`Cause.`)], `Failed.`, {cause});',
            errors: [{messageId: 'template', data: {name: 'AggregateError'}}],
        },
        {
            code: 'new globalThis.TypeError("Failed.");',
            output: 'new globalThis.TypeError(`Failed.`);',
            errors: [{messageId: 'template'}],
        },
        {
            code: 'globalThis["RangeError"]("Failed.");',
            output: 'globalThis["RangeError"](`Failed.`);',
            errors: [{messageId: 'template'}],
        },
        {
            code: 'new TypeError(("Failed." as string));',
            output: 'new TypeError((`Failed.` as string));',
            errors: [{messageId: 'template'}],
        },
        {
            code: 'new Error("Failed: " + value);',
            output: null,
            errors: [{messageId: 'template'}],
        },
        {
            code: 'new Error(message);',
            output: null,
            errors: [{messageId: 'template'}],
        },
    ],
});

test('autofixes preserve message values and remain stable when applied again', function () {
    const linter = new Linter();
    const config = [{
        plugins: {local: {rules: {errors: rule}}},
        rules: {'local/errors': 'error'},
    }];
    const messages = [
        "createPdf: 'fit' must be 'none', 'width', or 'page'.",
        'A "quoted" message.',
        'A backtick: ` and interpolation text: ${value}.',
        'Backslashes: \\ and \\" and \\${value} and \\`.',
        'Line one\nline two\r\n\t\0\b\f\v',
        '\u2028\u2029\ud800',
        '',
    ];

    for (const message of messages) {
        const code = `new Error(${JSON.stringify(message)}).message`;

        const result = linter.verifyAndFix(code, config);

        assert.equal(result.fixed, true);
        assert.deepEqual(result.messages, []);
        assert.equal(runInNewContext(result.output), message);
        assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
    }
});

test('package configuration enables the rule for engines and shared helpers', async function () {
    const eslint = new ESLint({cwd: fileURLToPath(new URL('../../', import.meta.url))});

    for (const filePath of ['ui-interactions/src/pdf/pdf.ts', 'ui-interactions/src/shared/core.ts']) {
        const config = await eslint.calculateConfigForFile(filePath);

        assert.equal(config.rules['ui-interactions/require-template-literal-in-errors'][0], 2);
    }
});
