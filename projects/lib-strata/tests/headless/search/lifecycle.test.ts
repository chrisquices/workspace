import assert from "node:assert/strict";
import { test } from "node:test";
import { createBatch, createDeferred, createFixture, createItem, getIds, settle, settlePromptly } from "./helpers.ts";

test(
    "search debounces input, honors minimum length, and reflects programmatic queries",
    async function (t) {
        const queries = [];
        const f = createFixture(t, {
            matching: {
                minQueryLength: 2,
            },
            scheduling: {
                debounceMs: 100,
            },
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults(request) {
                        queries.push(request.query);

                        return createBatch([]);
                    },
                },
            ],
        });

        f.input.value = "a";

        f.dispatch("input");
        assert.equal(f.engine.getState().query, "a");
        assert.equal(f.engine.getState().waiting, false);
        f.advance(200);
        await settle();
        assert.deepEqual(queries, []);

        f.input.value = "ab";

        f.dispatch("input");
        assert.equal(f.engine.getState().waiting, true);
        f.advance(50);

        f.input.value = "abc";

        f.dispatch("input");
        f.advance(99);
        await settle();
        assert.deepEqual(queries, []);
        f.advance(1);
        await settle();
        assert.deepEqual(queries, ["abc"]);

        (f.engine.config.query = "programmatic");

        assert.equal(f.input.value, "programmatic");
        await f.engine.collectResults();
        assert.deepEqual(queries, ["abc", "programmatic"]);
        f.advance(1000);
        await settle();
        assert.equal(queries.length, 2);
        assert.equal(f.engine.clearQuery(), true);
        assert.equal(f.input.value, "");
        assert.equal(f.engine.getState().status, "idle");
        assert.equal(await f.engine.collectResults(), false);
    },
);
test(
    "search waits for IME composition and does not repeat the trailing input event",
    async function (t) {
        const queries = [];
        const f = createFixture(t, {
            scheduling: {
                debounceMs: 10,
            },
            query: "before",
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults({ query }) {
                        queries.push(query);

                        return createBatch([]);
                    },
                },
            ],
        });

        f.dispatch("compositionstart");

        f.input.value = "に";

        f.dispatch("input", {
            isComposing: true,
        });
        f.advance(100);
        await settle();
        assert.deepEqual(queries, []);
        assert.equal(await f.engine.collectResults(), false);

        f.input.value = "日本";

        f.dispatch("input", {
            isComposing: true,
        });
        f.dispatch("compositionend");
        assert.equal(f.timers.size, 1);
        f.advance(5);
        f.dispatch("input", {
            isComposing: false,
        });
        f.advance(5);
        await settle();
        assert.deepEqual(queries, ["日本"]);
        f.dispatch("compositionend");
        f.advance(100);
        await settle();
        assert.deepEqual(queries, ["日本"]);
    },
);
test(
    "search leaves Enter, Escape, arrows, and modifiers entirely to the consuming UI",
    async function (t) {
        const f = createFixture(t, {
            query: "alpha",
        });

        await f.engine.collectResults();

        const state = f.engine.getState();
        const count = f.events.length;

        for (const key of ["Enter", "Escape", "ArrowDown", "ArrowUp", "k"]) {
            const event = f.dispatch("keydown", {
                key: key,
                ctrlKey: true,
                metaKey: true,
            });

            assert.equal(event.defaultPrevented, false);
        }

        assert.deepEqual(f.engine.getState(), state);
        assert.equal(f.events.length, count);
        assert.equal(f.listeners.has("keydown"), false);
    },
);
test(
    "search suppresses no-op notifications and isolates owned snapshots between every consumer",
    async function (t) {
        const data = {
            value: 1,
        };

        data.circular = data;
        const item = {
            ...createItem("a", "Alpha", {
                tags: ["one"],
            }),
            data: data,
        };
        const f = createFixture(t, {
            query: "alpha",
            filters: [
                {
                    field: "tags",
                    operator: "includes",
                    values: ["one"],
                    mode: "all",
                },
            ],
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

        let deliveries = 0;

        f.engine.subscribe(function (state) {
            state.query = "corrupt";

            state.filters[0].values.push("corrupt");

            state.sources[0].sourceLabel = "corrupt";

            if (state.results.length) {
                state.results[0].item.fields.title = "corrupt";
                state.results[0].item.attributes.tags.length = 0;
                state.results[0].matches[0].ranges[0][0] = 999;
                state.results.length = 0;
                state.groups[0].results[0].item.fields.title = "corrupt";
            }
        });
        f.engine.subscribe(function (state) {
            deliveries++;

            assert.equal(state.query, "alpha");
            assert.deepEqual(state.filters[0].values, ["one"]);
            assert.equal(state.sources[0].sourceLabel, "Local");

            if (state.results.length) {
                assert.equal(state.results[0].item.fields.title, "Alpha");
                assert.equal(state.results[0].item.data, data);
                assert.deepEqual(state.results[0].matches, [
                    {
                        field: "title",
                        ranges: [
                            [0, 5],
                        ],
                    },
                ]);
            }
        });
        await f.engine.collectResults();

        const count = f.events.length;

        {
            const before = f.engine.getState();

            f.engine.config.query = "alpha";

            assert.deepEqual(f.engine.getState(), before);
        }
        {
            const before = f.engine.getState();

            f.engine.config.filters = [
                {
                    field: "tags",
                    operator: "includes",
                    values: ["one"],
                    mode: "all",
                },
            ];

            assert.deepEqual(f.engine.getState(), before);
        }

        f.dispatch("input");
        assert.equal(await f.engine.loadMore(), false);
        assert.equal(f.events.length, count);

        const first = f.engine.getState();
        const second = f.engine.getState();

        assert.notEqual(first.results, second.results);
        assert.notEqual(first.results[0].item.fields, second.results[0].item.fields);
        assert.notEqual(first.groups[0].results[0], first.results[0]);

        first.results[0].matches[0].ranges[0][0] = 99;

        assert.deepEqual(f.engine.getState(), second);
        assert.ok(deliveries > 0);
    },
);
test(
    "search preserves subscription identity, catches subscriber failures, and suppresses stale reentrant delivery",
    async function (t) {
        const logged = t.mock.method(console, "error", function () { });
        const f = createFixture(t);

        await settle();

        const received = [];

        const listener = function (state) { return (received.push(state.query)); };

        const unsubscribe = f.engine.subscribe(listener);
        const duplicate = f.engine.subscribe(listener);
        const broken = f.engine.subscribe(function () { throw new Error("consumer"); });

        (f.engine.config.query = "first");

        assert.deepEqual(received, ["first"]);
        assert.equal(logged.mock.callCount(), 1);
        duplicate();

        (f.engine.config.query = "second");

        assert.deepEqual(received, ["first"]);
        broken();
        f.engine.subscribe(function (state) {
            if (state.query === "third") {
                (f.engine.config.query = "final");
            }
        });
        f.engine.subscribe(listener);

        (f.engine.config.query = "third");

        assert.deepEqual(received, ["first", "final"]);
        unsubscribe();

        (f.engine.config.query = "last");

        assert.deepEqual(received, ["first", "final"]);
    },
);
test(
    "search isolates onError failures from other sources and completes the search",
    async function (t) {
        const logged = t.mock.method(console, "error", function () { });
        const f = createFixture(t, {
            query: "a",
            events: {
                onError() { throw new Error("error consumer"); },
            },
            sources: [
                {
                    id: "failed",
                    label: "Failed",
                    type: "remote",

                    collectResults() { throw new Error("provider"); },
                },
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("a")],
                },
            ],
        });

        assert.equal(await f.engine.collectResults(), true);
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);
        assert.equal(logged.mock.callCount(), 1);
    },
);
test(
    "search cancels a remote provider that ignores abort and teardown is immediate and idempotent",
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
                        return deferred.promise;
                    },
                },
            ],
        });
        const pending = f.engine.collectResults();

        await settle();

        const first = f.engine.destroy();
        const second = f.engine.destroy();

        assert.equal(first, second);
        await settlePromptly(first);
        assert.equal(request.signal.aborted, true);
        assert.equal(await settlePromptly(pending), false);

        const count = f.events.length;

        deferred.reject(new Error("late failure"));
        await settle();
        assert.equal(f.events.length, count);
        assert.equal(f.errors.length, 0);
        assert.deepEqual(f.removals, f.registrations);
        assert.equal(f.timers.size, 0);

        {
            const before = f.engine.getState();

            f.engine.config.query = null;

            assert.deepEqual(f.engine.getState(), before);
        }
        {
            const before = f.engine.getState();

            f.engine.config.filters = null;

            assert.deepEqual(f.engine.getState(), before);
        }

        assert.doesNotThrow(function () { return (f.engine.subscribe(null)()); });
        assert.equal(await f.engine.collectResults(), false);
        assert.equal(await f.engine.loadMore(), false);
        assert.equal(f.engine.getState().resultCount, 0);
    },
);
test(
    "search cancels an ignored-abort live collection and releases each subscription once",
    async function (t) {
        const deferred = createDeferred();
        let invalidate;
        let signal;
        let unsubscriptions = 0;
        const logged = t.mock.method(console, "error", function () { });
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems(request) {
                        signal = request.signal;
                        return deferred.promise;
                    },

                    subscribe(callback) {
                        invalidate = callback;
                        return function () {
                            unsubscriptions++;
                            throw new Error("cleanup");
                        };
                    },
                },
            ],
        });
        const pending = f.engine.collectResults();

        await settle();
        await settlePromptly(f.engine.destroy());
        assert.equal(await settlePromptly(pending), false);
        assert.equal(signal.aborted, true);
        assert.equal(unsubscriptions, 1);
        assert.equal(logged.mock.callCount(), 1);
        invalidate();
        await f.engine.destroy();
        assert.equal(unsubscriptions, 1);
        deferred.resolve([createItem("late", "Alpha")]);
        await settle();
        assert.equal(f.engine.getState().indexing, false);
        assert.equal(f.engine.getState().resultCount, 0);
    },
);
test(
    "search keeps requests created reentrantly by abort callbacks tracked and cancellable",
    async function (t) {
        let engine;
        let nested;
        const requests = [];
        const f = createFixture(t, {
            query: "first",
            sources: [
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults(request) {
                        requests.push(request);

                        if (request.query === "first") {
                            request.signal.addEventListener(
                                "abort",
                                function () {
                                    (engine.config.query = "third");
                                    nested = engine.collectResults();
                                },
                                {
                                    once: true,
                                },
                            );
                        }

                        return new Promise(function () { });
                    },
                },
            ],
        });

        engine = f.engine;
        const first = engine.collectResults();

        await settle();

        (engine.config.query = "second");

        await settle();
        assert.equal(engine.getState().query, "third");
        assert.equal(engine.getState().searching, true);
        assert.equal(await settlePromptly(first), false);
        engine.clearQuery();
        assert.equal(await settlePromptly(nested), false);
        assert.equal(requests[1].signal.aborted, true);
        assert.equal(engine.getState().status, "idle");
    },
);
test(
    "search cannot start obsolete work after reentrant onChange clears or destroys it",
    async function (t) {
        for (const action of ["clearQuery", "destroy"]) {
            let engine;
            let calls = 0;
            const f = createFixture(t, {
                sources: [
                    {
                        id: "remote",
                        label: "Remote",
                        type: "remote",

                        collectResults() {
                            calls++;
                            return createBatch([]);
                        },
                    },
                ],
            });

            engine = f.engine;
            (engine.config.query = "alpha");

            engine.subscribe(function (state) {
                if (state.searching) {
                    engine[action]();
                }
            });
            assert.equal(await settlePromptly(engine.collectResults()), false);
            assert.equal(calls, 0);
        }
    },
);
test(
    "search source invalidation remains safe when a live abort callback invalidates again",
    async function (t) {
        let invalidate;
        const calls = [];
        let armed = true;
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems({ signal }) {
                        const deferred = createDeferred();

                        calls.push({
                            signal: signal,
                            ...deferred,
                        });
                        signal.addEventListener(
                            "abort",
                            function () {
                                if (armed) {
                                    armed = false;

                                    invalidate();
                                }
                            },
                            {
                                once: true,
                            },
                        );

                        return deferred.promise;
                    },

                    subscribe(callback) {
                        invalidate = callback;
                        return function () { };
                    },
                },
            ],
        });
        const first = f.engine.collectResults();

        await settle();
        invalidate();
        await settle();
        assert.equal(await settlePromptly(first), false);
        assert.equal(calls.length, 2);
        calls[1].resolve([createItem("current", "Alpha")]);
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["current"]);
        assert.equal(f.engine.getState().searching, false);
    },
);
