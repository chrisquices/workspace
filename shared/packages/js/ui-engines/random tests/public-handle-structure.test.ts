import assert from 'node:assert/strict';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {ESLint, RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/provider/require-public-handle-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});

tester.run('require-public-handle-structure', rule, {
    valid: [
        'export function createWidget() { return {getState: getState, subscribe: subscribe, destroy: destroy}; }',
        'export function createWidget() { return {getState, subscribe, destroy}; }',
        'export function createWidget() { return {getState: getState, subscribe, destroy: destroy}; }',
        'export function createWidget() { return {}; }',
        'function createWidget() { return {nested: {}}; }',
        'export function getValue() { return {nested: {}}; }',
        'export const createWidget = function () { return {getState: getState}; };',
    ],
    invalid: [
        ...[
            '{getState: function () { return getState(); }}',
            '{getState: () => getState()}',
            '{nested: {getState: getState}}',
            '{get getState() { return getState; }}',
            '{set getState(value) {}}',
            '{getState() { return getState(); }}',
            '{...methods}',
            '{[name]: getState}',
            '{getState: methods.getState}',
            '{getState: getState()}',
        ].map(handle => ({
            code: `export function createWidget() { return ${handle}; }`,
            errors: [{messageId: 'property'}],
            output: null,
        })),
        ...['return handle;', 'return;', ''].map(ending => ({
            code: `export function createWidget() { ${ending} }`,
            errors: [{messageId: 'handle'}],
            output: null,
        })),
    ],
});

test('package configuration enables the renamed rule and removes the old rule ID', async function () {
    const eslint = new ESLint({
        cwd: fileURLToPath(new URL('../../', import.meta.url)),
        overrideConfigFile: fileURLToPath(new URL('../../../../tooling/eslint/packages.config.js', import.meta.url)),
    });

    const config = await eslint.calculateConfigForFile('ui-engines/src/pdf/index.ts');

    assert.equal(config.rules['ui-engines/require-public-handle-structure'][0], 2);
    assert.equal(config.rules['ui-engines/require-shorthand-public-handle'], undefined);
});
