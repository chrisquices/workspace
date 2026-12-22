import assert from "node:assert/strict";
import { test } from "node:test";
import { createUpload } from "workspace-packages/ui-engines/upload";
import type { UploadOptions } from "workspace-packages/ui-engines/upload";
import { createFixture, createTransport, file } from "#ui-engines/upload/tests/helpers";

test(
    "queue respects FIFO, live concurrency changes, and disabled scheduling",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                concurrency: 2,
            },
        });
        const files = [file("a"), file("b"), file("c"), file("d")];
        const ids = engine.addFiles(files).accepted;

        assert.equal(attempts.length, 0);
        engine.start();
        engine.start();
        assert.deepEqual(attempts.map(function (attempt) { return attempt.entry.kind === "file" ? attempt.entry.file : undefined; }), files.slice(0, 2));

        engine.config.queue.concurrency = 1;

        attempts[0].resolve("a");

        await attempts[0].promise;

        assert.equal(engine.getState().activeCount, 1);
        assert.equal(attempts.length, 2);
        assert.equal(attempts[1].context.signal.aborted, false);

        engine.config.queue.enabled = false;

        attempts[1].resolve("b");

        await attempts[1].promise;
        engine.config.queue.concurrency = 2;

        assert.equal(attempts.length, 2);

        engine.start();
        assert.deepEqual(attempts.map(function (attempt) { return attempt.entry.kind === "file" ? attempt.entry.file : undefined; }), files);
        assert.equal(engine.getState().activeCount, 2);
        attempts[3].resolve("d");
        attempts[2].resolve("c");
        await Promise.all([attempts[2].promise, attempts[3].promise]);

        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.id; }), ids);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.status; }), Array(4).fill("succeeded"));
        assert.equal(engine.getState().activeCount, 0);
    },
);

test(
    "raising concurrency fills slots immediately without restarting active requests",
    function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 1,
            },
        });

        engine.addFiles([file("a"), file("b"), file("c")]);

        engine.config.queue.concurrency = 3;

        assert.equal(attempts.length, 3);
        assert.deepEqual(attempts.map(function (attempt) { return attempt.context.attempt; }), [1, 1, 1]);
        assert.equal(engine.getState().activeCount, 3);
    },
);

test(
    "file shape validation is atomic and duplicate destinations are rejected with stable IDs",
    function (t) {
        const { engine, attempts } = createFixture(t);
        const empty = new File([], "empty.txt");
        const before = engine.getState();

        assert.throws(
            function () {
                engine.addFiles([
                    empty,
                    {} as File,
                ]);
            },
            TypeError,
        );
        assert.equal(engine.getState(), before);
        assert.equal(attempts.length, 0);

        const result = engine.addFiles([empty, empty]);
        const ids = result.accepted;

        assert.equal(ids.length, 1);
        assert.equal(result.rejected[0].error.id, "path-conflict");

        const item = engine.getState().items[0];

        assert.equal(item.entry.kind, "file");

        if (item.entry.kind === "file") {
            assert.equal(item.entry.file, empty);
        }

        engine.clear();
        assert.equal(ids.includes(engine.addFiles(empty).accepted[0]), false);
    },
);

test(
    "configuration rejects invalid input and preserves complete groups on failed updates",
    function (t) {
        const { engine, attempts } = createFixture(t);

        engine.addFiles(file());

        const before = engine.getState();

        for (const concurrency of [0, -1, 1.5, Infinity, NaN, "2", Number.MAX_SAFE_INTEGER + 1]) {
            assert.throws(
                function () {
                    Reflect.set(engine.config, "queue", {
                        enabled: true,
                        concurrency: concurrency,
                    });
                },
                TypeError,
            );
            assert.equal(engine.getState(), before);
        }

        assert.throws(function () { Reflect.set(engine.config.queue, "unknown", true); }, TypeError);
        assert.throws(function () { Reflect.set(engine.config.events, "onError", true); }, TypeError);
        assert.equal(attempts.length, 0);

        engine.config.queue = {
            concurrency: 1,
        };

        assert.deepEqual(engine.getState().config.queue, {
            enabled: false,
            concurrency: 1,
        });
    },
);

test(
    "construction validates transport and configuration before creating work",
    function () {
        const { transport } = createTransport();
        const inputs: unknown[] = [
            undefined,
            null,
            {
                transport: null,
                config: {},
            },
            {
                transport: transport,
            },
            {
                transport: transport,
                config: {
                    unknown: true,
                },
            },
            {
                transport: transport,
                config: {
                    queue: {
                        enabled: null,
                    },
                },
            },
            {
                transport: transport,
                config: {
                    events: {
                        onChange: false,
                    },
                },
            },
        ];

        for (const input of inputs) {
            assert.throws(function () { createUpload(input as UploadOptions); }, TypeError);
        }
    },
);

test(
    "construction captures and validates the transport only once",
    async function (t) {
        const requests = createTransport();
        let reads = 0;
        const engine = createUpload({
            get transport() {
                reads++;
                return reads === 1 ? requests.transport : function () { throw new Error("transport was read again"); };
            },

            config: {
                queue: {
                    enabled: true,
                },
            },
        });

        t.after(async function () {
            engine.destroy();
            await requests.release();
        });
        engine.addFiles(file());
        assert.equal(reads, 1);
        assert.equal(requests.attempts.length, 1);
    },
);
