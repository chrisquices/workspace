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
    valid: [createCode(''), createCode("sources: [{id: 'local', label: 'Local', type: 'static', items: []}], fields: [{name: 'title'}], query: '', filters: [], matchMode: 'fuzzy', caseSensitiveEnabled: false, diacriticSensitiveEnabled: false, minQueryLength: 1, debounceMs: 150, batchSize: 20, onChange(state) {}, onError(error) {}")],
    invalid: [
        {
            code: createCode('onError(error) {}, onChange(state) {}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config'}}],
            output: createCode('onChange(state) {}, onError(error) {}'),
        },
        {
            code: createCode("initialQuery: ''"),
            errors: [{messageId: 'unlisted', data: {name: 'initialQuery', path: 'config'}}],
            output: null,
        },
    ],
});
