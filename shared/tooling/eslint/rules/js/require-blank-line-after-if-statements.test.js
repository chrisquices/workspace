import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import rule from './require-blank-line-after-if-statements.js';
import requireBlankLineAboveComments from './require-blank-line-above-comments.js';
import noConsecutiveBlankLines from './no-consecutive-blank-lines.js';

const projectRequire = createRequire(new URL('../../../../packages-js/package.json', import.meta.url));
const {ESLint, Linter, RuleTester} = projectRequire('eslint');
const parser = projectRequire('@typescript-eslint/parser');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});

tester.run('require-blank-line-after-if-statements', rule, {
    valid: [
        'if (ready) run();\n\nfinish();',
        'if (ready) run();\nif (done) finish();',
        'if (ready) run();\n\nif (done) finish();',
        'function getValue() {\n    if (ready) return;\n}',
        'ready ? run() : finish();\ncomplete();',
        'const value = ready ? 1 : 2;\ncomplete();',
        'if (ready) {\n    run();\n} else {\n    finish();\n}',
        'if (ready) run();\n\n// Completion.\nfinish();',
        'if (ready) run(); // Guard.\n\nfinish();',
        'switch (value) { case 1: if (ready) run(); case 2: finish(); }',
        'run();\nif (ready) finish();',
    ],
    invalid: [
        {
            code: 'if (ready) run();\nfinish();',
            output: 'if (ready) run();\n\nfinish();',
            errors: [{messageId: 'spacing', line: 1}],
        },
        {
            code: 'if (ready) run(); finish();',
            output: 'if (ready) run(); \n\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'function getValue() {\n    if (ready) return;\n    finish();\n}',
            output: 'function getValue() {\n    if (ready) return;\n\n    finish();\n}',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) {\n    run();\n} else if (pending) {\n    wait();\n} else {\n    fail();\n}\nfinish();',
            output: 'if (ready) {\n    run();\n} else if (pending) {\n    wait();\n} else {\n    fail();\n}\n\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) run();\nif (done) finish();\ncomplete();',
            output: 'if (ready) run();\nif (done) finish();\n\ncomplete();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) run(); // Guard.\nfinish();',
            output: 'if (ready) run(); // Guard.\n\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) run();\n// Completion.\nfinish();',
            output: 'if (ready) run();\n\n// Completion.\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) run();\n/* Completion.\n\n */\nfinish();',
            output: 'if (ready) run();\n\n/* Completion.\n\n */\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'switch (value) {\n    case 1:\n        if (ready) run();\n        break;\n}',
            output: 'switch (value) {\n    case 1:\n        if (ready) run();\n\n        break;\n}',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'class Example { static {\n    if (ready) run();\n    finish();\n} }',
            output: 'class Example { static {\n    if (ready) run();\n\n    finish();\n} }',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'namespace Example {\n    if (ready) run();\n    finish();\n}',
            output: 'namespace Example {\n    if (ready) run();\n\n    finish();\n}',
            errors: [{messageId: 'spacing'}],
        },
        ...['\r\n', '\r', '\u2028', '\u2029'].map(newline => ({
            code: `if (ready) run();${newline}finish();`,
            output: `if (ready) run();${newline}${newline}finish();`,
            errors: [{messageId: 'spacing'}],
        })),
    ],
});

test('if spacing fixes agree with comment and consecutive blank line rules', function () {
    const linter = new Linter();
    const config = [{
        plugins: {local: {rules: {ifs: rule, comments: requireBlankLineAboveComments, blanks: noConsecutiveBlankLines}}},
        rules: {'local/ifs': 'error', 'local/comments': 'error', 'local/blanks': 'error'},
    }];
    const code = 'if (ready) run();\n// Completion.\nfinish();';

    const result = linter.verifyAndFix(code, config);

    assert.equal(result.output, 'if (ready) run();\n\n// Completion.\nfinish();');
    assert.deepEqual(result.messages, []);
    assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
});

test('package configuration enables if spacing for engines and shared helpers', async function () {
    const eslint = new ESLint({cwd: fileURLToPath(new URL('../../../../packages-js/', import.meta.url))});

    for (const filePath of ['ui-interactions/src/pdf/pdf.ts', 'ui-interactions/src/shared/core.ts']) {
        const config = await eslint.calculateConfigForFile(filePath);

        assert.equal(config.rules['strata/require-blank-line-after-if-statements'][0], 2);
    }
});
