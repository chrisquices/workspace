import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import rule from '../require-character-limit-if-statements.js';

const projectRequire = createRequire(new URL('../../../../../packages/js/package.json', import.meta.url));
const {ESLint, Linter, RuleTester} = projectRequire('eslint');
const parser = projectRequire('@typescript-eslint/parser');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const condition = 'a'.repeat(41);
const exactly60 = `if (${condition}) return false;`;
const exactly61 = `if (${condition}a) return false;`;
const longCondition = 'condition'.repeat(7);
const longIf = `if (${longCondition}) return;`;

tester.run('require-character-limit-if-statements', rule, {
    valid: [
        'function getValue() { if (true) return; }',
        `function getValue() { if (true) return; } // ${'comment'.repeat(12)}`,
        `function getValue() {\n${exactly60}\n}`,
        `function getValue() {\n${' '.repeat(80)}${exactly60}\n}`,
        `function getValue() {\nif (${longCondition}) { return; }\n}`,
        `function getValue() {\nif (${longCondition})\n    return;\n}`,
        `function getValue() {\nif (\n    ${longCondition}\n) return;\n}`,
        `function getValue() {\nif (ready) return '${'😀'.repeat(17)}';\n}`,
    ],
    invalid: [
        {
            code: `function getValue() {\n${exactly61}\n}`,
            output: `function getValue() {\nif (${condition}a) {\n    return false;\n}\n}`,
            errors: [{messageId: 'length', data: {length: 61}}],
        },
        {
            code: `function getValue() {\n    ${longIf}\n}`,
            output: `function getValue() {\n    if (${longCondition}) {\n        return;\n    }\n}`,
            errors: [{messageId: 'length'}],
        },
        {
            code: `function getValue() {\n  ${longIf}\n}`,
            output: `function getValue() {\n  if (${longCondition}) {\n    return;\n  }\n}`,
            errors: [{messageId: 'length'}],
        },
        {
            code: `function getValue() {\r\n\t${longIf}\r\n}`,
            output: `function getValue() {\r\n\tif (${longCondition}) {\r\n\t\treturn;\r\n\t}\r\n}`,
            errors: [{messageId: 'length'}],
        },
        {
            code: `if (${longCondition}) throw new Error('Failed.');`,
            output: `if (${longCondition}) {\n    throw new Error('Failed.');\n}`,
            errors: [{messageId: 'length'}],
        },
        {
            code: `if (${longCondition}) callConsumer(); // Keep this comment.`,
            output: `if (${longCondition}) {\n    callConsumer();\n} // Keep this comment.`,
            errors: [{messageId: 'length'}],
        },
        {
            code: `if (${longCondition}) /* Keep this comment. */ callConsumer();`,
            output: `if (${longCondition}) /* Keep this comment. */ {\n    callConsumer();\n}`,
            errors: [{messageId: 'length'}],
        },
        {
            code: `if (${longCondition}) callConsumer(); else callFallback();`,
            output: `if (${longCondition}) {\n    callConsumer();\n} else callFallback();`,
            errors: [{messageId: 'length'}],
        },
        {
            code: `if (ready) callConsumer(); else if (${longCondition}) callFallback();`,
            output: `if (ready) {\n    callConsumer();\n} else if (${longCondition}) {\n    callFallback();\n}`,
            errors: [{messageId: 'length'}, {messageId: 'length'}],
        },
        {
            code: `if (${longCondition}) function getValue() {}`,
            languageOptions: {sourceType: 'script'},
            output: null,
            errors: [{messageId: 'length'}],
        },
    ],
});

test('fixes preserve dangling else behavior and remain stable on repeated runs', function () {
    const linter = new Linter();
    const config = [{plugins: {local: {rules: {length: rule}}}, rules: {'local/length': 'error'}}];
    const code = `if (${longCondition}) if (inner) result = 'matched'; else result = 'fallback';`;

    const result = linter.verifyAndFix(code, config);

    assert.equal(result.fixed, true);
    assert.deepEqual(result.messages, []);
    assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
    for (const outer of [false, true]) {
        for (const inner of [false, true]) {
            const globals = {[longCondition]: outer, inner, result: 'unchanged'};
            assert.equal(runInNewContext(result.output + '\nresult;', {...globals}), runInNewContext(code + '\nresult;', {...globals}));
        }
    }
});

test('package configuration enables the general if character limit rule', async function () {
    const eslint = new ESLint({
        cwd: fileURLToPath(new URL('../../../../../packages/js/', import.meta.url)),
        overrideConfigFile: fileURLToPath(new URL('../../../packages.config.js', import.meta.url)),
    });

    for (const filePath of ['ui-engines/src/pdf/index.ts', 'ui-engines/src/shared/core.ts']) {
        const config = await eslint.calculateConfigForFile(filePath);

        assert.equal(config.rules['strata/require-character-limit-if-statements'][0], 2);
    }
});
