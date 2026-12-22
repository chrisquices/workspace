import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createItem, getIds, settle } from "./helpers.ts";

test(
    "search literal finds complete JSON phrases in each configured field without joining tokens or fields",
    async function (t) {
        const f = createFixture(t, {
            query: "\"uid\": \"abc\"",
            matching: {
                mode: "literal",
            },
            fields: [
                {
                    name: "body",
                },
                {
                    name: "title",
                },
            ],
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [
                        createItem("phrase", "\"uid\": \"abc\" | \"uid\": \"abc\"", {}, {
                            body: "\"uid\": \"abc\"",
                        }),
                        createItem("separated", "\"uid\": other \"abc\""),
                        createItem("cross-field", "\"uid\":", {}, {
                            body: "\"abc\"",
                        }),
                        createItem("punctuation", "uid: abc"),
                    ],
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["phrase"]);
        assert.deepEqual(f.engine.getState().results[0].matches, [
            {
                field: "body",
                ranges: [
                    [0, 12],
                ],
            },
            {
                field: "title",
                ranges: [
                    [0, 12],
                    [15, 27],
                ],
            },
        ]);
    },
);
test(
    "search literal preserves adjacent occurrences and takes left-to-right non-overlapping matches",
    async function (t) {
        for (const [title, query, ranges] of [
            [
                "aaaaa",
                "aa",
                [
                    [0, 2],
                    [2, 4],
                ],
            ],
            [
                "banana",
                "ana",
                [
                    [1, 4],
                ],
            ],
            [
                "aaa",
                "a",
                [
                    [0, 1],
                    [1, 2],
                    [2, 3],
                ],
            ],
            [
                "abababa",
                "aba",
                [
                    [0, 3],
                    [4, 7],
                ],
            ],
            [
                "😀😀😀",
                "😀😀",
                [
                    [0, 4],
                ],
            ],
        ]) {
            const f = createFixture(t, {
                query: query,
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

            await f.engine.collectResults();
            assert.deepEqual(f.engine.getState().results[0].matches, [
                {
                    field: "title",
                    ranges: ranges,
                },
            ], title);
        }
    },
);
test(
    "search literal preserves spaces and line breaks while token modes still trim and split queries",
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
                    items: [createItem("a", " a  a \na ")],
                },
            ],
        });

        for (const [query, ranges] of [
            [
                " a ",
                [
                    [0, 3],
                    [3, 6],
                ],
            ],
            [
                "  ",
                [
                    [2, 4],
                ],
            ],
            [
                "\na ",
                [
                    [6, 9],
                ],
            ],
            [
                " ",
                [
                    [0, 1],
                    [2, 3],
                    [3, 4],
                    [5, 6],
                    [8, 9],
                ],
            ],
        ]) {
            f.engine.config.query = query;

            assert.equal(await f.engine.collectResults(), true);
            assert.deepEqual(f.engine.getState().results[0].matches, [
                {
                    field: "title",
                    ranges: ranges,
                },
            ], JSON.stringify(query));
        }

        f.engine.config.query = " a ";
        f.engine.config.matching.mode = "substring";

        await f.engine.collectResults();
        assert.deepEqual(f.engine.getState().results[0].matches, [
            {
                field: "title",
                ranges: [
                    [1, 2],
                ],
            },
        ]);
    },
);
test(
    "search literal uses untrimmed normalized minimum length and empty queries browse without zero-length matches",
    async function (t) {
        const f = createFixture(t, {
            matching: {
                mode: "literal",
                minQueryLength: 2,
            },
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [
                        createItem("a", "  ", {
                            kind: "keep",
                        }),
                        createItem("b", "Other"),
                    ],
                },
            ],
        });

        f.engine.config.query = " ";

        assert.equal(await f.engine.collectResults(), false);

        f.engine.config.query = "  ";

        assert.equal(await f.engine.collectResults(), true);
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);

        f.engine.config.query = "😀";

        assert.equal(await f.engine.collectResults(), false);

        f.engine.config.matching.minQueryLength = 0;
        f.engine.config.filters = [
            {
                field: "kind",
                operator: "equals",
                value: "keep",
            },
        ];

        for (const query of ["", "\u0301"]) {
            f.engine.config.query = query;

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), ["a"]);
            assert.deepEqual(f.engine.getState().results[0].matches, []);
            assert.equal(f.engine.getState().results[0].score, 0);
        }
    },
);
test(
    "search literal keeps original UTF-16 ranges through case, accents, canonical sequences and astral characters",
    async function (t) {
        const samples = [
            {
                title: "😀 Café Cafe\u0301 CAFÉ",
                query: "cafe",
                ranges: [
                    [3, 7],
                    [8, 13],
                    [14, 18],
                ],
            },
            {
                title: "İİ",
                query: "i",
                ranges: [
                    [0, 1],
                    [1, 2],
                ],
            },
            {
                title: "ΟΣ ος οσ",
                query: "οσ",
                ranges: [
                    [0, 2],
                    [3, 5],
                    [6, 8],
                ],
            },
            {
                title: "𐐀𐐀",
                query: "𐐨",
                ranges: [
                    [0, 2],
                    [2, 4],
                ],
            },
            {
                title: "a\u0315\u0300a\u0300\u0315",
                query: "a\u0300\u0315",
                sensitive: true,
                ranges: [
                    [0, 3],
                    [3, 6],
                ],
            },
            {
                title: "가가",
                query: "가",
                sensitive: true,
                ranges: [
                    [0, 1],
                    [1, 2],
                ],
            },
        ];

        for (const sample of samples) {
            const f = createFixture(t, {
                query: sample.query,
                matching: {
                    mode: "literal",
                    caseSensitive: {
                        enabled: sample.sensitive ?? false,
                    },
                    diacriticSensitive: {
                        enabled: sample.sensitive ?? false,
                    },
                },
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
            assert.deepEqual(f.engine.getState().results[0].matches, [
                {
                    field: "title",
                    ranges: sample.ranges,
                },
            ], sample.title);
        }
    },
);
test(
    "search literal respects sensitivity and never splits original combining clusters or surrogate pairs",
    async function (t) {
        const f = createFixture(t, {
            matching: {
                mode: "literal",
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
                    items: [createItem("a", "😀CaféCafe\u0301가")],
                },
            ],
        });

        for (const query of ["café", "Cafe", "\u0301", "\ud83d", "\ude00", "\u1100"]) {
            f.engine.config.query = query;

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), [], query);
        }

        f.engine.config.query = "Café";

        await f.engine.collectResults();
        assert.deepEqual(f.engine.getState().results[0].matches, [
            {
                field: "title",
                ranges: [
                    [2, 6],
                    [6, 11],
                ],
            },
        ]);
    },
);
test(
    "search source order preserves snapshots and item-based pages independently of matching mode and relevance weights",
    async function (t) {
        for (const matchMode of ["fuzzy", "prefix", "substring", "literal"]) {
            const f = createFixture(t, {
                query: "alpha",
                matching: {
                    mode: matchMode,
                },
                results: {
                    order: "source",
                    batchSize: 1,
                },
                sources: [
                    {
                        id: "first",
                        label: "First",
                        type: "static",
                        items: [createItem("z", "Beta alpha alpha"), createItem("a", "alpha")],
                    },
                    {
                        id: "weighted",
                        label: "Weighted",
                        type: "static",
                        weight: 10,
                        items: [createItem("m", "alpha")],
                    },
                ],
            });

            await f.engine.collectResults();
            assert.deepEqual(getIds(f.engine.getState()), ["z", "m"], matchMode);
            assert.equal(f.engine.getState().resultCount, 2);
            assert.equal(f.engine.getState().totalCount, 3);
            assert.equal(f.engine.getState().results[0].score, 0.9);

            if (matchMode === "literal") {
                assert.deepEqual(f.engine.getState().results[0].matches, [
                    {
                        field: "title",
                        ranges: [
                            [5, 10],
                            [11, 16],
                        ],
                    },
                ]);
            }

            await f.engine.loadMore();
            assert.deepEqual(getIds(f.engine.getState()), ["z", "a", "m"]);
            assert.deepEqual(f.engine
                .getState().groups
                .map(function (group) { return (group.results.map(function (result) { return (result.item.id); })); }), [
                ["z", "a"],
                ["m"],
            ]);

            f.engine.config.results.order = "relevance";

            await f.engine.collectResults();
            await f.engine.loadMore();
            assert.deepEqual(getIds(f.engine.getState()), ["m", "a", "z"]);
        }
    },
);
test(
    "search literal relevance uses field weights and whole-field priority without counting repeated occurrences as extra relevance",
    async function (t) {
        const f = createFixture(t, {
            query: "alpha",
            matching: {
                mode: "literal",
            },
            fields: [
                {
                    name: "title",
                    weight: 3,
                },
                {
                    name: "body",
                },
            ],
            sources: [
                {
                    id: "local",
                    label: "Local",
                    type: "static",
                    items: [
                        createItem("body", "Other", {}, {
                            body: "alpha alpha",
                        }),
                        createItem("single", "alpha more"),
                        createItem("repeated", "alpha more alpha"),
                        createItem("exact", "Other", {}, {
                            body: "alpha",
                        }),
                    ],
                },
            ],
        });

        await f.engine.collectResults();
        assert.deepEqual(getIds(f.engine.getState()), ["exact", "repeated", "single", "body"]);
        assert.equal(f.engine.getState().results[1].score, f.engine.getState().results[2].score);
    },
);
test(
    "search source order follows reordered live snapshots and replaces their occurrence ranges",
    async function (t) {
        const first = createItem("z", "alpha alpha");
        const second = createItem("a", "alpha");
        let items = [first, second];
        let invalidate;
        const f = createFixture(t, {
            query: "alpha",
            matching: {
                mode: "literal",
            },
            results: {
                order: "source",
                batchSize: 1,
            },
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
        await f.engine.loadMore();
        assert.deepEqual(getIds(f.engine.getState()), ["z", "a"]);

        items = [second, first];

        invalidate();
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["a"]);
        await f.engine.loadMore();
        assert.deepEqual(getIds(f.engine.getState()), ["a", "z"]);
        assert.equal(f.engine.getState().results[1].item.data, first.data);

        items = [createItem("z", "Other"), createItem("b", "alpha alpha alpha")];

        invalidate();
        await settle();
        assert.deepEqual(getIds(f.engine.getState()), ["b"]);
        assert.deepEqual(f.engine.getState().results[0].matches, [
            {
                field: "title",
                ranges: [
                    [0, 5],
                    [6, 11],
                    [12, 17],
                ],
            },
        ]);
    },
);
