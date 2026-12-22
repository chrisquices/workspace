import assert from "node:assert/strict";
import { test } from "node:test";
import { createSearch } from "workspace-packages/ui-engines/search";
import { createBatch, createDeferred, createFixture, createHost, createItem, getIds, settle, settlePromptly } from "./helpers.ts";

test(
    "search validates options, host capabilities, and each config option at creation",
    function () {
        const host = createHost();
        const config = {
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [],
                },
            ],
            fields: [
                {
                    name: "title",
                },
            ],
        };

        for (const value of [
            null,
            undefined,
            [],
            1,
        ]) {
            assert.throws(function () { return (createSearch(value)); }, /createSearch: 'options'/);
        }

        for (const value of [
            null,
            undefined,
            [],
            1,
        ]) {
            assert.throws(
                function () {
                    return (createSearch({
                        element: host.input,
                        config: value,
                    }));
                },
                /config/,
            );
        }

        assert.throws(
            function () {
                return (createSearch({
                    element: {},
                    config: config,
                }));
            },
            /element/,
        );

        for (const invalid of [
            {
                sources: [],
            },
            {
                sources: null,
            },
            {
                fields: [],
            },
            {
                fields: [
                    {
                        name: "",
                    },
                ],
            },
            {
                fields: [
                    {
                        name: "title",
                        weight: 0,
                    },
                ],
            },
            {
                fields: [
                    {
                        name: "title",
                    },
                    {
                        name: "title",
                    },
                ],
            },
            {
                query: null,
            },
            {
                filters: null,
            },
            {
                matching: {
                    mode: "exact",
                },
            },
            {
                results: {
                    order: "document",
                },
            },
            {
                results: {
                    order: null,
                },
            },
            {
                matching: {
                    caseSensitive: {
                        enabled: 0,
                    },
                },
            },
            {
                matching: {
                    diacriticSensitive: {
                        enabled: "false",
                    },
                },
            },
            {
                matching: {
                    minQueryLength: -1,
                },
            },
            {
                matching: {
                    minQueryLength: 1.2,
                },
            },
            {
                scheduling: {
                    debounceMs: Infinity,
                },
            },
            {
                scheduling: {
                    debounceMs: -1,
                },
            },
            {
                scheduling: {
                    debounceMs: 2 ** 31,
                },
            },
            {
                results: {
                    batchSize: 0,
                },
            },
            {
                results: {
                    batchSize: 1.1,
                },
            },
            {
                events: {
                    onChange: true,
                },
            },
            {
                events: {
                    onError: true,
                },
            },
        ])
            assert.throws(
                function () {
                    return (createSearch({
                        element: host.input,
                        config: {
                            ...config,
                            ...invalid,
                        },
                    }));
                },
                TypeError,
            );

        assert.deepEqual(host.registrations, []);
    },
);
test(
    "search validates discriminated source definitions and static item boundaries",
    function () {
        const host = createHost();
        const valid = {
            id: "one",
            label: "One",
            type: "static",
            items: [createItem("a")],
        };
        const invalidSources = [
            null,
            {},
            {
                ...valid,
                id: "",
            },
            {
                ...valid,
                label: "",
            },
            {
                ...valid,
                weight: 0,
            },
            {
                ...valid,
                weight: Infinity,
            },
            {
                ...valid,
                type: "other",
            },
            {
                ...valid,
                items: null,
            },
            {
                ...valid,
                items: [
                    {
                        id: "a",
                        fields: {
                            title: "A",
                        },
                    },
                ],
            },
            {
                ...valid,
                items: [createItem("a"), createItem("a")],
            },
            {
                ...valid,
                items: [createItem("a", 12)],
            },
            {
                ...valid,
                items: [
                    createItem("a", "A", {
                        n: NaN,
                    }),
                ],
            },
            {
                ...valid,

                collectItems() { return []; },
            },
            {
                id: "one",
                label: "One",
                type: "live",
            },
            {
                id: "one",
                label: "One",
                type: "live",

                collectItems() { return []; },

                subscribe: true,
            },
            {
                id: "one",
                label: "One",
                type: "remote",
                collectResults: true,
            },
        ];

        for (const source of invalidSources) {
            assert.throws(
                function () {
                    return (createSearch({
                        element: host.input,
                        config: {
                            sources: [source],
                            fields: [
                                {
                                    name: "title",
                                },
                            ],
                        },
                    }));
                },
                /createSearch:/,
            );
        }

        assert.throws(
            function () {
                return (createSearch({
                    element: host.input,
                    config: {
                        sources: [valid, valid],
                        fields: [
                            {
                                name: "title",
                            },
                        ],
                    },
                }));
            },
            /unique ids/,
        );
    },
);
test(
    "search validates typed filters at both creation and setter boundaries",
    function (t) {
        const f = createFixture(t);
        const invalidFilters = [
            null,
            [null],
            [
                {
                    field: "",
                    operator: "equals",
                    value: 1,
                },
            ],
            [
                {
                    field: "x",
                    operator: "equals",
                    value: undefined,
                },
            ],
            [
                {
                    field: "x",
                    operator: "equals",
                    value: NaN,
                },
            ],
            [
                {
                    field: "x",
                    operator: "includes",
                    values: [],
                    mode: "any",
                },
            ],
            [
                {
                    field: "x",
                    operator: "includes",
                    values: ["a"],
                    mode: "some",
                },
            ],
            [
                {
                    field: "x",
                    operator: "range",
                    type: "number",
                },
            ],
            [
                {
                    field: "x",
                    operator: "range",
                    type: "number",
                    min: 2,
                    max: 1,
                },
            ],
            [
                {
                    field: "x",
                    operator: "range",
                    type: "number",
                    min: "1",
                },
            ],
            [
                {
                    field: "x",
                    operator: "range",
                    type: "date",
                    min: "2026-02-30",
                },
            ],
            [
                {
                    field: "x",
                    operator: "range",
                    type: "date",
                    min: "2026-02-01",
                    max: "2026-01-01",
                },
            ],
            [
                {
                    field: "x",
                    operator: "range",
                    type: "date",
                    min: "yesterday",
                },
            ],
            [
                {
                    field: "x",
                    operator: "unknown",
                },
            ],
        ];

        for (const filters of invalidFilters)
            assert.throws(function () { return ((f.engine.config.filters = filters)); }, /filters|createSearch:/);

        assert.throws(function () { return ((f.engine.config.query = 42)); }, /query/);
        assert.throws(function () { return ((f.engine.config.matching.mode = "exact")); }, /matching\.mode/);
        assert.throws(function () { return ((f.engine.config.results.order = "document")); }, /results\.order/);
        assert.throws(function () { return (f.engine.subscribe(null)); }, /listener/);
        assert.deepEqual(f.engine.getState().filters, []);
    },
);
test(
    "search switches literal matching and source order independently and resets pages without reindexing static fields",
    async function (t) {
        const f = createFixture(t, {
            query: "alpha beta",
            results: {
                batchSize: 1,
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [
                        createItem("z", "alpha and beta"),
                        createItem("b", "alpha beta twice alpha beta"),
                        createItem("a", "alpha beta"),
                    ],
                },
            ],
        });

        assert.equal(f.engine.config.matching.mode, "fuzzy");
        assert.equal(f.engine.config.results.order, "relevance");
        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);

        f.engine.config.results.order = "source";

        assert.equal(f.engine.getState().resultCount, 0);
        assert.equal(f.engine.getState().totalCount, null);
        assert.equal(f.engine.getState().indexing, false);
        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["z"]);
        assert.equal(f.engine.getState().totalCount, 3);
        await f.engine.loadMore();
        assert.deepEqual(getIds(f.engine.getState()), ["z", "b"]);

        f.engine.config.matching.mode = "literal";

        assert.equal(f.engine.getState().resultCount, 0);
        assert.equal(f.engine.getState().indexing, false);
        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["b"]);
        assert.equal(f.engine.getState().totalCount, 2);
        assert.deepEqual(f.engine.getState().results[0].matches, [
            {
                field: "title",
                ranges: [
                    [0, 10],
                    [17, 27],
                ],
            },
        ]);

        const events = f.events.length;

        f.engine.config.matching.mode = "literal";
        f.engine.config.results.order = "source";

        assert.equal(f.events.length, events);

        f.engine.config.results.order = "relevance";

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "search snapshots configured identities, fields, items, and filters while retaining opaque data",
    async function (t) {
        const item = createItem("a", "Alpha", {
            tags: ["a"],
        });

        item.data.circular = item.data;
        const source = {
            id: "local",
            label: "Local",
            type: "static",
            items: [item],
        };
        const fields = [
            {
                name: "title",
                weight: 1,
            },
        ];
        const filters = [
            {
                field: "tags",
                operator: "includes",
                values: ["a"],
                mode: "all",
            },
        ];
        const f = createFixture(t, {
            sources: [source],
            fields: fields,
            filters: filters,
            query: "Alpha",
        });

        source.id = "changed";
        source.label = "Changed";
        source.items.length = 0;
        item.id = "changed";
        item.fields.title = "Changed";
        item.attributes.tags.length = 0;
        fields[0].name = "changed";
        filters[0].values.length = 0;

        assert.equal(await f.engine.collectResults(), true);

        const state = f.engine.getState();

        assert.deepEqual(getIds(state), ["a"]);
        assert.equal(state.results[0].sourceId, "local");
        assert.equal(state.groups[0].sourceLabel, "Local");
        assert.equal(state.results[0].item.fields.title, "Alpha");
        assert.equal(state.results[0].item.data, item.data);
    },
);
test(
    "search snapshots non-enumerable inherited static source properties",
    async function (t) {
        const item = createItem("a", "Alpha");
        const prototype = Object.defineProperties({}, {
            id: {
                value: "inherited",
                writable: true,
            },
            label: {
                value: "Inherited",
                writable: true,
            },
            type: {
                value: "static",
                writable: true,
            },
            weight: {
                value: 2,
                writable: true,
            },
            items: {
                value: [item],
                writable: true,
            },
        });
        const source = Object.create(prototype);
        const f = createFixture(t, {
            query: "alpha",
            sources: [source],
        });

        prototype.id = "changed";
        prototype.label = "Changed";
        prototype.type = "remote";
        prototype.weight = 0;
        prototype.items.length = 0;
        item.fields.title = "Changed";

        assert.equal(await f.engine.collectResults(), true);

        const state = f.engine.getState();

        assert.deepEqual(getIds(state), ["a"]);
        assert.equal(state.results[0].sourceId, "inherited");
        assert.equal(state.groups[0].sourceLabel, "Inherited");
        assert.equal(state.results[0].item.fields.title, "Alpha");
    },
);
test(
    "search preserves prototype provider callbacks, their receiver, and captured identity",
    async function (t) {
        class RemoteSource {
            #calls = 0;
            #identity = {
                id: "remote",
                label: "Remote",
                weight: 2,
            };

            get id() { return this.#identity.id; }

            get label() { return this.#identity.label; }

            get type() { return "remote"; }

            get weight() { return this.#identity.weight; }

            get calls() { return this.#calls; }

            collectResults() {
                this.#calls++;
                return createBatch([createItem("remote-item", "Alpha")], null, 1, 0.8);
            }

            changeIdentity() {
                this.#identity = {
                    id: "changed",
                    label: "Changed",
                    weight: 0.1,
                };
            }
        }
        const source = new RemoteSource();
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                source,
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("local-item", "Alpha")],
                },
            ],
        });

        source.changeIdentity();

        source.collectResults = function () { throw new Error("A replacement callback must not run."); };

        assert.equal(await f.engine.collectResults(), true);
        assert.equal(source.calls, 1);

        const state = f.engine.getState();

        assert.deepEqual(getIds(state), ["remote-item", "local-item"]);
        assert.equal(state.results[0].sourceId, "remote");
        assert.equal(state.groups[0].sourceLabel, "Remote");
        assert.deepEqual(f.errors, []);
    },
);
test(
    "search retains class live callbacks and subscription cleanup after caller mutations",
    async function (t) {
        class LiveSource {
            id = "live";
            label = "Live";
            type = "live";
            #items = [createItem("a", "Alpha")];
            #invalidate;
            #collections = 0;
            #subscriptions = 0;
            #unsubscriptions = 0;

            get collections() { return this.#collections; }

            get subscriptions() { return this.#subscriptions; }

            get unsubscriptions() { return this.#unsubscriptions; }

            collectItems() {
                this.#collections++;
                return this.#items;
            }

            subscribe(invalidate) {
                this.#subscriptions++;
                this.#invalidate = invalidate;
                return () => { this.#unsubscriptions++; };
            }

            update(items) {
                this.#items = items;

                this.#invalidate();
            }
        }
        const source = new LiveSource();
        const f = createFixture(t, {
            query: "alpha",
            sources: [source],
        });

        source.id = "changed";
        source.label = "Changed";
        source.type = "remote";
        source.collectItems = function () { throw new Error("A replacement callback must not run."); };
        source.subscribe = function () { throw new Error("A replacement subscription must not run."); };

        assert.equal(await f.engine.collectResults(), true);
        assert.equal(source.collections, 1);
        assert.equal(source.subscriptions, 1);
        source.update([createItem("b", "Alpha")]);
        await settle();
        assert.equal(source.collections, 2);
        assert.deepEqual(getIds(f.engine.getState()), ["b"]);
        assert.equal(f.engine.getState().groups[0].sourceId, "live");
        assert.equal(f.engine.getState().groups[0].sourceLabel, "Live");
        assert.deepEqual(f.errors, []);
        await f.engine.destroy();
        await f.engine.destroy();
        assert.equal(source.unsubscriptions, 1);
    },
);
test(
    "search uses the host realm and has exactly the approved flat handle",
    async function (t) {
        const f = createFixture(t, {
            query: "x",
        });

        assert.equal(await f.engine.collectResults(), true);
        assert.ok(f.controllers.length >= 2);
        assert.deepEqual(Object.keys(f.engine), ["config", "getState", "subscribe", "clearQuery", "clearFilters", "collectResults", "loadMore", "destroy"]);
        assert.deepEqual(f.registrations.map(function (event) { return (event.type); }), ["input", "compositionstart", "compositionend"]);
    },
);
test(
    "search reactive sources, query and nested filters preserve owned config and opaque data",
    async function (t) {
        const first = createItem("a", "Alpha", {
            kind: "a",
        });
        const second = createItem("b", "Alpha", {
            kind: "b",
        });

        first.data.self = first.data;
        const f = createFixture(t);

        f.engine.config.sources = [
            {
                id: "local",
                label: "Local",
                type: "static",
                items: [first, second],
            },
        ];
        f.engine.config.query = "alpha";
        const filters = [
            {
                field: "kind",
                operator: "equals",
                value: "a",
            },
        ];

        f.engine.config.filters = filters;
        filters[0].value = "external";

        await f.engine.collectResults();
        assert.equal(f.input.value, "alpha");
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);
        assert.equal(f.engine.getState().results[0].item.data, first.data);
        assert.equal(f.engine.config.sources[0].items[0].data, first.data);

        f.engine.config.filters[0].value = "b";

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["b"]);

        const before = f.engine.getState();

        assert.throws(function () { f.engine.config.filters[0].operator = "invalid"; }, TypeError);
        assert.deepEqual(f.engine.getState(), before);
    },
);
test(
    "search matching options, fields and static items rebuild the index through reactive config",
    async function (t) {
        const f = createFixture(t, {
            query: "alpha",
            matching: {
                mode: "substring",
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [
                        createItem("a", "Alpha", {}, {
                            description: "omega",
                        }),
                        createItem("b", "Álpha", {}, {
                            description: "other",
                        }),
                    ],
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["a", "b"]);

        f.engine.config.matching.caseSensitive.enabled = true;

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), []);

        f.engine.config.query = "Alpha";
        f.engine.config.matching.diacriticSensitive.enabled = true;

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);

        f.engine.config.fields = [
            {
                name: "description",
            },
        ];
        f.engine.config.query = "omega";

        f.engine.config.sources[0].items.push(createItem("c", "Hidden", {}, {
            description: "omega",
        }));
        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["a", "c"]);
    },
);
test(
    "search source replacement aborts old requests and preserves the new provider receiver",
    async function (t) {
        const deferred = createDeferred();
        let request;
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults(value) {
                        request = value;

                        value.signal.addEventListener("abort", function () { f.engine.config.matching.mode = "prefix"; }, {
                            once: true,
                        });

                        return deferred.promise;
                    },
                },
            ],
        });
        const pending = f.engine.collectResults();

        await settle();

        const source = {
            id: "remote",
            label: "Replacement",
            type: "remote",
            calls: 0,

            collectResults() {
                this.calls++;
                return createBatch([createItem("new", "Alpha")]);
            },
        };

        f.engine.config.sources = [source];

        assert.equal(request.signal.aborted, true);
        assert.equal(await settlePromptly(pending), false);
        await f.engine.collectResults();
        assert.equal(source.calls, 1);
        assert.deepEqual(getIds(f.engine.getState()), ["new"]);
        deferred.resolve(createBatch([createItem("stale", "Alpha")]));
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["new"]);
    },
);
test(
    "search source replacement releases subscriptions and ignores old invalidation callbacks",
    async function (t) {
        const invalidators = [];
        let detached = 0;
        let collections = 0;

        function source(id) {
            return {
                id: "live",
                label: "Live",
                type: "live",

                collectItems() {
                    collections++;
                    return [createItem(id, "Alpha")];
                },

                subscribe(invalidate) {
                    invalidators.push(invalidate);

                    return function () { detached++; };
                },
            };
        }

        const f = createFixture(t, {
            query: "alpha",
            sources: [source("old")],
        });

        await f.engine.collectResults();

        f.engine.config.sources = [source("new")];

        await f.engine.collectResults();
        assert.equal(detached, 1);
        assert.deepEqual(getIds(f.engine.getState()), ["new"]);

        const count = collections;

        invalidators[0]();
        await settle();
        assert.equal(collections, count);
        await f.engine.destroy();
        assert.equal(detached, 2);

        f.engine.config.query = "ignored";

        assert.equal(f.engine.config.query, "alpha");
    },
);

test(
    "search replaces structurally equal opaque item data by identity without inspecting it",
    async function (t) {
        let reads = 0;

        function data() {
            return {
                get payload() {
                    reads++;
                    throw new Error("Application-owned data");
                },
            };
        }

        const original = data();
        const replacement = data();
        const item = createItem("a", "Alpha");

        item.data = original;
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [item],
                },
            ],
        });

        await f.engine.collectResults();
        assert.equal(f.engine.getState().results[0].item.data, original);

        f.engine.config.sources[0].items[0].data = replacement;

        await f.engine.collectResults();
        assert.equal(f.engine.config.sources[0].items[0].data, replacement);
        assert.equal(f.engine.getState().results[0].item.data, replacement);
        assert.equal(reads, 0);
    },
);
