import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import reporterRule from '../rules/provider/require-shared-error-reporter.js';
import isolationRule from '../rules/provider/require-isolated-consumer-callbacks.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;
const tester = new RuleTester({languageOptions: {parser}});
function createCode(body: string) {
    return `import {createErrorReporter, callConsumer} from 'workspace-packages/ui-engines/shared/core';
        export function createWidget(options) {
            const {config} = options;
            ${body}
        }`;
}

tester.run('require-shared-error-reporter nested events', reporterRule, {
    valid: [
        createCode('const {events} = config;'),
        createCode('const {events: {onError}} = config; const reportError = createErrorReporter(onError);'),
        createCode('const {events: initialEvents = {}} = config; const reportError = createErrorReporter(initialEvents.onError);'),
        createCode('const {events: {onError: failure}} = config; const reportError = createErrorReporter(failure);'),
        createCode('const events = config.events; const failure = events.onError; const reportError = createErrorReporter(failure);'),
    ],
    invalid: [
        {code: createCode('const {onError} = config; const reportError = createErrorReporter(onError);'), errors: [{messageId: 'flat'}]},
        {code: createCode('const failure = config.onError; const reportError = createErrorReporter(failure);'), errors: [{messageId: 'flat'}]},
        {code: createCode('const {events: {onError}} = config;'), errors: [{messageId: 'reporter'}]},
        {code: createCode('const {events: {onError}} = config; const unrelated = {onError() {}}; const reportError = createErrorReporter(unrelated.onError);'), errors: [{messageId: 'reporter'}]},
        {code: createCode('const {events} = config; const {onError} = events; const reportError = createErrorReporter(events.onChange);'), errors: [{messageId: 'reporter'}]},
    ],
});

const typed = new RuleTester({languageOptions: {parser, parserOptions: {
    projectService: {allowDefaultProject: ['tests/callback-fixture.ts']},
    tsconfigRootDir: fileURLToPath(new URL('../', import.meta.url)),
}}});
const filename = fileURLToPath(new URL('callback-fixture.ts', import.meta.url));
function typedCode(body: string) {
    return createCode(body).replace('options)', 'options: {config: {events: {onChange?: (state: unknown) => void; onError?: (error: unknown) => void}}})');
}

typed.run('require-isolated-consumer-callbacks nested events', isolationRule, {
    valid: [
        {filename, code: typedCode('const {events} = config; if (events.onChange) callConsumer(events.onChange, {});')},
        {filename, code: typedCode('const {events} = config; const unrelated = {onChange() {}}; unrelated.onChange();')},
    ],
    invalid: [
        {filename, code: typedCode('config.events.onChange?.({});'), errors: [{messageId: 'isolated'}]},
        {filename, code: typedCode('const {events: initialEvents} = config; initialEvents.onError?.({});'), errors: [{messageId: 'isolated'}]},
        {filename, code: typedCode('const {events: {onChange: callback}} = config; callback?.({});'), errors: [{messageId: 'isolated'}]},
        {filename, code: typedCode('const {events} = config; const callback = events.onChange; callback?.call(null, {});'), errors: [{messageId: 'isolated'}]},
    ],
});


typed.run('require-shared-error-reporter typed nested events', reporterRule, {
    valid: [
        {filename, code: typedCode('const {events} = config; const reportError = createErrorReporter(events.onError);')},
    ],
    invalid: [
        {filename, code: typedCode('const {events} = config;'), errors: [{messageId: 'reporter'}]},
        {filename, code: typedCode('const {events} = config; const reportError = createErrorReporter(events.onChange);'), errors: [{messageId: 'reporter'}]},
    ],
});
