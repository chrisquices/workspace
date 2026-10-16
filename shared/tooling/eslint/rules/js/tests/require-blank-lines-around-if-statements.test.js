import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import rule from '../require-blank-lines-around-if-statements.js';
import requireBlankLineAboveComments from '../require-blank-line-above-comments.js';
import noConsecutiveBlankLines from '../no-consecutive-blank-lines.js';
import requireCharacterLimitIfStatements from '../require-character-limit-if-statements.js';

const projectRequire = createRequire(new URL('../../../../../packages/js/package.json', import.meta.url));
const {ESLint, Linter, RuleTester} = projectRequire('eslint');
const parser = projectRequire('@typescript-eslint/parser');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});

tester.run('require-blank-lines-around-if-statements', rule, {
    valid: [
        'if (ready) run();\nif (done) finish();',
        'if (ready) run();\n\nif (done) finish();',
        'if (ready) run();\nfinish();',
        'run();\nif (ready) finish();',
        'if (ready) { run(); }\nif (done) { finish(); }',
        'function getValue() {\n    if (ready) return;\n}',
        'function getValue() {\n    if (ready) {\n        return;\n    }\n}',
        'if (ready) {\n    run();\n}\n\nif (done) {\n    finish();\n}',
        'if (ready) run();\n\nif (done) {\n    finish();\n}',
        'if (ready) {\n    run();\n}\n\nif (done) finish();',
        'ready ? run() : finish();\ncomplete();',
        'const value = ready ? 1 : 2;\ncomplete();',
        'if (ready) {\n    run();\n} else if (pending) {\n    wait();\n} else {\n    finish();\n}',
        'if (ready) {\n    if (done) {\n        finish();\n    }\n}',
        'switch (value) { case 1: if (ready) {\n    run();\n} case 2: finish(); }',
        'function getValue() {\n\n    const value = 1;\n    if (ready) return value;\n}',
        'if (ready) {\n\n    if (done) run();\n}',
        'function getValue() {\n\n    // Keep the comment attached.\n    if (ready) {\n        return;\n    }\n}',
        'if (ready) {\n    run();\n} // Guard.\n\nfinish();',
        'if (ready) {\n    run();\n}\n\n// Completion.\nfinish();',
    ],
    invalid: [
        {
            code: 'function validate() {\n    if (first) {\n        fail();\n    }\n    if (second) {\n        fail();\n    }\n}',
            output: 'function validate() {\n    if (first) {\n        fail();\n    }\n\n    if (second) {\n        fail();\n    }\n}',
            errors: [{messageId: 'spacing', data: {position: 'before'}}],
        },
        {
            code: 'run();\nif (ready) {\n    finish();\n}',
            output: 'run();\n\nif (ready) {\n    finish();\n}',
            errors: [{messageId: 'spacing', data: {position: 'before'}}],
        },
        {
            code: 'if (ready) {\n    run();\n}\nfinish();',
            output: 'if (ready) {\n    run();\n}\n\nfinish();',
            errors: [{messageId: 'spacing', data: {position: 'after'}}],
        },
        {
            code: 'start();\nif (ready) {\n    run();\n}\nfinish();',
            output: 'start();\n\nif (ready) {\n    run();\n}\n\nfinish();',
            errors: [{messageId: 'spacing'}, {messageId: 'spacing'}],
        },
        {
            code: 'if (ready) run();\nif (done) {\n    finish();\n}',
            output: 'if (ready) run();\n\nif (done) {\n    finish();\n}',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) {\n    run();\n}\nif (done) finish();',
            output: 'if (ready) {\n    run();\n}\n\nif (done) finish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) {\n    run();\n} finish();',
            output: 'if (ready) {\n    run();\n} \n\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'function validate() {\n    if (ready) {\n        run();\n    } finish();\n}',
            output: 'function validate() {\n    if (ready) {\n        run();\n    } \n\n    finish();\n}',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) {\n    run();\n} else if (pending) {\n    wait();\n} else {\n    fail();\n}\nfinish();',
            output: 'if (ready) {\n    run();\n} else if (pending) {\n    wait();\n} else {\n    fail();\n}\n\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'function validate() {\n\n    if (ready) {\n        fail();\n    }\n}',
            output: 'function validate() {\n    if (ready) {\n        fail();\n    }\n}',
            errors: [{messageId: 'functionPadding'}],
        },
        {
            code: 'function validate() {\n \t\n\n    if (ready) return;\n}',
            output: 'function validate() {\n    if (ready) return;\n}',
            errors: [{messageId: 'functionPadding'}],
        },
        {
            code: 'const validate = () => {\n\n    if (ready) return;\n};',
            output: 'const validate = () => {\n    if (ready) return;\n};',
            errors: [{messageId: 'functionPadding'}],
        },
        {
            code: 'const validate = function () {\n\n    if (ready) return;\n};',
            output: 'const validate = function () {\n    if (ready) return;\n};',
            errors: [{messageId: 'functionPadding'}],
        },
        {
            code: 'class Example {\n    validate() {\n\n        if (ready) return;\n    }\n}',
            output: 'class Example {\n    validate() {\n        if (ready) return;\n    }\n}',
            errors: [{messageId: 'functionPadding'}],
        },
        {
            code: 'if (ready) {\n    run();\n} // Guard.\nfinish();',
            output: 'if (ready) {\n    run();\n} // Guard.\n\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) {\n    run();\n}\n// Completion.\nfinish();',
            output: 'if (ready) {\n    run();\n}\n\n// Completion.\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'start();\n/* Validation.\n\n */\nif (ready) {\n    run();\n}',
            output: 'start();\n\n/* Validation.\n\n */\nif (ready) {\n    run();\n}',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'if (ready) {\n    run();\n} /* Trailing comment.\n   Keep this line. */ finish();',
            output: 'if (ready) {\n    run();\n} /* Trailing comment.\n   Keep this line. */ \n\nfinish();',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'switch (value) {\n    case 1:\n        if (ready) {\n            run();\n        }\n        break;\n}',
            output: 'switch (value) {\n    case 1:\n        if (ready) {\n            run();\n        }\n\n        break;\n}',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'class Example { static {\n    if (ready) {\n        run();\n    }\n    finish();\n} }',
            output: 'class Example { static {\n    if (ready) {\n        run();\n    }\n\n    finish();\n} }',
            errors: [{messageId: 'spacing'}],
        },
        {
            code: 'namespace Example {\n    if (ready) {\n        run();\n    }\n    finish();\n}',
            output: 'namespace Example {\n    if (ready) {\n        run();\n    }\n\n    finish();\n}',
            errors: [{messageId: 'spacing'}],
        },
        ...['\r\n', '\r', '\u2028', '\u2029'].map(newline => ({
            code: ['function validate() {', '', '\tif (ready) {', '\t\trun();', '\t}', '\tfinish();', '}'].join(newline),
            output: ['function validate() {', '\tif (ready) {', '\t\trun();', '\t}', '', '\tfinish();', '}'].join(newline),
            errors: [{messageId: 'spacing'}, {messageId: 'functionPadding'}],
        })),
    ],
});

test('if spacing fixes preserve comments and remain stable with other whitespace rules', function () {
    const linter = new Linter();
    const config = [{
        plugins: {local: {rules: {ifs: rule, comments: requireBlankLineAboveComments, blanks: noConsecutiveBlankLines}}},
        rules: {'local/ifs': 'error', 'local/comments': 'error', 'local/blanks': 'error'},
    }];
    const code = 'if (ready) {\n    run();\n}\n// Completion.\nfinish();';

    const result = linter.verifyAndFix(code, config);

    assert.equal(result.output, 'if (ready) {\n    run();\n}\n\n// Completion.\nfinish();');
    assert.deepEqual(result.messages, []);
    assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
});

test('if spacing fixes keep disable-next-line comments attached to their statements', function () {
    const linter = new Linter();
    const config = [{
        plugins: {local: {rules: {ifs: rule, comments: requireBlankLineAboveComments}}},
        rules: {'local/ifs': 'error', 'local/comments': 'error', 'no-constant-condition': 'error'},
    }];
    const code = 'start();\n// eslint-disable-next-line no-constant-condition\nif (true) {\n    run();\n}';

    const result = linter.verifyAndFix(code, config);

    assert.equal(result.output, 'start();\n\n// eslint-disable-next-line no-constant-condition\nif (true) {\n    run();\n}');
    assert.deepEqual(result.messages, []);
    assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
});

test('long one-line guards become separated blocks without padding the function opening', function () {
    const linter = new Linter();
    const config = [{
        plugins: {local: {rules: {ifs: rule, length: requireCharacterLimitIfStatements}}},
        rules: {'local/ifs': 'error', 'local/length': 'error'},
    }];
    const code = 'function validate() {\n\n    if (first) throw new TypeError("First source must be a non-empty URL.");\n    if (second) throw new TypeError("Second source must be a non-empty URL.");\n}';

    const result = linter.verifyAndFix(code, config);

    assert.equal(result.output, 'function validate() {\n    if (first) {\n        throw new TypeError("First source must be a non-empty URL.");\n    }\n\n    if (second) {\n        throw new TypeError("Second source must be a non-empty URL.");\n    }\n}');
    assert.deepEqual(result.messages, []);
    assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
});

test('package configuration enables if spacing for engines and shared helpers', async function () {
    const eslint = new ESLint({
        cwd: fileURLToPath(new URL('../../../../../packages/js/', import.meta.url)),
        overrideConfigFile: fileURLToPath(new URL('../../../packages.config.js', import.meta.url)),
    });

    for (const filePath of ['ui-engines/src/pdf/index.ts', 'ui-engines/src/shared/core.ts']) {
        const config = await eslint.calculateConfigForFile(filePath);

        assert.equal(config.rules['strata/require-blank-lines-around-if-statements'][0], 2);
        assert.equal(config.rules['strata/require-blank-line-after-if-statements'], undefined);
    }
});
