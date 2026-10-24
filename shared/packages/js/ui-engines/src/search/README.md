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

`render` is the component's state renderer. It can use `state.results` for a single ordered list or `state.groups` for lists grouped by configured source. All groups remain present, including groups with no loaded results. Each group has `sourceId`, `sourceLabel`, and `results`. Result identity is the pair `(sourceId, item.id)`; different sources may reuse an item ID.

## Configuration and actions

| Option | Default | Contract |
| --- | --- | --- |
| `sources` | Required | Non-empty array with unique source IDs and non-empty labels. |
| `fields` | Required | Non-empty array with unique names; optional positive finite `weight`, default `1`. Missing item fields do not match. |
| `query` | `""` | String synchronized with the input. |
| `filters` | `[]` | Typed filter descriptors below. |
| `matchMode` | `"fuzzy"` | `"fuzzy"`, `"prefix"`, `"substring"`, or `"literal"`. Literal searches the entire query and returns every non-overlapping occurrence. |
| `resultOrder` | `"relevance"` | `"relevance"` or `"source"`, independently of matching mode. |
| `caseSensitiveEnabled` | `false` | Controls Unicode lowercase normalization; insensitive matching also treats Greek sigma variants as equivalent. |
| `diacriticSensitiveEnabled` | `false` | Controls removal of Unicode combining marks. |
| `minQueryLength` | `1` | Minimum normalized Unicode code-point length. Token modes trim the query; literal mode preserves whitespace. `0` permits empty-query/filter-only browsing. |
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

Local matching also yields after approximately 4 ms between items. Literal matching additionally checks the budget between fields and every 4,096 normalized code points within a field, including long scans with no matches. Scans reuse the cached normalized text and preserve partial phrase progress across checkpoints. A source's complete match list is cached atomically before its first page is published; `searching` remains true while its scan is suspended. Query/filter/mode/order changes, composition, invalidation and destruction cancel affected scans and discard their drafts. Query normalization, indexing within one item, token-mode matching within one item, final ranking, and state snapshot copying remain synchronous; the slice budget is cooperative rather than a hard deadline.

Fuzzy, prefix and substring searches split the trimmed query on whitespace and require every token to match at least one configured field. Prefix mode matches the beginning of a field or word; substring mode also matches inside words. Fuzzy mode additionally accepts insertion, deletion, substitution, and adjacent transposition errors against word starts: one edit for tokens of 3–5 code points, two for longer tokens. Shorter tokens require a literal match. Fuzzy matching can bridge an accent/case difference as an edit when sensitivity is enabled.

Whole-field exact matches occupy the highest local score band, ordered within that band by field weight. Other matches combine the best weighted field evidence for each query token; a later word-start occurrence takes priority over an earlier match inside a word. Literal mode scores its phrase as one token using the same evidence and whole-field priority; repeated occurrences do not add relevance. Scores are finite numbers in `[0, 1]`; the result's `score` precedes source weighting. With `resultOrder: 'relevance'`, the merged list orders by score times source weight, then configured source order, then item ID in code-unit order. Local pages come from this stable local ranking. Later remote pages can move newly loaded results ahead of earlier pages.

With `resultOrder: 'source'`, results follow configured source order, then each static/live snapshot's item order or the remote provider's accepted page/result order. Scores and weights do not change that order. Reordering a live snapshot reorders its results while unchanged index entries can be reused. Pagination still loads a page from each available source, so new results from an earlier source can appear before already loaded results from later sources. Changing `resultOrder` resets the search and its pages without rebuilding normalized static fields.

Every match has `{field, ranges: [[start, end], ...]}`. Offsets are start-inclusive/end-exclusive **UTF-16 positions in the original item field**, suitable for `original.slice(start, end)`. Canonically equivalent combining sequences match even when their marks appear in a different order. Ranges include the original combining marks and preserve astral characters after normalization. Overlapping or adjacent local token highlights are merged; literal occurrences remain separate.

## Literal find and occurrence counts

Use the existing source and field model with `matchMode: 'literal'` and `resultOrder: 'source'` for document find. Keep source text in item fields; the engine does not inspect rendered rows or tokens. One whole document can be one item with one text field. Alternatively, supply rows as ordered items when matches should stay within each row. A phrase cannot cross item or field boundaries.

```ts
const search = createSearch({
    element: input,
    config: {
        sources: [{id: 'document', label: 'Document', type: 'static', items: [
            {id: 'text', fields: {text: documentText}, data: null},
        ]}],
        fields: [{name: 'text'}],
        query: '"uid": "abc"',
        matchMode: 'literal',
        resultOrder: 'source',
    },
});
```

Literal mode searches the entire normalized query as a contiguous substring. Quotes and punctuation are ordinary characters. Leading/trailing spaces, repeated spaces, tabs and newlines remain significant. Case and diacritic settings still apply, including canonical equivalence and complete original combining-cluster boundaries. Set both sensitivity options to `true` when case and accents must match. An empty or effectively empty normalized query produces no occurrences; with `minQueryLength: 0`, it still permits filter-only browsing.

Each matching item contains every left-to-right, non-overlapping occurrence in each configured field. Matching fields follow configuration order and their ranges follow text order. Adjacent occurrences are distinct: searching `aa` in `aaaa` returns `[[0, 2], [2, 4]]`; searching `ana` in `banana` returns `[[1, 4]]`. A page never splits an item's occurrences. The component owns active-occurrence selection, keyboard navigation, scrolling and rendering.

`batchSize`, remote `limit`, `resultCount` and `totalCount` count **matching items**, not occurrences. Derive the loaded occurrence count from the literal ranges:

```ts
const state = search.getState();
const loadedOccurrenceCount = state.results.reduce(function (total, result) {
    return total + result.matches.reduce(function (count, match) {
        return count + match.ranges.length;
    }, 0);
}, 0);
const totalOccurrenceCount = state.status === 'ready' && !state.hasMore && !state.hasSourceErrors
    ? loadedOccurrenceCount
    : null;
```

To obtain the full occurrence count for row-based items, load the remaining matching-item pages with `loadMore()`. A document held in one item exposes all of its occurrences in that item's first page. Token-mode ranges are merged highlight evidence, so summing them does not count every text occurrence.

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

Remote sources own matching and filtering. `collectResults(request)` receives `query`, a defensive `filters` array, configured `fields` with resolved numeric weights, `matchMode`, `resultOrder`, sensitivity flags, `limit`, `cursor`, and `signal`:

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

A batch is `{results, nextCursor, totalCount?}`. Each result is `{item, score, matches}`. The provider must honor the requested matching/filtering/order options, include no more than `limit` matching items, return scores in `[0, 1]`, and use the original UTF-16 field offsets. `cursor` is `null` on the first request. Return a non-empty string cursor for another page, or `null` at the end. A nonterminal batch must contain results and advance to an unseen cursor.

For fuzzy/prefix/substring modes, `matches: []` remains valid when highlighting is unavailable. For a nonempty normalized literal query, every result must provide all non-overlapping occurrences in every matching configured field, keeping adjacent ranges separate. The engine rejects missing match evidence and validates field names, sorted non-overlapping ranges and safe UTF-16 boundaries; it does not repeat the remote search to prove that all supplied ranges match the phrase or that none are missing. Completeness, sensitivity and phrase correctness remain provider obligations. Literal match fields are copied into configured field order. Empty-query literal browsing may use `matches: []`. With source ordering, the provider must return items in document order across pages; the engine preserves that order within the source.

The engine validates provider responses, including unique IDs within and across accepted pages, score bounds, configured highlight fields, sorted non-overlapping ranges, cursor cycles, and count consistency. Invalid pages fail that source without adding any of the invalid batch. A failed next page preserves earlier pages and can be retried with `loadMore()`; an accepted cursor cannot be requested twice in the same search.

`totalCount` may be omitted or `null` until known. A supplied count must be a non-negative safe integer, stay consistent across pages, and agree with the terminal cursor. A terminal batch establishes the total as the number of accepted results. Aggregate `state.totalCount` remains `null` until every source has a trustworthy count and no source is failing. `resultCount` always counts loaded results.

## State, ownership, and teardown

State exposes `idle`, `waiting`, `searching`, `ready`, or `error`, plus separate `waiting`, `indexing`, `searching`, and `loadingMore` conditions. Per-source state exposes collection loading, indexing, searching, pagination loading, persistent failure, loaded count, known total, and `hasMore`. `ready` can contain partial source failures. An all-source failure is `error`; `isEmpty` becomes true only after a completed successful search with zero results, no remaining pages, and no source failures.

Runtime source errors arrive through `{id, message, metadata}` in `onError`; error payloads are not retained in state. IDs are `source-load-failed`, `source-search-failed`, and `source-subscription-failed`. Cancellation does not report an error. Throwing notification callbacks and unsubscribe callbacks are isolated through the package's shared consumer helper and reported to the console.

Item descriptors, field/attribute collections, filters, result arrays, groups, and match ranges cross the boundary as defensive copies. **`item.data` remains the application's original `T` by reference.** The engine does not clone, freeze, serialize, or observe mutations inside arbitrary application data; live invalidations should provide new data references when that data needs to cause a rendered update.

Query/filter changes, live invalidation, and teardown abort affected work and discard obsolete responses. Public search promises settle on cancellation even if a provider ignores its signal. `destroy()` is idempotent, removes listeners/subscriptions, clears timers/indexes/results, and never waits for an uncooperative provider. After destruction, config writes have no effect and actions return their neutral values.
