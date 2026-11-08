import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/provider/require-error-handling-region-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const errorHandling = `// region ----- Error Handling -----
    const reportError = createErrorReporter(onError);
    // endregion`;
const reporterError = {message: /Declare reportError inside Error Handling/};

function createEngine(contents: string) {
    return `import {createErrorReporter} from 'workspace-packages/ui-engines/shared/core';
    export function createWidget(options) {
        // region ----- Configuration -----
        const {config} = options;
        const {events: {onError}} = config;
        // endregion
        // region ----- Init -----
        function init() {}
        // endregion
        // region ----- Event Listeners -----
        // endregion
        // region ----- State -----
        // endregion
        // region ----- Reactive Configuration -----
        // endregion
        ${contents}
    }`;
}

tester.run('require-error-handling-region-structure', rule, {
    valid: [
        createEngine(errorHandling),
        createEngine(errorHandling.replace('createErrorReporter(onError)', 'createErrorReporter(initialEvents.onError)')).replace('const {events: {onError}} = config;', 'const {events: initialEvents = {}} = config;'),
        createEngine(errorHandling.replace('createErrorReporter(onError)', 'createErrorReporter(failure)')).replace('const {events: {onError}} = config;', 'const {events: {onError: failure}} = config;'),
        createEngine(errorHandling.replace('const reportError', 'let reportError')),
        createEngine(errorHandling).replace('{createErrorReporter}', '{createErrorReporter as createReporter}')
            .replace('= createErrorReporter(', '= createReporter('),
        createEngine(errorHandling).replace('{createErrorReporter}', '* as core')
            .replace('= createErrorReporter(', '= core.createErrorReporter('),
        createEngine(errorHandling.replace('// endregion', 'function reportFailure() {}\n// endregion')),
        'function createWidget() {}',
    ],
    invalid: [
        {code: createEngine(errorHandling).replace('const {events: {onError}} = config;', 'const {onError} = config;'), errors: [reporterError]},
        {
            code: createEngine(errorHandling.replace('createErrorReporter(onError)', 'createErrorReporter(unrelated.onError)')).replace('const {events: {onError}} = config;', 'const {events} = config; const unrelated = {};'),
            errors: [reporterError],
        },
        {code: createEngine(''), errors: [{messageId: 'structure'}]},
        {
            code: createEngine(`// region ----- Other -----
                // endregion
                ${errorHandling}`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(errorHandling).replace('        // region ----- Reactive Configuration -----\n        // endregion\n', ''),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`const outside = 0;\n${errorHandling}`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine(`${errorHandling}\n// region ----- Error Handling -----\n// endregion`),
            errors: [{messageId: 'structure'}],
        },
        {
            code: createEngine('// region ----- Error Handling -----'),
            errors: [{messageId: 'closing'}],
        },
        {
            code: createEngine(errorHandling.replace('const reportError = createErrorReporter(onError);', '')),
            errors: [reporterError],
        },
        {
            code: createEngine(errorHandling.replace('const reportError = createErrorReporter(onError);', '')
                + '\nconst reportError = createErrorReporter(onError);'),
            errors: [reporterError],
        },
        {
            code: createEngine(errorHandling).replace('workspace-packages/ui-engines/shared/core', 'another-library'),
            errors: [reporterError],
        },
        {
            code: createEngine(errorHandling.replace('createErrorReporter(onError)', 'createErrorReporter(function () {})')),
            errors: [reporterError],
        },
        {
            code: createEngine(errorHandling.replace('const reportError', 'var reportError')),
            errors: [reporterError],
        },
        {
            code: createEngine(errorHandling.replace('const reportError = createErrorReporter(onError);',
                'function createErrorReporter() {}\nconst reportError = createErrorReporter(onError);')),
            errors: [reporterError],
        },
    ],
});
