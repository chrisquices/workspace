import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, result } from "./helpers.ts";

test(
    "replaces cumulative suffixes without duplicating stable finals or deduplicating legitimate words",
    function (t) {
        const { engine, event } = createFixture(t);

        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("go ", true), result("g")],
        });
        event("result", {
            resultIndex: 1,
            results: [result("go ", true), result("go ", true), result("again")],
        });
        event("result", {
            resultIndex: 2,
            results: [result("go ", true), result("go ", true), result("again!", true)],
        });

        assert.equal(engine.getState().finalTranscript, "go go again!");
        assert.equal(engine.getState().interimTranscript, "");
        assert.equal(engine.getState().results.length, 3);
    },
);

test(
    "truncates an interim tail even when the changed index equals the new list length",
    function (t) {
        const { engine, event } = createFixture(t);

        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("final ", true), result("one"), result("two")],
        });
        event("result", {
            resultIndex: 1,
            results: [result("final ", true)],
        });

        assert.equal(engine.getState().transcript, "final ");
        assert.equal(engine.getState().results.length, 1);
        event("result", {
            resultIndex: 0,
            results: [],
        });
        assert.deepEqual(engine.getState().results, []);
    },
);

test(
    "preserves multilingual whitespace and every ordered alternative and confidence exactly",
    function (t) {
        const { engine, event } = createFixture(t);

        engine.start();

        const native = [
            result("  こんにちは", true, 0, [
                {
                    transcript: "你好",
                    confidence: 0.4,
                },
            ]),
            result(" ¡hola!\n", false, 1),
        ];

        event("result", {
            resultIndex: 0,
            results: native,
        });

        native[0][0].transcript = "mutated native";
        native[0][1].confidence = 0;

        assert.deepEqual(engine.getState().results, [
            {
                index: 0,
                isFinal: true,
                alternatives: [
                    {
                        transcript: "  こんにちは",
                        confidence: 0,
                    },
                    {
                        transcript: "你好",
                        confidence: 0.4,
                    },
                ],
            },
            {
                index: 1,
                isFinal: false,
                alternatives: [
                    {
                        transcript: " ¡hola!\n",
                        confidence: 1,
                    },
                ],
            },
        ]);
        assert.equal(engine.getState().finalTranscript, "  こんにちは");
        assert.equal(engine.getState().interimTranscript, " ¡hola!\n");
        assert.equal(engine.getState().transcript, "  こんにちは ¡hola!\n");
    },
);

test(
    "reset hides the observed final prefix while allowing current interim slots to finalize later",
    function (t) {
        const { engine, event, calls } = createFixture(t);

        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("hidden ", true), result("maybe")],
        });

        assert.equal(engine.reset(), true);
        assert.equal(engine.reset(), false);
        assert.equal(engine.getState().transcript, "");
        event("result", {
            resultIndex: 1,
            results: [result("hidden ", true), result("new ", true), result("next")],
        });
        assert.equal(engine.getState().transcript, "new next");
        assert.deepEqual(engine
            .getState().results
            .map(function (value) { return (value.index); }), [1, 2]);
        engine.reset();
        event("result", {
            resultIndex: 0,
            results: [result("hidden ", true), result("new ", true), result("final", true)],
        });
        assert.equal(engine.getState().transcript, "final");
        assert.deepEqual(engine
            .getState().results
            .map(function (value) { return (value.index); }), [2]);
        event("end");
        assert.equal(engine.reset(), true);
        assert.equal(engine.getState().transcript, "");
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start"]);
    },
);

test(
    "does not retain hidden result indices across a newly accepted session",
    function (t) {
        const { engine, event } = createFixture(t);

        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("old", true)],
        });
        engine.reset();
        event("end");
        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("fresh", true)],
        });

        assert.equal(engine.getState().transcript, "fresh");
        assert.equal(engine.getState().results[0].index, 0);
    },
);

for (const [name, payload] of [
    [
        "negative changed index",
        {
            resultIndex: -1,
            results: [],
        },
    ],
    [
        "fractional changed index",
        {
            resultIndex: 0.5,
            results: [],
        },
    ],
    [
        "missing unchanged prefix",
        {
            resultIndex: 3,
            results: {
                length: 3,
            },
        },
    ],
    [
        "changed index past length",
        {
            resultIndex: 2,
            results: [result("one")],
        },
    ],
    [
        "non-integer list length",
        {
            resultIndex: 0,
            results: {
                length: 1.1,
            },
        },
    ],
    [
        "missing result list",
        {
            resultIndex: 0,
            results: null,
        },
    ],
    [
        "missing alternative",
        {
            resultIndex: 0,
            results: [
                {
                    isFinal: true,
                    length: 1,
                },
            ],
        },
    ],
    [
        "empty alternatives",
        {
            resultIndex: 0,
            results: [
                {
                    isFinal: true,
                    length: 0,
                },
            ],
        },
    ],
    [
        "non-boolean finality",
        {
            resultIndex: 0,
            results: [
                {
                    isFinal: 1,
                    length: 1,
                    0: {
                        transcript: "bad",
                        confidence: 1,
                    },
                },
            ],
        },
    ],
    [
        "non-string transcript",
        {
            resultIndex: 0,
            results: [result(1)],
        },
    ],
    [
        "negative confidence",
        {
            resultIndex: 0,
            results: [result("bad", true, -1)],
        },
    ],
    [
        "excess confidence",
        {
            resultIndex: 0,
            results: [result("bad", true, 2)],
        },
    ],
    [
        "non-finite confidence",
        {
            resultIndex: 0,
            results: [result("bad", true, NaN)],
        },
    ],
]) {
    test(
        `rejects ${name} atomically without changing the visible result`,
        function (t) {
            const { engine, event, errors, changes } = createFixture(t);

            engine.start();
            event("result", {
                resultIndex: 0,
                results: [result("preserved", true)],
            });

            const count = changes.length;

            event("result", payload);

            assert.equal(engine.getState().transcript, "preserved");
            assert.equal(changes.length, count);
            assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-result-invalid"]);
            assert.equal(engine.getState().status, "starting");
        },
    );
}

test(
    "discards a valid partial suffix when a later native alternative getter throws",
    function (t) {
        const { engine, event, errors } = createFixture(t);

        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("original", true)],
        });

        const bad = result("second");

        Object.defineProperty(bad[0], "confidence", {
            get() { throw new Error("Native getter failed"); },
        });

        event("result", {
            resultIndex: 0,
            results: [result("must not commit", true), bad],
        });

        assert.equal(engine.getState().transcript, "original");
        assert.equal(errors[0].id, "recognition-result-invalid");
    },
);

test(
    "ignores a result after its native getter reenters abort",
    function (t) {
        const { engine, event } = createFixture(t);

        engine.start();

        const native = result("ignored", true);

        Object.defineProperty(native[0], "transcript", {
            get() {
                engine.abort();

                return "ignored";
            },
        });

        event("result", {
            resultIndex: 0,
            results: [native],
        });

        assert.equal(engine.getState().transcript, "");
        assert.equal(engine.getState().status, "aborting");
    },
);
