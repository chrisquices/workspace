import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSearch} from 'workspace-packages/ui-engines/search';
import {createFixture, createHost, createItem, getIds} from './helpers.ts';

test('search validates options, host capabilities, and each config option at creation', function () {
    const host = createHost();
    const config = {sources: [{id: 'local', label: 'Local', type: 'static', items: []}], fields: [{name: 'title'}]};
    for (const value of [null, undefined, [], 1]) {
        assert.throws(() => createSearch(value), /createSearch: 'options'/);
    }
    for (const value of [null, undefined, [], 1]) {
        assert.throws(() => createSearch({element: host.input, config: value}), /config/);
    }
    assert.throws(() => createSearch({element: {}, config}), /element/);
    for (const invalid of [
        {sources: []}, {sources: null}, {fields: []}, {fields: [{name: ''}]},
        {fields: [{name: 'title', weight: 0}]}, {fields: [{name: 'title'}, {name: 'title'}]},
        {initialQuery: null}, {initialFilters: null}, {matchMode: 'exact'},
        {caseSensitive: 0}, {diacriticSensitive: 'false'}, {minQueryLength: -1}, {minQueryLength: 1.2},
        {debounceMs: Infinity}, {debounceMs: -1}, {debounceMs: 2 ** 31},
        {batchSize: 0}, {batchSize: 1.1}, {onChange: true}, {onError: true},
    ]) assert.throws(() => createSearch({element: host.input, config: {...config, ...invalid}}), TypeError);
    assert.deepEqual(host.registrations, []);
});

test('search validates discriminated source definitions and static item boundaries', function () {
    const host = createHost();
    const valid = {id: 'one', label: 'One', type: 'static', items: [createItem('a')]};
    const invalidSources = [
        null, {}, {...valid, id: ''}, {...valid, label: ''}, {...valid, weight: 0}, {...valid, weight: Infinity},
        {...valid, type: 'other'}, {...valid, items: null}, {...valid, items: [{id: 'a', fields: {title: 'A'}}]},
        {...valid, items: [createItem('a'), createItem('a')]},
        {...valid, items: [createItem('a', 12)]}, {...valid, items: [createItem('a', 'A', {n: NaN})]},
        {...valid, collectItems() { return []; }},
        {id: 'one', label: 'One', type: 'live'},
        {id: 'one', label: 'One', type: 'live', collectItems() { return []; }, subscribe: true},
        {id: 'one', label: 'One', type: 'remote', collectResults: true},
    ];
    for (const source of invalidSources) {
        assert.throws(() => createSearch({element: host.input, config: {sources: [source], fields: [{name: 'title'}]}}), /createSearch:/);
    }
    assert.throws(() => createSearch({element: host.input, config: {sources: [valid, valid], fields: [{name: 'title'}]}}), /unique ids/);
});

test('search validates typed filters at both creation and setter boundaries', function (t) {
    const f = createFixture(t);
    const invalidFilters = [
        null, [null], [{field: '', operator: 'equals', value: 1}],
        [{field: 'x', operator: 'equals', value: undefined}], [{field: 'x', operator: 'equals', value: NaN}],
        [{field: 'x', operator: 'includes', values: [], mode: 'any'}],
        [{field: 'x', operator: 'includes', values: ['a'], mode: 'some'}],
        [{field: 'x', operator: 'range', type: 'number'}],
        [{field: 'x', operator: 'range', type: 'number', min: 2, max: 1}],
        [{field: 'x', operator: 'range', type: 'number', min: '1'}],
        [{field: 'x', operator: 'range', type: 'date', min: '2026-02-30'}],
        [{field: 'x', operator: 'range', type: 'date', min: '2026-02-01', max: '2026-01-01'}],
        [{field: 'x', operator: 'range', type: 'date', min: 'yesterday'}],
        [{field: 'x', operator: 'unknown'}],
    ];
    for (const filters of invalidFilters) assert.throws(() => f.engine.setFilters(filters), /createSearch:/);
    assert.throws(() => f.engine.setQuery(42), /query/);
    assert.throws(() => f.engine.subscribe(null), /listener/);
    assert.deepEqual(f.engine.getState().filters, []);
});

test('search snapshots configured identities, fields, items, and filters while retaining opaque data', async function (t) {
    const item = createItem('a', 'Alpha', {tags: ['a']});
    item.data.circular = item.data;
    const source = {id: 'local', label: 'Local', type: 'static', items: [item]};
    const fields = [{name: 'title', weight: 1}];
    const filters = [{field: 'tags', operator: 'includes', values: ['a'], mode: 'all'}];
    const f = createFixture(t, {sources: [source], fields, initialFilters: filters, initialQuery: 'Alpha'});
    source.id = 'changed';
    source.label = 'Changed';
    source.items.length = 0;
    item.id = 'changed';
    item.fields.title = 'Changed';
    item.attributes.tags.length = 0;
    fields[0].name = 'changed';
    filters[0].values.length = 0;
    assert.equal(await f.engine.collectResults(), true);
    const state = f.engine.getState();
    assert.deepEqual(getIds(state), ['a']);
    assert.equal(state.results[0].sourceId, 'local');
    assert.equal(state.groups[0].sourceLabel, 'Local');
    assert.equal(state.results[0].item.fields.title, 'Alpha');
    assert.equal(state.results[0].item.data, item.data);
});

test('search uses the host realm and has exactly the approved flat handle', async function (t) {
    const f = createFixture(t, {initialQuery: 'x'});
    assert.equal(await f.engine.collectResults(), true);
    assert.ok(f.controllers.length >= 2);
    assert.deepEqual(Object.keys(f.engine), ['getState', 'subscribe', 'setQuery', 'clearQuery', 'setFilters', 'clearFilters', 'collectResults', 'loadMore', 'destroy']);
    assert.deepEqual(f.registrations.map(event => event.type), ['input', 'compositionstart', 'compositionend']);
});
