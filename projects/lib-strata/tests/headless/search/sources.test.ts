import assert from "node:assert/strict";
import { test } from "node:test";
import { createSearch } from "workspace-packages/ui-engines/search";
import { createBatch, createDeferred, createFixture, createHost, createItem, getIds, settle, settlePromptly } from "./helpers.ts";

test(
    "search accepts sources incrementally, retains partial success, and reports source errors without storing payloads",
    async function (t) {
        const deferred = createDeferred();
        const cause = new Error("offline");
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("a", "Alpha")],
                },
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults() { return deferred.promise; },
                },
                {
                    id: "failed",
                    label: "Failed",
                    type: "remote",

                    collectResults() { throw cause; },
                },
            ],
        });
        const pending = f.engine.collectResults();

        await settle();

        let state = f.engine.getState();

        assert.deepEqual(getIds(state), ["a"]);
        assert.equal(state.status, "searching");
        assert.equal(state.totalCount, null);
        assert.equal(state.hasSourceErrors, true);
        assert.equal(state.sources[2].failed, true);
        assert.deepEqual(f.errors.map(function (error) { return (error.id); }), ["source-search-failed"]);
        assert.equal(f.errors[0].metadata.cause, cause);
        deferred.resolve(createBatch([createItem("b")], null, 1));
        assert.equal(await pending, true);

        state = f.engine.getState();

        assert.equal(state.status, "ready");
        assert.equal(state.resultCount, 2);
        assert.equal(state.totalCount, null);
        assert.equal(state.isEmpty, false);
        assert.equal(JSON
            .stringify(state)
            .includes("offline"), false);
        assert.deepEqual(state.groups.map(function (group) { return (group.sourceId); }), ["local", "remote", "failed"]);
    },
);
test(
    "search distinguishes idle, pending, successful empty, and all-source failure",
    async function (t) {
        const f = createFixture(t);

        assert.equal(f.engine.getState().isEmpty, false);
        assert.equal(f.engine.getState().status, "idle");

        (f.engine.config.query = "alpha");

        assert.equal(f.engine.getState().status, "waiting");
        assert.equal(f.engine.getState().isEmpty, false);
        await f.engine.collectResults();
        assert.equal(f.engine.getState().status, "ready");
        assert.equal(f.engine.getState().isEmpty, true);
        assert.equal(f.engine.getState().totalCount, 0);

        const failed = createFixture(t, {
            query: "x",
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults() { throw new Error("offline"); },
                },
            ],
        });

        assert.equal(await failed.engine.collectResults(), false);
        assert.equal(failed.engine.getState().status, "error");
        assert.equal(failed.engine.getState().isEmpty, false);
        assert.equal(failed.engine.getState().totalCount, null);
    },
);
test(
    "search passes complete isolated provider requests and paginates without concurrent duplicate cursors",
    async function (t) {
        const requests = [];
        const deferred = createDeferred();
        const filters = [
            {
                field: "tags",
                operator: "includes",
                values: ["docs"],
                mode: "all",
            },
        ];
        const f = createFixture(t, {
            query: "alpha",
            filters: filters,
            results: {
                batchSize: 1,
            },
            matching: {
                mode: "prefix",
                caseSensitive: {
                    enabled: true,
                },
                diacriticSensitive: {
                    enabled: true,
                },
            },
            fields: [
                {
                    name: "title",
                    weight: 3,
                },
            ],
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults(request) {
                        requests.push(request);

                        if (request.cursor === null) {
                            return createBatch([createItem("a")], "second", 2, 0.2);
                        }

                        return deferred.promise;
                    },
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual({
            ...requests[0],
            signal: undefined,
        }, {
            query: "alpha",
            filters: filters,
            fields: [
                {
                    name: "title",
                    weight: 3,
                },
            ],
            matchMode: "prefix",
            resultOrder: "relevance",
            caseSensitive: true,
            diacriticSensitive: true,
            limit: 1,
            cursor: null,
            signal: undefined,
        });
        requests[0].filters[0].values.push("mutated");

        requests[0].fields[0].weight = 500;

        assert.deepEqual(f.engine.getState().filters, filters);
        assert.equal(f.engine.getState().totalCount, 2);

        const first = f.engine.loadMore();
        const second = f.engine.loadMore();

        assert.equal(first, second);
        await settle();
        assert.equal(requests.length, 2);
        assert.equal(requests[1].cursor, "second");
        assert.equal(requests[1].fields[0].weight, 3);
        assert.equal(f.engine.getState().loadingMore, true);
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);
        deferred.resolve(createBatch([createItem("b")], null, 2, 0.9));
        assert.equal(await first, true);
        assert.deepEqual(getIds(f.engine.getState()), ["b", "a"]);
        assert.equal(f.engine.getState().totalCount, 2);
        assert.equal(f.engine.getState().hasMore, false);
        assert.equal(await f.engine.loadMore(), false);
        assert.equal(requests.length, 2);
    },
);
test(
    "search infers a trustworthy count on a terminal page after unknown remote totals",
    async function (t) {
        const f = createFixture(t, {
            query: "a",
            results: {
                batchSize: 1,
            },
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults({ cursor }) {
                        return cursor === null ? createBatch([createItem("a")], "next") : createBatch([createItem("b")]);
                    },
                },
            ],
        });

        await f.engine.collectResults();
        assert.equal(f.engine.getState().totalCount, null);
        await f.engine.loadMore();
        assert.equal(f.engine.getState().totalCount, 2);
    },
);
test(
    "search validates remote batch scores, ids, counts, cursors, and original-text ranges",
    async function (t) {
        const valid = createBatch([createItem("a", "😀 alpha")]);
        const invalid = [
            null,
            {},
            {
                ...valid,
                nextCursor: undefined,
            },
            {
                ...valid,
                nextCursor: "",
            },
            {
                ...valid,
                nextCursor: 1,
            },
            {
                ...valid,
                totalCount: -1,
            },
            {
                ...valid,
                totalCount: 0,
            },
            {
                ...valid,
                totalCount: 1.1,
            },
            {
                ...valid,
                totalCount: 2,
            },
            createBatch([], "next"),
            createBatch([createItem("a"), createItem("a")]),
            {
                ...valid,
                results: [
                    {
                        ...valid.results[0],
                        score: NaN,
                    },
                ],
            },
            {
                ...valid,
                results: [
                    {
                        ...valid.results[0],
                        score: 1.01,
                    },
                ],
            },
            {
                ...valid,
                results: [
                    {
                        ...valid.results[0],
                        score: -0.1,
                    },
                ],
            },
            {
                ...valid,
                results: [
                    {
                        ...valid.results[0],
                        matches: [
                            {
                                field: "other",
                                ranges: [
                                    [0, 1],
                                ],
                            },
                        ],
                    },
                ],
            },
            {
                ...valid,
                results: [
                    {
                        ...valid.results[0],
                        matches: [
                            {
                                field: "title",
                                ranges: [
                                    [1, 2],
                                ],
                            },
                        ],
                    },
                ],
            },
            {
                ...valid,
                results: [
                    {
                        ...valid.results[0],
                        matches: [
                            {
                                field: "title",
                                ranges: [
                                    [0, 30],
                                ],
                            },
                        ],
                    },
                ],
            },
            {
                ...valid,
                results: [
                    {
                        ...valid.results[0],
                        matches: [
                            {
                                field: "title",
                                ranges: [
                                    [3, 5],
                                    [4, 6],
                                ],
                            },
                        ],
                    },
                ],
            },
            {
                ...valid,
                results: [
                    {
                        ...valid.results[0],
                        matches: [
                            {
                                field: "title",
                                ranges: [],
                            },
                        ],
                    },
                ],
            },
        ];

        for (const batch of invalid) {
            const f = createFixture(t, {
                query: "a",
                sources: [
                    {
                        id: "remote",
                        label: "Remote",
                        type: "remote",

                        collectResults() { return batch; },
                    },
                ],
            });

            assert.equal(await f.engine.collectResults(), false, JSON.stringify(batch));
            assert.equal(f.engine.getState().hasSourceErrors, true);
            assert.equal(f.engine.getState().resultCount, 0);
            assert.equal(f.errors.length, 1);
            assert.equal(f.errors[0].id, "source-search-failed");
        }

        const overLimit = createFixture(t, {
            query: "a",
            results: {
                batchSize: 1,
            },
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults() { return createBatch([createItem("a"), createItem("b")]); },
                },
            ],
        });

        assert.equal(await overLimit.engine.collectResults(), false);
    },
);
test(
    "search rejects duplicate accumulated ids, inconsistent totals, and cursor loops while preserving prior pages",
    async function (t) {
        for (const invalid of [createBatch([createItem("a")]), createBatch([createItem("b")], "second"), createBatch([createItem("b")], null, 3)]) {
            let page = 0;
            const f = createFixture(t, {
                query: "a",
                results: {
                    batchSize: 1,
                },
                sources: [
                    {
                        id: "remote",
                        label: "Remote",
                        type: "remote",

                        collectResults() {
                            return page++ === 0 ? createBatch([createItem("a")], "second", 2) : invalid;
                        },
                    },
                ],
            });

            await f.engine.collectResults();
            assert.equal(await f.engine.loadMore(), false);
            assert.deepEqual(getIds(f.engine.getState()), ["a"]);
            assert.equal(f.engine.getState().status, "ready");
            assert.equal(f.engine.getState().hasSourceErrors, true);
            assert.equal(f.engine.getState().hasMore, true);
        }
    },
);
test(
    "search retries failed pages and initial source failures through the public actions",
    async function (t) {
        let failInitial = true;
        let failMore = true;
        const f = createFixture(t, {
            query: "a",
            results: {
                batchSize: 1,
            },
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults({ cursor }) {
                        if (failInitial) {
                            throw new Error("initial");
                        }

                        if (cursor === null) {
                            return createBatch([createItem("a")], "more", 2);
                        }

                        if (failMore) {
                            throw new Error("page");
                        }

                        return createBatch([createItem("b")], null, 2);
                    },
                },
            ],
        });

        assert.equal(await f.engine.collectResults(), false);

        failInitial = false;

        assert.equal(await f.engine.collectResults(), true);
        assert.equal(await f.engine.loadMore(), false);

        failMore = false;

        assert.equal(await f.engine.loadMore(), true);
        assert.equal(f.engine.getState().hasSourceErrors, false);
        assert.equal(f.engine.getState().totalCount, 2);
    },
);
test(
    "search discards stale query and filter responses and settles ignored-abort searches",
    async function (t) {
        const calls = [];
        const f = createFixture(t, {
            query: "first",
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults(request) {
                        const deferred = createDeferred();

                        calls.push({
                            request: request,
                            ...deferred,
                        });

                        return deferred.promise;
                    },
                },
            ],
        });
        const first = f.engine.collectResults();

        await settle();

        (f.engine.config.query = "second");

        assert.equal(calls[0].request.signal.aborted, true);
        assert.equal(await settlePromptly(first), false);

        const second = f.engine.collectResults();

        await settle();

        (f.engine.config.filters = [
            {
                field: "kind",
                operator: "equals",
                value: "doc",
            },
        ]);

        assert.equal(await settlePromptly(second), false);

        const third = f.engine.collectResults();

        await settle();
        calls[2].resolve(createBatch([createItem("current")]));
        assert.equal(await third, true);
        calls[0].resolve(createBatch([createItem("stale")]));
        calls[1].reject(new Error("obsolete rejection"));
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["current"]);
        assert.equal(f.errors.length, 0);
    },
);
test(
    "search cancels obsolete pagination without replacing results from the new query",
    async function (t) {
        const delayed = createDeferred();
        const f = createFixture(t, {
            query: "old",
            results: {
                batchSize: 1,
            },
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults({ query, cursor }) {
                        if (query === "new") {
                            return createBatch([createItem("new")]);
                        }

                        return cursor === null ? createBatch([createItem("old")], "more") : delayed.promise;
                    },
                },
            ],
        });

        await f.engine.collectResults();

        const more = f.engine.loadMore();

        await settle();

        (f.engine.config.query = "new");

        assert.equal(await settlePromptly(more), false);
        await f.engine.collectResults();
        delayed.resolve(createBatch([createItem("stale")]));
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["new"]);
    },
);
test(
    "search live invalidation reconciles additions, removals, and changed fields without restarting other sources",
    async function (t) {
        let items = [createItem("a", "Alpha"), createItem("b", "Alpha")];
        let invalidate;
        let collections = 0;
        let remoteCalls = 0;
        const f = createFixture(t, {
            query: "alpha",
            results: {
                batchSize: 1,
            },
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems() {
                        collections++;
                        return items;
                    },

                    subscribe(callback) {
                        invalidate = callback;
                        return function () { };
                    },
                },
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults() {
                        remoteCalls++;
                        return createBatch([createItem("remote")]);
                    },
                },
            ],
        });

        await f.engine.collectResults();
        await f.engine.loadMore();
        assert.equal(f.engine.getState().resultCount, 3);

        items = [createItem("a", "Other"), createItem("c", "Alpha")];

        invalidate();
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["c", "remote"]);
        assert.equal(collections, 2);
        assert.equal(remoteCalls, 1);
        assert.equal(f.engine.getState().totalCount, 2);
    },
);
test(
    "search live updates supersede initial loads and ignored-abort providers, including repeated invalidation",
    async function (t) {
        const calls = [];
        let invalidate;
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems(request) {
                        const deferred = createDeferred();

                        calls.push({
                            ...deferred,
                            request: request,
                        });

                        return deferred.promise;
                    },

                    subscribe(callback) {
                        invalidate = callback;
                        return function () { };
                    },
                },
            ],
        });
        const pending = f.engine.collectResults();

        await settle();
        invalidate();
        assert.equal(await settlePromptly(pending), false);
        await settle();
        invalidate();
        await settle();
        calls[2].resolve([createItem("current", "Alpha")]);
        await settle();
        calls[0].resolve([createItem("old", "Alpha")]);
        calls[1].reject(new Error("old rejection"));
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["current"]);
        assert.equal(calls[0].request.signal.aborted, true);
        assert.equal(calls[1].request.signal.aborted, true);
        assert.equal(f.errors.length, 0);
    },
);
test(
    "search refreshes live snapshots without a subscription on new searches and keeps pagination stable",
    async function (t) {
        let items = [createItem("a", "Alpha"), createItem("b", "Alpha")];
        let count = 0;
        const f = createFixture(t, {
            query: "alpha",
            results: {
                batchSize: 1,
            },
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems() {
                        count++;
                        return items;
                    },
                },
            ],
        });

        await f.engine.collectResults();
        assert.equal(count, 1);

        items = [createItem("c", "Alpha")];

        await f.engine.loadMore();
        assert.deepEqual(getIds(f.engine.getState()), ["a", "b"]);
        assert.equal(count, 1);
        await f.engine.collectResults();
        assert.equal(count, 2);
        assert.deepEqual(getIds(f.engine.getState()), ["c"]);

        items = [createItem("d", "Beta")];
        (f.engine.config.query = "beta");

        await f.engine.collectResults();
        assert.equal(count, 3);
        assert.deepEqual(getIds(f.engine.getState()), ["d"]);
    },
);
test(
    "search validates live snapshots including null and persists source subscription failures",
    async function (t) {
        for (const invalid of [
            null,
            {},
            [createItem("a"), createItem("a")],
        ]) {
            const f = createFixture(t, {
                query: "a",
                sources: [
                    {
                        id: "live",
                        label: "Live",
                        type: "live",

                        collectItems() { return invalid; },
                    },
                ],
            });

            assert.equal(await f.engine.collectResults(), false);
            assert.equal(f.engine.getState().sources[0].failed, true);
            assert.equal(f.errors.length, 1);
            assert.equal(f.errors[0].id, "source-load-failed");
        }

        const f = createFixture(t, {
            query: "a",
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems() { return [createItem("a")]; },

                    subscribe() { throw new Error("subscribe"); },
                },
            ],
        });

        assert.equal(await f.engine.collectResults(), true);
        assert.equal(f.engine.getState().sources[0].failed, true);
        assert.equal(f.errors[0].id, "source-subscription-failed");
    },
);
test(
    "search handles a subscription that invalidates synchronously during registration",
    async function (t) {
        let count = 0;
        let unsubscriptions = 0;
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems() {
                        count++;
                        return [createItem("a", "Alpha")];
                    },

                    subscribe(invalidate) {
                        invalidate();

                        return function () { return (unsubscriptions++); };
                    },
                },
            ],
        });

        assert.equal(await f.engine.collectResults(), true);
        assert.equal(count, 1);
        await f.engine.destroy();
        assert.equal(unsubscriptions, 1);
    },
);
test(
    "search accepts large valid batches during explicit, automatic, and paginated searches",
    async function () {
        const size = 150000;

        for (const mode of ["explicit", "automatic", "pagination"]) {
            const host = createHost();
            const errors = [];
            const engine = createSearch({
                element: host.input,
                config: {
                    query: "alpha",
                    results: {
                        batchSize: size,
                    },
                    fields: [
                        {
                            name: "title",
                        },
                    ],
                    events: {
                        onError(error) { errors.push(error); },
                    },
                    sources: [
                        {
                            id: "remote",
                            label: "Remote",
                            type: "remote",

                            collectResults({ cursor }) {
                                if (mode === "pagination" && cursor === null) {
                                    return createBatch([createItem("first", "Alpha")], "next", size + 1);
                                }

                                return {
                                    results: Array.from(
                                        {
                                            length: size,
                                        },
                                        function (_, index) {
                                            return (({
                                                item: {
                                                    id: String(index),
                                                    fields: {
                                                        title: "Alpha",
                                                    },
                                                    data: null,
                                                },
                                                score: 0.8,
                                                matches: [],
                                            }));
                                        },
                                    ),
                                    nextCursor: null,
                                    totalCount: size + (mode === "pagination" ? 1 : 0),
                                };
                            },
                        },
                    ],
                },
            });

            try {
                if (mode === "automatic") {
                    host.advance(150);
                    await settle();
                } else {
                    assert.equal(await engine.collectResults(), true, mode);

                    if (mode === "pagination") {
                        assert.equal(await engine.loadMore(), true);
                    }
                }

                const state = engine.getState();

                assert.equal(state.resultCount, size + (mode === "pagination" ? 1 : 0), mode);
                assert.equal(state.totalCount, state.resultCount, mode);
                assert.equal(state.status, "ready", mode);
                assert.equal(state.hasSourceErrors, false, mode);
                assert.equal(state.hasMore, false, mode);
                assert.deepEqual(errors, [], mode);
            } finally {
                await engine.destroy();
            }
        }
    },
);
test(
    "search passes literal phrases and source ordering to remote providers and preserves page order and separate ranges",
    async function (t) {
        const requests = [];
        const f = createFixture(t, {
            query: " aa ",
            matching: {
                mode: "literal",
            },
            results: {
                order: "source",
                batchSize: 1,
            },
            fields: [
                {
                    name: "title",
                },
                {
                    name: "body",
                    weight: 2,
                },
            ],
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults(request) {
                        requests.push(request);

                        return request.cursor === null
                            ? {
                                    results: [
                                        {
                                            item: createItem("z", " aa  aa ", {}, {
                                                body: " aa ",
                                            }),
                                            score: 0.1,
                                            matches: [
                                                {
                                                    field: "body",
                                                    ranges: [
                                                        [0, 4],
                                                    ],
                                                },
                                                {
                                                    field: "title",
                                                    ranges: [
                                                        [0, 4],
                                                        [4, 8],
                                                    ],
                                                },
                                            ],
                                        },
                                    ],
                                    nextCursor: "next",
                                    totalCount: 2,
                                }
                            : {
                                    results: [
                                        {
                                            item: createItem("a", " aa "),
                                            score: 1,
                                            matches: [
                                                {
                                                    field: "title",
                                                    ranges: [
                                                        [0, 4],
                                                    ],
                                                },
                                            ],
                                        },
                                    ],
                                    nextCursor: null,
                                    totalCount: 2,
                                };
                    },
                },
            ],
        });

        await f.engine.collectResults();
        await f.engine.loadMore();
        assert.deepEqual(requests.map(function (request) { return ([request.query, request.matchMode, request.resultOrder, request.cursor]); }), [
            [" aa ", "literal", "source", null],
            [" aa ", "literal", "source", "next"],
        ]);
        assert.deepEqual(getIds(f.engine.getState()), ["z", "a"]);
        assert.deepEqual(f.engine.getState().results[0].matches, [
            {
                field: "title",
                ranges: [
                    [0, 4],
                    [4, 8],
                ],
            },
            {
                field: "body",
                ranges: [
                    [0, 4],
                ],
            },
        ]);
        assert.equal(f.engine.getState().resultCount, 2);
        assert.equal(f.engine.getState().totalCount, 2);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "search rejects missing or malformed remote literal ranges without replacing earlier accepted pages",
    async function (t) {
        const valid = {
            item: createItem("a", "😀aaaa"),
            score: 0.8,
            matches: [
                {
                    field: "title",
                    ranges: [
                        [2, 4],
                        [4, 6],
                    ],
                },
            ],
        };

        for (const matches of [
            [],
            [
                {
                    field: "title",
                    ranges: [
                        [2, 4],
                        [3, 5],
                    ],
                },
            ],
            [
                {
                    field: "title",
                    ranges: [
                        [1, 2],
                    ],
                },
            ],
            [
                {
                    field: "missing",
                    ranges: [
                        [0, 2],
                    ],
                },
            ],
            [
                {
                    field: "title",
                    ranges: [
                        [2, 2],
                    ],
                },
            ],
            [
                {
                    field: "title",
                    ranges: [
                        [4, 6],
                        [2, 4],
                    ],
                },
            ],
        ]) {
            const f = createFixture(t, {
                query: "aa",
                matching: {
                    mode: "literal",
                },
                sources: [
                    {
                        id: "remote",
                        label: "Remote",
                        type: "remote",

                        collectResults({ cursor }) {
                            return cursor === null
                                ? {
                                        results: [valid],
                                        nextCursor: "next",
                                        totalCount: 2,
                                    }
                                : {
                                        results: [
                                            {
                                                ...valid,
                                                item: createItem("b", "😀aaaa"),
                                                matches: matches,
                                            },
                                        ],
                                        nextCursor: null,
                                        totalCount: 2,
                                    };
                        },
                    },
                ],
            });

            await f.engine.collectResults();
            assert.equal(await f.engine.loadMore(), false);
            assert.deepEqual(getIds(f.engine.getState()), ["a"]);
            assert.equal(f.engine.getState().hasMore, true);
            assert.equal(f.engine.getState().hasSourceErrors, true);
            assert.equal(f.errors[0].id, "source-search-failed");
        }
    },
);
test(
    "search remote literal browsing allows absent ranges only for effectively empty queries",
    async function (t) {
        for (const [query, expected] of [
            ["", true],
            ["\u0301", true],
            [" ", false],
            ["a", false],
        ]) {
            const f = createFixture(t, {
                query: query,
                matching: {
                    mode: "literal",
                    minQueryLength: 0,
                },
                sources: [
                    {
                        id: "remote",
                        label: "Remote",
                        type: "remote",

                        collectResults() { return createBatch([createItem("a")]); },
                    },
                ],
            });

            assert.equal(await f.engine.collectResults(), expected, JSON.stringify(query));
            assert.equal(f.engine.getState().hasSourceErrors, !expected);
        }
    },
);
