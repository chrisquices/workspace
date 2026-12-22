import assert from "node:assert/strict";
import { test } from "node:test";
import { createBatch, createFixture, createHost, createItem, getIds, settle, settlePromptly } from "./helpers.ts";

test(
    "search yields during indexing and publishes complete snapshots with stable pagination",
    async function (t) {
        for (const type of ["static", "live"]) {
            await t.test(
                type,
                async function (t) {
                    const items = [
                        createItem("z", "Alpha"),
                        createItem("a", "Alpha"),
                        createItem("b", "Alpha", {
                            tags: ["original"],
                        }),
                    ];
                    const source = type === "static"
                        ? {
                                id: "local",
                                label: "Local",
                                type: type,
                                items: items,
                            }
                        : {
                                id: "local",
                                label: "Local",
                                type: type,

                                collectItems() { return items; },
                            };
                    const f = createFixture(t, {
                        query: "alpha",
                        results: {
                            batchSize: 1,
                        },
                        sources: [source],
                    }, createIndexingHost());
                    const pending = f.engine.collectResults();

                    await settle();
                    assert.equal(f.engine.getState().indexing, true);
                    assert.deepEqual(getIds(f.engine.getState()), []);
                    assert.equal(f.timers.size, 1);

                    items[2].id = "changed";
                    items[2].fields.title = "Changed";

                    items[2].attributes.tags.push("changed");
                    items.push(createItem("new", "Alpha"));
                    await finishSearch(f);
                    assert.equal(await pending, true);
                    assert.deepEqual(getIds(f.engine.getState()), ["a"]);
                    assert.equal(f.engine.getState().totalCount, 3);
                    assert.equal(await f.engine.loadMore(), true);
                    assert.deepEqual(getIds(f.engine.getState()), ["a", "b"]);

                    const result = f.engine.getState().results[1];

                    assert.equal(result.item.fields.title, "Alpha");
                    assert.deepEqual(result.item.attributes.tags, ["original"]);
                    assert.deepEqual(result.matches, [
                        {
                            field: "title",
                            ranges: [
                                [0, 5],
                            ],
                        },
                    ]);
                    assert.equal(result.item.data, items[2].data);
                    assert.equal(await f.engine.loadMore(), true);
                    assert.deepEqual(getIds(f.engine.getState()), ["a", "b", "z"]);
                    assert.equal(f.engine.getState().hasMore, false);
                    assert.equal(f.events.some(function (state) { return (state.indexing && state.resultCount !== 0); }), false);
                    assert.equal(f.timers.size, 0);
                    assert.deepEqual(f.errors, []);
                },
            );
        }
    },
);
test(
    "search reuses pending indexing across query, filter, and composition cancellation",
    async function (t) {
        const signals = [];
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems({ signal }) {
                        signals.push(signal);

                        return [
                            createItem("old", "Alpha"),
                            createItem("drop", "Beta", {
                                kind: "other",
                            }),
                            createItem("keep", "Beta", {
                                kind: "document",
                            }),
                        ];
                    },
                },
            ],
        }, createIndexingHost());
        const initial = f.engine.collectResults();

        await settle();

        (f.engine.config.query = "beta");

        assert.equal(await settlePromptly(initial), false);

        const query = f.engine.collectResults();

        await settle();

        (f.engine.config.filters = [
            {
                field: "kind",
                operator: "equals",
                value: "document",
            },
        ]);

        assert.equal(await settlePromptly(query), false);

        const filtered = f.engine.collectResults();

        await settle();
        f.dispatch("compositionstart");
        assert.equal(await settlePromptly(filtered), false);
        assert.equal(f.engine.getState().indexing, true);
        assert.equal(signals.length, 1);
        assert.equal(signals[0].aborted, false);
        f.dispatch("compositionend");

        const current = f.engine.collectResults();

        await finishSearch(f);
        assert.equal(await current, true);
        assert.deepEqual(getIds(f.engine.getState()), ["keep"]);
        assert.equal(signals.length, 1);
        assert.equal(f.timers.size, 0);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "search cancels suspended indexing on live invalidation and discards its obsolete continuation",
    async function (t) {
        let items = [createItem("removed", "Alpha"), createItem("kept", "Old"), createItem("stale", "Alpha")];
        const signals = [];
        let invalidate;
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems({ signal }) {
                        signals.push(signal);

                        return items;
                    },

                    subscribe(callback) {
                        invalidate = callback;
                        return function () { };
                    },
                },
            ],
        }, createIndexingHost());
        const pending = f.engine.collectResults();

        await settle();

        const obsoleteTimer = [...f.timers.values()][0].callback;

        items = [createItem("kept", "Alpha"), createItem("added", "Alpha")];

        invalidate();
        assert.equal(f.timers.size, 0);
        assert.equal(signals[0].aborted, true);
        assert.equal(await settlePromptly(pending), false);
        await settle();
        obsoleteTimer();
        await settle();
        assert.equal(f.engine.getState().indexing, true);
        assert.deepEqual(getIds(f.engine.getState()), []);
        await finishSearch(f);
        assert.deepEqual(getIds(f.engine.getState()), ["added", "kept"]);
        assert.equal(f.engine.getState().totalCount, 2);
        assert.equal(signals.length, 2);
        assert.equal(signals[1].aborted, false);
        assert.equal(f.timers.size, 0);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "search indexes sources independently while accepting remote results and preserving source pages",
    async function (t) {
        const f = createFixture(t, {
            query: "alpha",
            results: {
                batchSize: 1,
            },
            sources: [
                {
                    id: "first",
                    label: "First",
                    type: "static",
                    items: [createItem("a", "Alpha"), createItem("c", "Alpha")],
                },
                {
                    id: "second",
                    label: "Second",
                    type: "static",
                    items: [createItem("b", "Alpha"), createItem("d", "Alpha"), createItem("e", "Alpha")],
                },
                {
                    id: "remote",
                    label: "Remote",
                    type: "remote",

                    collectResults() { return createBatch([createItem("remote")]); },
                },
            ],
        }, createIndexingHost());
        const pending = f.engine.collectResults();

        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["remote"]);
        assert.equal(f.timers.size, 2);
        f.advance(0);
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["remote"]);
        assert.equal(f.engine.getState().sources[0].indexing, false);
        assert.equal(f.engine.getState().sources[0].searching, true);
        assert.equal(f.engine.getState().sources[1].indexing, true);
        await finishSearch(f);
        assert.equal(await pending, true);
        assert.deepEqual(getIds(f.engine.getState()), ["a", "b", "remote"]);
        assert.equal(await f.engine.loadMore(), true);
        assert.deepEqual(getIds(f.engine.getState()), ["a", "c", "b", "d", "remote"]);
        assert.equal(await f.engine.loadMore(), true);
        assert.deepEqual(getIds(f.engine.getState()), ["a", "c", "b", "d", "e", "remote"]);
        assert.equal(f.engine.getState().totalCount, 6);
        assert.equal(f.timers.size, 0);
    },
);
test(
    "search destruction immediately clears indexing timers and settles pending searches without resuming timers",
    async function (t) {
        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("a", "Alpha"), createItem("b", "Alpha")],
                },
            ],
        }, createIndexingHost());
        const pending = f.engine.collectResults();

        await settle();

        const obsoleteTimer = [...f.timers.values()][0].callback;
        const notifications = f.events.length;
        const destroyed = f.engine.destroy();

        assert.equal(f.timers.size, 0);
        assert.equal(await settlePromptly(pending), false);
        await settlePromptly(destroyed);
        obsoleteTimer();
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), []);
        assert.equal(f.engine.getState().indexing, false);
        assert.equal(f.events.length, notifications);
        assert.equal(f.timers.size, 0);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "search yields with the fallback clock when the host has no performance clock",
    async function (t) {
        const host = createHost();

        delete host.defaultView.performance;
        let time = 0;

        t.mock.method(Date, "now", function () { return (time += 5); });

        const f = createFixture(t, {
            query: "alpha",
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("a", "Alpha"), createItem("b", "Alpha")],
                },
            ],
        }, host);
        const pending = f.engine.collectResults();

        await settle();
        assert.equal(f.engine.getState().indexing, true);
        await finishSearch(f);
        assert.equal(await pending, true);
        assert.deepEqual(getIds(f.engine.getState()), ["a", "b"]);
        assert.equal(f.timers.size, 0);
    },
);

function createIndexingHost() {
    const host = createHost();
    let time = 0;

    host.defaultView.performance.now = function () { return (time += 5); };
    return host;
}

async function finishSearch(fixture) {
    for (let turn = 0; turn < 20 && (fixture.engine.getState().indexing || fixture.engine.getState().searching); turn++) {
        fixture.advance(0);
        await settle();
    }

    assert.equal(fixture.engine.getState().indexing, false);
    assert.equal(fixture.engine.getState().searching, false);
}
