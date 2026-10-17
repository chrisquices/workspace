# Search engine

Import `createSearch` and its public types from `workspace-packages/ui-engines/search`. The factory follows the shared package's `{element, config}` convention. It owns the input query, matching, source lifecycle, and pagination; the component renders `SearchState` and chooses how to activate a result.

Inside a Vue component's setup, bind the input with `ref="searchElement"`:

```ts
import {onBeforeUnmount, onMounted, ref} from 'vue';
import {createSearch} from 'workspace-packages/ui-engines/search';
import type {SearchEngine, SearchItem} from 'workspace-packages/ui-engines/search';

type DocumentRecord = {id: string; title: string; url: string};
const searchElement = ref<HTMLInputElement | null>(null);
let search: SearchEngine<DocumentRecord> | null = null;
const documents: DocumentRecord[] = [
    {id: 'guide', title: 'Getting started', url: '/guide'},
    {id: 'api', title: 'API reference', url: '/api'},
];
const items: SearchItem<DocumentRecord>[] = documents.map(function (document) {
    return {
        id: document.id,
        fields: {title: document.title},
        attributes: {kind: 'document', tags: ['docs'], updated: '2026-10-16'},
        data: document,
    };
});

onMounted(function () {
    if (!searchElement.value) return;

    search = createSearch({
        element: searchElement.value,
        config: {
            sources: [{id: 'documents', label: 'Documents', type: 'static', items: items}],
            fields: [{name: 'title', weight: 3}, {name: 'description'}],
            onChange: render,
            onError(error) {
                console.error(error.id, error.message, error.metadata);
            },
        },
    });

    render(search.getState());
});

onBeforeUnmount(function () {
    search?.destroy();
    search = null;
});
```

`render` is the component's state renderer. It can use `state.results` for a single ranked list or `state.groups` for lists grouped by configured source. All groups remain present, including groups with no loaded results. Each group has `sourceId`, `sourceLabel`, and `results`. Result identity is the pair `(sourceId, item.id)`; different sources may reuse an item ID.

## Configuration and actions

| Option | Default | Contract |
| --- | --- | --- |
| `sources` | Required | Non-empty array with unique source IDs and non-empty labels. |
| `fields` | Required | Non-empty array with unique names; optional positive finite `weight`, default `1`. Missing item fields do not match. |
| `query` | `""` | String synchronized with the input. |
| `filters` | `[]` | Typed filter descriptors below. |
| `matchMode` | `"fuzzy"` | `"fuzzy"`, `"prefix"`, or `"substring"`. |
| `caseSensitiveEnabled` | `false` | Controls Unicode lowercase normalization; insensitive matching also treats Greek sigma variants as equivalent. |
| `diacriticSensitiveEnabled` | `false` | Controls removal of Unicode combining marks. |
| `minQueryLength` | `1` | Minimum normalized, trimmed Unicode code-point length; `0` permits empty-query/filter-only browsing. |
| `debounceMs` | `150` | Finite milliseconds from `0` through `2147483647`. |
| `batchSize` | `20` | Positive safe integer; the page limit **per source**. |
| `onChange`, `onError` | Omitted | Isolated notification callbacks. |

Update settings through `search.config`, including nested object and array changes. Updates are validated before application; the engine handles cancellation, indexing, and scheduling internally.

```ts
function handleSearchChange() {
    if (!search) return;

    search.config.query = 'getting started';
    search.config.matchMode = 'prefix';
}
```

Query/filter changes discard previous pages and schedule a fresh eligible search. Equivalent query/filter assignments produce no notifications. `clearQuery()` and `clearFilters()` return whether they changed the query or filters. `subscribe(listener)` returns an unsubscribe function and uses the same complete, defensive state snapshots as `onChange`; it does not immediately emit an initial snapshot.

`collectResults()` starts an immediate refresh or retry, superseding earlier query work and resetting every source's pagination. It bypasses the debounce but respects minimum length and IME composition. `loadMore()` fetches one next page from each available source and preserves existing results. Concurrent `loadMore()` calls share the pending promise. Both resolve `true` when at least one requested source succeeds; they resolve `false` for no available/eligible work, complete failure, destruction, or a superseding query. A source-only invalidation can cancel that source's contribution while another requested source succeeds.

Input events update the query; composition events suspend searching until composition ends. The engine registers only these input/composition listeners and configured source subscriptions. Keyboard shortcuts, active-result selection, UI markup, styles, and actions belong to the component.

## Local sources and ranking

Static sources use `{id, label, type: 'static', items, weight?}`. Their item descriptors are copied when assigned. Update sources, identities, or static collections through `search.config.sources`; the engine cancels obsolete work and rebuilds its source sessions and indexes. Changes to `fields`, `caseSensitiveEnabled`, and `diacriticSensitiveEnabled` also rebuild them.

Source properties and callbacks may be inherited or non-enumerable, including class methods. The engine captures each declared property and callback when assigned. Provider callbacks retain their original source object as `this`, so instance state and private fields remain available. Mutating the original source object does not update the captured configuration; use `search.config.sources`.

Live sources return complete snapshots through `collectItems({signal})` and may register an invalidation subscription:

```ts
const liveSource = {
    id: 'open-documents',
    label: 'Open documents',
    type: 'live' as const,
    collectItems({signal}: {signal: AbortSignal}) {
        return documentStore.getItems(); // SearchItem<DocumentRecord>[] or a promise
    },
    subscribe(invalidate: () => void) {
        return documentStore.subscribe(invalidate); // must return an unsubscribe function
    },
};
```

Each invalidation supersedes that source's pending collection/search, reconciles additions, changes, and removals by item ID, and refreshes its current first page. Other sources retain their pages and pending requests. Live snapshots must obey the same item contract as static items. After a live snapshot has been searched, the next search collects it again, including explicit `collectResults()` refreshes without a subscription. Initial or already pending collections are reused. Pagination keeps its current snapshot. To observe changes between searches, provide `subscribe` and invoke its invalidation callback.

Local indexing yields to the host between items after approximately 4 ms of work per source and publishes each source's complete index atomically. The `indexing` flag remains true between slices. Query/filter changes and composition can reuse an ongoing index build; source invalidation or destruction cancels it and clears its pending timer. Validation and snapshot capture remain synchronous. One unusually large item or startup work across many sources can exceed the slice budget.

Local searches split the trimmed query on whitespace and require every token to match at least one configured field. Prefix mode matches the beginning of a field or word; substring mode also matches inside words. Fuzzy mode additionally accepts insertion, deletion, substitution, and adjacent transposition errors against word starts: one edit for tokens of 3–5 code points, two for longer tokens. Shorter tokens require a literal match. Fuzzy matching can bridge an accent/case difference as an edit when sensitivity is enabled.

Whole-field exact matches occupy the highest local score band, ordered within that band by field weight. Other matches combine the best weighted field evidence for each query token; a later word-start occurrence takes priority over an earlier match inside a word. Scores are finite numbers in `[0, 1]`; the result's `score` precedes source weighting. The merged list orders by score times source weight, then configured source order, then item ID in code-unit order. Local pages come from this stable local ranking. Later remote pages can move newly loaded results ahead of earlier pages.

Every match has `{field, ranges: [[start, end], ...]}`. Offsets are start-inclusive/end-exclusive **UTF-16 positions in the original item field**, suitable for `original.slice(start, end)`. Canonically equivalent combining sequences match even when their marks appear in a different order. Ranges include the original combining marks and preserve astral characters after normalization. Overlapping local token highlights are merged.

## Filters

All filters are ANDed. They address `item.attributes`, independently of the searchable fields. Attributes may contain strings, finite numbers, booleans, `null`, or arrays of strings. Missing attributes fail the filter. Values are not coerced or case/accent normalized.

```ts
function handleFiltersChange() {
    if (!search) return;

    search.config.filters = [
        {field: 'kind', operator: 'equals', value: 'document'},
        {field: 'tags', operator: 'includes', values: ['docs', 'public'], mode: 'all'},
        {field: 'price', operator: 'range', type: 'number', min: 10, max: 50},
        {field: 'updated', operator: 'range', type: 'date', min: '2026-01-01'},
    ];
}
```

`equals` compares a scalar strictly. `includes` requires a string-array attribute and a non-empty `values` array; `mode: 'any'` requires one listed tag, while `'all'` requires every listed tag. Ranges include their bounds and require at least one bound. Numeric ranges require numeric attributes. Date ranges accept valid `YYYY-MM-DD` dates or canonical UTC `YYYY-MM-DDTHH:mm:ss.sssZ` timestamps in both attributes and bounds. A date-only bound is midnight UTC on that date. Invalid dates, inverted ranges, malformed item descriptors, and malformed configuration are rejected.

## Remote sources and pagination

Remote sources own matching and filtering. `collectResults(request)` receives `query`, a defensive `filters` array, configured `fields` with resolved numeric weights, `matchMode`, sensitivity flags, `limit`, `cursor`, and `signal`:

```ts
import type {SearchSource, SearchBatch} from 'workspace-packages/ui-engines/search';

const remote: SearchSource<DocumentRecord> = {
    id: 'server',
    label: 'All documents',
    type: 'remote',
    weight: 1,
    async collectResults(request) {
        const {signal, ...body} = request;
        const response = await fetch('/api/search', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(body),
            signal: signal,
        });
        if (!response.ok) throw new Error('Search request failed.');
        return await response.json() as SearchBatch<DocumentRecord>;
    },
};
```

A batch is `{results, nextCursor, totalCount?}`. Each result is `{item, score, matches}`; `matches: []` is valid when highlighting is unavailable. The provider must honor the requested matching/filtering options, include no more than `limit` results, return scores in `[0, 1]`, and use the original UTF-16 field offsets. `cursor` is `null` on the first request. Return a non-empty string cursor for another page, or `null` at the end. A nonterminal batch must contain results and advance to an unseen cursor.

The engine validates provider responses, including unique IDs within and across accepted pages, score bounds, configured highlight fields, sorted non-overlapping ranges, cursor cycles, and count consistency. Invalid pages fail that source without adding any of the invalid batch. A failed next page preserves earlier pages and can be retried with `loadMore()`; an accepted cursor cannot be requested twice in the same search.

`totalCount` may be omitted or `null` until known. A supplied count must be a non-negative safe integer, stay consistent across pages, and agree with the terminal cursor. A terminal batch establishes the total as the number of accepted results. Aggregate `state.totalCount` remains `null` until every source has a trustworthy count and no source is failing. `resultCount` always counts loaded results.

## State, ownership, and teardown

State exposes `idle`, `waiting`, `searching`, `ready`, or `error`, plus separate `waiting`, `indexing`, `searching`, and `loadingMore` conditions. Per-source state exposes collection loading, indexing, searching, pagination loading, persistent failure, loaded count, known total, and `hasMore`. `ready` can contain partial source failures. An all-source failure is `error`; `isEmpty` becomes true only after a completed successful search with zero results, no remaining pages, and no source failures.

Runtime source errors arrive through `{id, message, metadata}` in `onError`; error payloads are not retained in state. IDs are `source-load-failed`, `source-search-failed`, and `source-subscription-failed`. Cancellation does not report an error. Throwing notification callbacks and unsubscribe callbacks are isolated through the package's shared consumer helper and reported to the console.

Item descriptors, field/attribute collections, filters, result arrays, groups, and match ranges cross the boundary as defensive copies. **`item.data` remains the application's original `T` by reference.** The engine does not clone, freeze, serialize, or observe mutations inside arbitrary application data; live invalidations should provide new data references when that data needs to cause a rendered update.

Query/filter changes, live invalidation, and teardown abort affected work and discard obsolete responses. Public search promises settle on cancellation even if a provider ignores its signal. `destroy()` is idempotent, removes listeners/subscriptions, clears timers/indexes/results, and never waits for an uncooperative provider. After destruction, config writes have no effect and actions return their neutral values.
