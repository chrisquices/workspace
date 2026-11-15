import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-search-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createSearch} from 'workspace-packages/ui-engines/search';";
function createCode(config: string) {
    return imports + '\ncreateSearch({element: element.value, config: {' + config + '}});';
}

tester.run('require-search-structure', rule, {
    valid: [createCode(''), createCode(`sources: [{ id: 'local', label: 'Local', type: 'static', items: [] }], fields: [{ name: 'title' }], query: '', filters: [],
    matching: {
        mode: 'fuzzy',
        caseSensitive: {
            enabled: false
        },
        diacriticSensitive: {
            enabled: false
        },
        minQueryLength: 1
    },
    results: {
        order: 'relevance', batchSize: 20
    },
    scheduling: {
        debounceMs: 150
    },
    events: {
        onChange(state) { }, onError(error) { }
    }`), createCode(`matching: {
        mode: 'literal'
    },
    results: {
        order: 'source'
    }`)],
    invalid: [
        {code: createCode('onChange() {}, onError() {}'), errors: [{messageId: 'unlisted', data: {name: 'onChange', path: 'config'}}, {messageId: 'unlisted', data: {name: 'onError', path: 'config'}}], output: null},
        {
            code: createCode('events: {onError(error) {}, onChange(state) {}}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config.events'}}],
            output: createCode('events: {onChange(state) {}, onError(error) {}}'),
        },
        {
            code: createCode("results: {order: 'source'}, matching: {mode: 'literal'}"),
            errors: [{messageId: 'order', data: {expected: 'matching', actual: 'results', path: 'config'}}],
            output: createCode("matching: {mode: 'literal'}, results: {order: 'source'}"),
        },
        {
            code: createCode("initialQuery: ''"),
            errors: [{messageId: 'unlisted', data: {name: 'initialQuery', path: 'config'}}],
            output: null,
        },
    ],
});
