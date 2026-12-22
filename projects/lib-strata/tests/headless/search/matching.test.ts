import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createItem, getIds, settle } from "./helpers.ts";

test(
    "search ranks exact text ahead of weighted prefix, substring, and typo matches",
    async function (t) {
        const f = createFixture(t, {
            query: "hello",
            fields: [
                {
                    name: "title",
                    weight: 5,
                },
                {
                    name: "body",
                    weight: 1,
                },
            ],
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [
                        createItem("typo", "Hlelo world"),
                        createItem("substring", "Say hello"),
                        createItem("prefix", "Hello world"),
                        createItem("exact", "Other", {}, {
                            body: "HELLO",
                        }),
                        createItem("unrelated", "Goodbye"),
                    ],
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["exact", "prefix", "substring", "typo"]);
        assert.ok(f.engine.getState().results[0].score > 0.95);
        assert.ok(f.engine
            .getState().results
            .every(function (result) { return (result.score >= 0 && result.score <= 1); }),
        );
    },
);
test(
    "search prefix matches word starts and substring matches inside a word",
    async function (t) {
        for (const [matchMode, expected] of [
            [
                "prefix",
                ["word"],
            ],
            [
                "substring",
                ["word", "inside"],
            ],
        ]) {
            const f = createFixture(t, {
                matching: {
                    mode: matchMode,
                },
                query: "art",
                sources: [
                    {
                        id: "local",
                        label: "Local",
                        type: "static",
                        items: [createItem("word", "Fine art"), createItem("inside", "Cartography")],
                    },
                ],
            });

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), expected);
        }
    },
);
test(
    "search prefers a later word-start occurrence over an earlier substring",
    async function (t) {
        for (const matchMode of ["substring", "fuzzy"]) {
            const f = createFixture(t, {
                matching: {
                    mode: matchMode,
                },
                query: "art",
                sources: [
                    {
                        id: "local",
                        label: "Local",
                        type: "static",
                        items: [
                            createItem("a-inside", "😀 cartography"),
                            createItem("z-word", "😀 cartography art"),
                        ],
                    },
                ],
            });

            await f.engine.collectResults();

            const results = f.engine.getState().results;

            assert.deepEqual(getIds(f.engine.getState()), ["z-word", "a-inside"]);
            assert.equal(results[0].score, 0.9);
            assert.equal(results[1].score, 0.8);
            assert.deepEqual(results[0].matches, [
                {
                    field: "title",
                    ranges: [
                        [15, 18],
                    ],
                },
            ]);
            assert.deepEqual(results[1].matches, [
                {
                    field: "title",
                    ranges: [
                        [4, 7],
                    ],
                },
            ]);
        }
    },
);
test(
    "search traverses long field text a bounded number of times",
    async function (t) {
        for (const [matchMode, title, query, expected] of [
            [
                "fuzzy",
                "😀 document ".repeat(800),
                "zzzzzz",
                [],
            ],
            [
                "prefix",
                "😀 cartography ".repeat(800) + "art",
                "art",
                ["a"],
            ],
        ]) {
            const f = createFixture(t, {
                matching: {
                    mode: matchMode,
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

            (f.engine.config.query = query);
            const descriptor = Object.getOwnPropertyDescriptor(String.prototype, Symbol.iterator);
            const iterate = descriptor.value;
            let visits = 0;

            Object.defineProperty(String.prototype, Symbol.iterator, {
                ...descriptor,

                value() {
                    const iterator = iterate.call(this);

                    return {
                        next() {
                            const step = iterator.next();

                            if (!step.done) {
                                visits++;
                            }

                            return step;
                        },

                        [Symbol.iterator]() { return this; },
                    };
                },
            });

            try {
                await f.engine.collectResults();
            } finally {
                Object.defineProperty(String.prototype, Symbol.iterator, descriptor);
            }

            assert.deepEqual(getIds(f.engine.getState()), expected);
            assert.ok(visits <= title.length * 3, `${matchMode} revisited ${visits} symbols for ${title.length} UTF-16 units`);

            if (expected.length) {
                assert.deepEqual(f.engine.getState().results[0].matches, [
                    {
                        field: "title",
                        ranges: [
                            [title.length - 3, title.length],
                        ],
                    },
                ]);
            }
        }
    },
);
test(
    "search fuzzy matches substitution, insertion, deletion, and adjacent transposition",
    async function (t) {
        const f = createFixture(t, {
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("a", "Receive updates")],
                },
            ],
        });

        for (const query of ["receove", "receiive", "recive", "recieve"]) {
            (f.engine.config.query = query);

            assert.equal(await f.engine.collectResults(), true);
            assert.deepEqual(getIds(f.engine.getState()), ["a"], query);
        }

        (f.engine.config.query = "zzz");

        await f.engine.collectResults();
        assert.equal(f.engine.getState().isEmpty, true);
    },
);
test(
    "search keeps fuzzy edit limits, prefix scores, and earliest equal-score highlights",
    async function (t) {
        const samples = [
            {
                query: "abcde",
                title: "abxde",
                score: 0.75 * (1 - 1 / 5),
                range: [0, 5],
            },
            {
                query: "abcde",
                title: "axyde",
                score: null,
            },
            {
                query: "abcdef",
                title: "abxyef",
                score: 0.5,
                range: [0, 6],
            },
            {
                query: "abcdef",
                title: "axyzef",
                score: null,
            },
            {
                query: "abcdef",
                title: "bacdfe",
                score: 0.5,
                range: [0, 5],
            },
            {
                query: "abcdef",
                title: "abdcxy",
                score: null,
            },
            {
                query: "abcdef",
                title: "zabcxefg",
                score: 0.75 * (1 - 2 / 7),
                range: [0, 7],
            },
            {
                query: "abcd",
                title: "abxcd",
                score: 0.75 * (1 - 1 / 5),
                range: [0, 5],
            },
            {
                query: "abcdef",
                title: "zzzzzz bacdfe abcdeg abcdeg",
                score: 0.625,
                range: [14, 19],
            },
            {
                query: "abcdef",
                title: "😀-abxyef",
                score: 0.5,
                range: [3, 9],
            },
            {
                query: "abc𐐨ef",
                title: "abc𐐩ef",
                score: 0.625,
                range: [0, 7],
            },
            {
                query: "a".repeat(40) + "bc",
                title: "a".repeat(40) + "cb",
                score: 0.75 * (1 - 1 / 42),
                range: [0, 41],
            },
        ];

        for (const sample of samples) {
            const f = createFixture(t, {
                query: sample.query,
                sources: [
                    {
                        id: "local",
                        label: "Local",
                        type: "static",
                        items: [createItem("a", sample.title)],
                    },
                ],
            });

            await f.engine.collectResults();

            const actual = f.engine
                .getState().results
                .map(function (result) {
                    return (({
                        score: result.score,
                        matches: result.matches,
                    }));
                });
            const expected = sample.score === null
                ? []
                : [
                        {
                            score: sample.score,
                            matches: [
                                {
                                    field: "title",
                                    ranges: [sample.range],
                                },
                            ],
                        },
                    ];

            assert.deepEqual(actual, expected, `${sample.query} / ${sample.title}`);
        }
    },
);
test(
    "search refreshes fuzzy word positions when live fields change",
    async function (t) {
        let items = [createItem("a", "abxyef")];
        let invalidate;
        const f = createFixture(t, {
            query: "abcdef",
            sources: [
                {
                    id: "live",
                    label: "Live",
                    type: "live",

                    collectItems() { return items; },

                    subscribe(callback) {
                        invalidate = callback;
                        return function () { };
                    },
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual(f.engine.getState().results[0].matches, [
            {
                field: "title",
                ranges: [
                    [0, 6],
                ],
            },
        ]);

        items = [createItem("a", "😀:abcdeg")];

        invalidate();
        await settle();
        assert.deepEqual(f.engine.getState().results[0].matches, [
            {
                field: "title",
                ranges: [
                    [3, 8],
                ],
            },
        ]);

        items = [createItem("a", "zzzzzz")];

        invalidate();
        await settle();
        assert.equal(f.engine.getState().isEmpty, true);
    },
);
test(
    "search requires all query tokens, permits matches across fields, and respects field weights",
    async function (t) {
        const f = createFixture(t, {
            query: "alpha beta",
            fields: [
                {
                    name: "title",
                    weight: 3,
                },
                {
                    name: "body",
                    weight: 1,
                },
            ],
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [
                        createItem("one-token", "Alpha"),
                        createItem("body", "Other", {}, {
                            body: "Alpha and beta",
                        }),
                        createItem("cross", "Alpha", {}, {
                            body: "Beta",
                        }),
                    ],
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["cross", "body"]);
        assert.deepEqual(f.engine
            .getState().results[0].matches
            .map(function (match) { return (match.field); }), ["title", "body"]);
    },
);
test(
    "search ranks across source weights and breaks ties by configured source order then stable id",
    async function (t) {
        const f = createFixture(t, {
            query: "x",
            sources: [
                {
                    id: "first",
                    label: "First",
                    type: "static",
                    items: [createItem("b", "x"), createItem("a", "x")],
                },
                {
                    id: "weighted",
                    label: "Weighted",
                    type: "static",
                    weight: 2,
                    items: [createItem("a", "x more")],
                },
                {
                    id: "last",
                    label: "Last",
                    type: "static",
                    items: [createItem("a", "x")],
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual(f.engine
            .getState().results
            .map(function (result) { return ([result.sourceId, result.item.id]); }), [
            ["weighted", "a"],
            ["first", "a"],
            ["first", "b"],
            ["last", "a"],
        ]);
    },
);
test(
    "search highlights original UTF-16 text after accents, combining marks, astral characters, and case expansion",
    async function (t) {
        const samples = [
            [
                "😀 CAFÉ noir",
                "cafe",
                [3, 7],
            ],
            [
                "😀 Cafe\u0301 noir",
                "cafe",
                [3, 8],
            ],
            [
                "İstanbul",
                "istan",
                [0, 5],
            ],
            [
                "𐐀 alpha",
                "𐐨",
                [0, 2],
            ],
        ];

        for (const [title, query, range] of samples) {
            const f = createFixture(t, {
                query: query,
                matching: {
                    mode: "substring",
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

            await f.engine.collectResults();
            assert.deepEqual(f.engine.getState().results[0].matches, [
                {
                    field: "title",
                    ranges: [range],
                },
            ], title);
        }
    },
);
test(
    "search matches sigma variants independently of query casing or word position",
    async function (t) {
        const samples = [
            [
                "ΟΣ",
                "ος",
                [0, 2],
            ],
            [
                "ος",
                "ΟΣ",
                [0, 2],
            ],
            [
                "οσ",
                "ος",
                [0, 2],
            ],
            [
                "ος",
                "οσ",
                [0, 2],
            ],
            [
                "😀 ΟΣΑ elsewhere",
                "ος",
                [3, 5],
            ],
            [
                "😀 οσα elsewhere",
                "ΟΣ",
                [3, 5],
            ],
            [
                "😀 κόσμος",
                "ΟΣ",
                [4, 6],
            ],
        ];

        for (const [title, query, range] of samples) {
            const f = createFixture(t, {
                query: query,
                matching: {
                    mode: "substring",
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

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), ["a"], `${title} / ${query}`);
            assert.deepEqual(f.engine.getState().results[0].matches, [
                {
                    field: "title",
                    ranges: [range],
                },
            ]);
        }

        const sensitive = createFixture(t, {
            query: "ος",
            matching: {
                mode: "substring",
                caseSensitive: {
                    enabled: true,
                },
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("upper", "ΟΣ"), createItem("normal", "οσ"), createItem("final", "ος")],
                },
            ],
        });

        await sensitive.engine.collectResults();
        assert.deepEqual(getIds(sensitive.engine.getState()), ["final"]);
    },
);
test(
    "search normalizes reordered combining sequences while highlighting complete original clusters",
    async function (t) {
        const samples = [
            [
                "a\u0315\u0300",
                "a\u0300\u0315",
                [0, 3],
            ],
            [
                "a\u0300\u0315",
                "a\u0315\u0300",
                [0, 3],
            ],
            [
                "😀 â\u0323 noir",
                "ậ",
                [3, 5],
            ],
            [
                "😀 a\u0302\u0323 noir",
                "ậ",
                [3, 6],
            ],
            [
                "😀 ậ noir",
                "a\u0302\u0323",
                [3, 4],
            ],
        ];

        for (const [title, query, range] of samples) {
            for (const matchMode of ["prefix", "substring"]) {
                const f = createFixture(t, {
                    query: query,
                    matching: {
                        mode: matchMode,
                        caseSensitive: {
                            enabled: true,
                        },
                        diacriticSensitive: {
                            enabled: true,
                        },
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

                await f.engine.collectResults();
                assert.deepEqual(getIds(f.engine.getState()), ["a"], `${title} / ${query}`);
                assert.deepEqual(f.engine.getState().results[0].matches, [
                    {
                        field: "title",
                        ranges: [range],
                    },
                ]);
                assert.equal(title
                    .slice(...range)
                    .normalize("NFD"), query.normalize("NFD"));
            }
        }
    },
);
test(
    "search does not match half of an original surrogate pair",
    async function (t) {
        const f = createFixture(t, {
            matching: {
                mode: "substring",
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("a", "😀")],
                },
            ],
        });

        for (const query of ["\ud83d", "\ude00"]) {
            (f.engine.config.query = query);

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), []);
        }
    },
);
test(
    "search can require case and accents while matching canonically equivalent composed text",
    async function (t) {
        const f = createFixture(t, {
            matching: {
                mode: "substring",
                caseSensitive: {
                    enabled: true,
                },
                diacriticSensitive: {
                    enabled: true,
                },
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [createItem("a", "Café")],
                },
            ],
        });

        for (const [query, expected] of [
            [
                "café",
                [],
            ],
            [
                "Cafe",
                [],
            ],
            [
                "Caf",
                ["a"],
            ],
            [
                "Cafe\u0301",
                ["a"],
            ],
        ]) {
            (f.engine.config.query = query);

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), expected, query);
        }
    },
);
test(
    "search accent-sensitive prefix and substring candidates cannot cut off composed or decomposed accents",
    async function (t) {
        for (const matchMode of ["prefix", "substring"]) {
            const f = createFixture(t, {
                matching: {
                    mode: matchMode,
                    diacriticSensitive: {
                        enabled: true,
                    },
                },
                query: "cafe",
                sources: [
                    {
                        id: "local",
                        label: "Local",
                        type: "static",
                        items: [createItem("composed", "café"), createItem("decomposed", "cafe\u0301")],
                    },
                ],
            });

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), []);

            (f.engine.config.query = "café");

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), ["composed", "decomposed"]);
            assert.deepEqual(f.engine
                .getState().results
                .map(function (result) { return (result.matches[0].ranges); }), [
                [
                    [0, 4],
                ],
                [
                    [0, 5],
                ],
            ]);
        }
    },
);
test(
    "search applies field weights within the exact-match priority band",
    async function (t) {
        const f = createFixture(t, {
            query: "alpha",
            fields: [
                {
                    name: "title",
                    weight: 5,
                },
                {
                    name: "body",
                    weight: 1,
                },
            ],
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [
                        createItem("a-body", "Other", {}, {
                            body: "alpha",
                        }),
                        createItem("z-title", "alpha"),
                        createItem("prefix", "alpha more"),
                    ],
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["z-title", "a-body", "prefix"]);
    },
);
test(
    "search combines strict equality, tag inclusion, numeric ranges, and ISO date ranges",
    async function (t) {
        const f = createFixture(t, {
            matching: {
                minQueryLength: 0,
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [
                        createItem("a", "A", {
                            kind: "doc",
                            tags: ["one", "two"],
                            price: 20,
                            date: "2026-10-15",
                        }),
                        createItem("b", "B", {
                            kind: "doc",
                            tags: ["one"],
                            price: 25,
                            date: "2026-10-16T12:00:00.000Z",
                        }),
                        createItem("c", "C", {
                            kind: "other",
                            tags: ["two"],
                            price: "20",
                            date: "not-a-date",
                        }),
                        createItem("d", "D"),
                    ],
                },
            ],
        });

        (f.engine.config.filters = [
            {
                field: "kind",
                operator: "equals",
                value: "doc",
            },
            {
                field: "tags",
                operator: "includes",
                values: ["one", "two"],
                mode: "all",
            },
            {
                field: "price",
                operator: "range",
                type: "number",
                min: 20,
                max: 25,
            },
            {
                field: "date",
                operator: "range",
                type: "date",
                min: "2026-10-15",
                max: "2026-10-16",
            },
        ]);

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);

        (f.engine.config.filters = [
            {
                field: "tags",
                operator: "includes",
                values: ["two"],
                mode: "any",
            },
        ]);

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["a", "c"]);

        (f.engine.config.filters = [
            {
                field: "price",
                operator: "equals",
                value: 20,
            },
        ]);

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);
        f.engine.clearFilters();
        await f.engine.collectResults();
        assert.equal(f.engine.getState().resultCount, 4);
    },
);
test(
    "search paginates local matches and resets counts and cursors when filters change",
    async function (t) {
        const f = createFixture(t, {
            query: "alpha",
            results: {
                batchSize: 2,
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: Array.from(
                        {
                            length: 5,
                        },
                        function (_, i) {
                            return (createItem(String(i), "Alpha", {
                                n: i,
                            }));
                        },
                    ),
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["0", "1"]);
        assert.equal(f.engine.getState().totalCount, 5);
        assert.equal(f.engine.getState().hasMore, true);
        await f.engine.loadMore();
        assert.deepEqual(getIds(f.engine.getState()), ["0", "1", "2", "3"]);
        await f.engine.loadMore();
        assert.equal(f.engine.getState().resultCount, 5);
        assert.equal(f.engine.getState().hasMore, false);
        assert.equal(await f.engine.loadMore(), false);

        (f.engine.config.filters = [
            {
                field: "n",
                operator: "range",
                type: "number",
                min: 4,
            },
        ]);

        assert.equal(f.engine.getState().totalCount, null);
        assert.equal(f.engine.getState().resultCount, 0);
        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["4"]);
    },
);
