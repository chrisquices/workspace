import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import rule from '../require-explicit-object-properties.js';
import requirePublicHandleStructure from '../../../../../packages/js/ui-engines/rules/provider/require-public-handle-structure.js';

const projectRequire = createRequire(new URL('../../../../../packages/js/package.json', import.meta.url));
const {ESLint, Linter, RuleTester} = projectRequire('eslint');
const parser = projectRequire('@typescript-eslint/parser');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});

tester.run('require-explicit-object-properties', rule, {
    valid: [
        'const value = {data: data, worker: pdfWorker};',
        'const value = {nested: {data: data}};',
        'const value = {[key]: data, ...other};',
        'const {data} = config;',
        'function createWidget({data = 1}) {}',
        '({data} = config);',
        'import {data} from "data"; export {data};',
        'const value = {["__proto__"]: __proto__};',
    ],
    invalid: [
        {
            code: 'const task = library.getDocument({data, worker: pdfWorker});',
            output: 'const task = library.getDocument({data: data, worker: pdfWorker});',
            errors: [{messageId: 'explicit', data: {name: 'data'}}],
        },
        {
            code: 'const value = {data, password, ownerDocument};',
            output: 'const value = {data: data, password: password, ownerDocument: ownerDocument};',
            errors: [{messageId: 'explicit'}, {messageId: 'explicit'}, {messageId: 'explicit'}],
        },
        {
            code: 'const value = {nested: [{data}]};',
            output: 'const value = {nested: [{data: data}]};',
            errors: [{messageId: 'explicit'}],
        },
        {
            code: 'function getState() { return {data}; }',
            output: 'function getState() { return {data: data}; }',
            errors: [{messageId: 'explicit'}],
        },
        {
            code: 'const value = {data /* Keep this comment. */};',
            output: 'const value = {data: data /* Keep this comment. */};',
            errors: [{messageId: 'explicit'}],
        },
        {
            code: 'const value = {\r\n    data,\r\n};',
            output: 'const value = {\r\n    data: data,\r\n};',
            errors: [{messageId: 'explicit'}],
        },
        {
            code: 'const value = {\\u0064ata};',
            output: 'const value = {\\u0064ata: \\u0064ata};',
            errors: [{messageId: 'explicit'}],
        },
        {
            code: 'const value = {__proto__};',
            output: 'const value = {["__proto__"]: __proto__};',
            errors: [{messageId: 'explicit'}],
        },
        {
            code: 'const value = {__proto__: null, __proto__};',
            output: 'const value = {__proto__: null, ["__proto__"]: __proto__};',
            errors: [{messageId: 'explicit'}],
        },
        {
            code: 'const value = {\\u005f_proto__};',
            output: 'const value = {["__proto__"]: \\u005f_proto__};',
            errors: [{messageId: 'explicit'}],
        },
    ],
});

test('autofix preserves __proto__ as an own property without changing the object prototype', function () {
    const linter = new Linter();
    const config = [{plugins: {local: {rules: {explicit: rule}}}, rules: {'local/explicit': 'error'}}];
    const code = 'const __proto__ = {tag: true}; const value = {__proto__};';

    const result = linter.verifyAndFix(code, config);

    assert.equal(result.fixed, true);
    assert.deepEqual(result.messages, []);
    const actual = runInNewContext(result.output + '[Object.getPrototypeOf(value) === Object.prototype, Object.hasOwn(value, "__proto__"), value.__proto__.tag];');
    assert.deepEqual(Array.from(actual), [true, true, true]);
    assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
});

test('shorthand handle fixes satisfy the public handle structure rule', function () {
    const linter = new Linter();
    const config = [{
        plugins: {local: {rules: {explicit: rule, handle: requirePublicHandleStructure}}},
        rules: {'local/explicit': 'error', 'local/handle': 'error'},
    }];
    const code = 'export function createWidget() { function getState() {} function destroy() {} return {getState, destroy}; }';

    const result = linter.verifyAndFix(code, config);

    assert.equal(result.output, 'export function createWidget() { function getState() {} function destroy() {} return {getState: getState, destroy: destroy}; }');
    assert.deepEqual(result.messages, []);
    assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
});

test('package configuration enables explicit object properties for engines and shared helpers', async function () {
    const eslint = new ESLint({
        cwd: fileURLToPath(new URL('../../../../../packages/js/', import.meta.url)),
        overrideConfigFile: fileURLToPath(new URL('../../../packages.config.js', import.meta.url)),
    });

    for (const filePath of ['ui-engines/src/pdf/index.ts', 'ui-engines/src/shared/core.ts']) {
        const config = await eslint.calculateConfigForFile(filePath);

        assert.equal(config.rules['strata/require-explicit-object-properties'][0], 2);
        assert.equal(config.rules['ui-engines/require-explicit-get-state-properties'], undefined);
    }
});
