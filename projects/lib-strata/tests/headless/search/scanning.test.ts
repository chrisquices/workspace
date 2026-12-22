import assert from "node:assert/strict";
import { test } from "node:test";
import { createBatch, createFixture, createItem, getIds, settle, settlePromptly } from "./helpers.ts";

test(
    "search yields during every local matching mode and publishes each complete result snapshot atomically",
    async function (t) {
        for (const matchMode of ["fuzzy", "prefix", "substring", "literal"]) {
            const f = createFixture(t, {
                matching: {
                    mode: matchMode,
                },
                results: {
                    batchSize: 1,
                },
                sources: [
                    {
                        id: "local",
                        label: "Local",
                        type: "static",
                        items: [createItem("z", "Alpha"), createItem("a", "Alpha"), createItem("b", "Alpha")],
                    },
                ],
            });

            await settle();
            startSlicedClock(f);

            f.engine.config.query = "alpha";
            const pending = f.engine.collectResults();

            await settle();
            assert.equal(f.engine.getState().indexing, false, matchMode);
            assert.equal(f.engine.getState().searching, true);
            assert.deepEqual(getIds(f.engine.getState()), []);
            assert.equal(f.engine.getState().totalCount, null);
            assert.equal(f.timers.size, 1);
            await finishScan(f);
            assert.equal(await pending, true);
            assert.deepEqual(getIds(f.engine.getState()), ["a"]);
            assert.equal(f.engine.getState().totalCount, 3);
            assert.equal(await f.engine.loadMore(), true);
            assert.deepEqual(getIds(f.engine.getState()), ["a", "b"]);
            assert.equal(f.timers.size, 0);
            assert.deepEqual(f.errors, []);
        }
    },
);
test(
    "search literal scans long matching and no-match fields in slices and retains phrases across checkpoints",
    async function (t) {
        for (const [title, query, ranges] of [
            [
                "x".repeat(20000),
                "needle",
                [],
            ],
            [
                "x".repeat(4094) + "needle" + "x".repeat(9000) + "needle",
                "needle",
                [
                    [4094, 4100],
                    [13100, 13106],
                ],
            ],
            [
                "ab".repeat(5000) + "ac",
                "ababac",
                [
                    [9996, 10002],
                ],
            ],
            [
                "x".repeat(4094) + "😀Cafe\u0301",
                "😀cafe",
                [
                    [4094, 4101],
                ],
            ],
        ]) {
            const f = createFixture(t, {
                matching: {
                    mode: "literal",
                },
                sources: [
                    {
                        id: "local",
                        label: "Local",
                        type: "static",
                        items: [createItem("a", title)],
                    },
                ],
            });

            await settle();
            startSlicedClock(f);

            f.engine.config.query = query;
            const pending = f.engine.collectResults();

            await settle();
            assert.equal(f.engine.getState().searching, true);
            assert.deepEqual(getIds(f.engine.getState()), []);
            assert.equal(f.timers.size, 1);
            await finishScan(f);
            assert.equal(await pending, true);
            assert.deepEqual(f.engine
                .getState().results
                .map(function (result) { return (result.matches); }), ranges.length
                ? [
                        [
                            {
                                field: "title",
                                ranges: ranges,
                            },
                        ],
                    ]
                : []);
            assert.equal(f.timers.size, 0);
            assert.deepEqual(f.errors, []);
        }
    },
);
test(
    "search cancels suspended local scans for query, filters, matching, ordering and source changes",
    async function (t) {
        for (const update of ["query", "filters", "matchMode", "resultOrder", "sources", "caseSensitiveEnabled"]) {
            const f = createFixture(t, {
                matching: {
                    mode: "literal",
                },
                sources: [
                    {
                        id: "local",
                        label: "Local",
                        type: "static",
                        items: [createItem("old", "x".repeat(20000))],
                    },
                ],
            });

            await settle();
            startSlicedClock(f);

            f.engine.config.query = "absent";
            const pending = f.engine.collectResults();

            await settle();

            const obsoleteTimer = [...f.timers.values()][0].callback;

            if (update === "query") {
                f.engine.config.query = "current";
            }

            if (update === "filters") {
                f.engine.config.filters = [
                    {
                        field: "kind",
                        operator: "equals",
                        value: "keep",
                    },
                ];
            }

            if (update === "matchMode") {
                f.engine.config.matching.mode = "prefix";
            }

            if (update === "resultOrder") {
                f.engine.config.results.order = "source";
            }

            if (update === "sources") {
                f.engine.config.sources = [
                    {
                        id: "local",
                        label: "Local",
                        type: "static",
                        items: [createItem("new", "absent")],
                    },
                ];
            }

            if (update === "caseSensitiveEnabled") {
                f.engine.config.matching.caseSensitive.enabled = true;
            }

            assert.equal(await settlePromptly(pending), false, update);
            assert.deepEqual(getIds(f.engine.getState()), []);
            assert.equal(f.engine.getState().searching, false);
            assert.equal(f.timers.size, 1);
            obsoleteTimer();
            await settle();
            assert.deepEqual(getIds(f.engine.getState()), []);

            f.defaultView.performance.now = function () { return (0); };

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), update === "sources" ? ["new"] : []);
            assert.equal(f.engine.getState().totalCount, update === "sources" ? 1 : 0);
            assert.equal(f.timers.size, 0);
            assert.deepEqual(f.errors, []);
        }
    },
);
test(
    "search composition cancels a suspended literal scan and resumes through the existing debounce",
    async function (t) {
        const f = createFixture(t, {
            matching: {
                mode: "literal",
            },
            scheduling: {
                debounceMs: 10,
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("a", "x".repeat(10000) + "日本")],
                },
            ],
        });

        await settle();
        startSlicedClock(f);

        f.engine.config.query = "absent";
        const pending = f.engine.collectResults();

        await settle();
        f.dispatch("compositionstart");
        assert.equal(await settlePromptly(pending), false);
        assert.equal(f.timers.size, 0);

        f.input.value = "日本";

        f.dispatch("input", {
            isComposing: true,
        });
        assert.equal(await f.engine.collectResults(), false);
        f.dispatch("compositionend");

        f.defaultView.performance.now = function () { return (0); };

        f.advance(9);
        await settle();
        assert.equal(f.engine.getState().waiting, true);
        f.advance(1);
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);
        assert.deepEqual(f.engine.getState().results[0].matches, [
            {
                field: "title",
                ranges: [
                    [10000, 10002],
                ],
            },
        ]);
        assert.equal(f.timers.size, 0);
    },
);
test(
    "search invalidates a suspended local scan without cancelling or recollecting another source",
    async function (t) {
        let items = [createItem("old", "x".repeat(20000))];
        let invalidate;
        let collections = 0;
        let remoteCalls = 0;
        const f = createFixture(t, {
            matching: {
                mode: "literal",
            },
            results: {
                order: "source",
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
                        const batch = createBatch([createItem("remote", "needle")]);

                        batch.results[0].matches = [
                            {
                                field: "title",
                                ranges: [
                                    [0, 6],
                                ],
                            },
                        ];
                        return batch;
                    },
                },
            ],
        });

        await settle();
        startSlicedClock(f);

        f.engine.config.query = "needle";
        const pending = f.engine.collectResults();

        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["remote"]);

        const obsoleteTimer = [...f.timers.values()][0].callback;

        f.defaultView.performance.now = function () { return (0); };
        items = [createItem("current", "needle needle")];

        invalidate();
        assert.equal(await settlePromptly(pending), true);
        obsoleteTimer();
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["current", "remote"]);
        assert.equal(collections, 2);
        assert.equal(remoteCalls, 1);
        assert.equal(f.engine.getState().totalCount, 2);
        assert.equal(f.timers.size, 0);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "search destruction removes local scan timers and ignores obsolete continuations",
    async function (t) {
        const f = createFixture(t, {
            matching: {
                mode: "literal",
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("a", "x".repeat(20000))],
                },
            ],
        });

        await settle();
        startSlicedClock(f);

        f.engine.config.query = "absent";
        const pending = f.engine.collectResults();

        await settle();

        const obsoleteTimer = [...f.timers.values()][0].callback;
        const notifications = f.events.length;

        await settlePromptly(f.engine.destroy());
        assert.equal(await settlePromptly(pending), false);
        assert.equal(f.timers.size, 0);
        obsoleteTimer();
        await settle();
        assert.equal(f.events.length, notifications);
        assert.equal(f.engine.getState().searching, false);
        assert.deepEqual(getIds(f.engine.getState()), []);
        assert.deepEqual(f.errors, []);
    },
);

function startSlicedClock(fixture) {
    let time = 0;

    fixture.defaultView.performance.now = function () { return (time += 5); };
}

async function finishScan(fixture) {
    for (let turn = 0; turn < 40 && fixture.engine.getState().searching; turn++) {
        fixture.advance(0);
        await settle();
    }

    assert.equal(fixture.engine.getState().searching, false);
}
