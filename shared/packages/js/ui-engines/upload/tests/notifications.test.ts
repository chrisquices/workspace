import assert from "node:assert/strict";
import { test } from "node:test";
import type { UploadState } from "workspace-packages/ui-engines/upload";
import { createFixture, file } from "#ui-engines/upload/tests/helpers";

test(
    "state reads, subscriptions, and no-op actions are silent",
    function (t) {
        const { engine } = createFixture(t);
        const received: UploadState[] = [];
        const unsubscribe = engine.subscribe(function (state) { received.push(state); });

        engine.getState();
        engine.addFiles([]);
        engine.clear();
        engine.cancel("missing");
        engine.retry("missing");
        engine.remove("missing");

        engine.config.queue.enabled = false;

        assert.deepEqual(received, []);
        engine.addFiles(file());
        assert.equal(received.length, 1);
        assert.equal(received[0], engine.getState());
        unsubscribe();
        unsubscribe();
        engine.clear();
        assert.equal(received.length, 1);
    },
);

test(
    "a subscriber can cancel before scheduling and later subscribers only see current state",
    function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });
        const received: UploadState[] = [];

        engine.subscribe(function (state) {
            for (const item of state.items) {
                if (item.status === "queued") {
                    engine.cancel(item.id);
                }
            }
        });
        engine.subscribe(function (state) { received.push(state); });
        engine.addFiles(file());
        assert.equal(attempts.length, 0);
        assert.deepEqual(received.map(function (state) { return state.items[0].status; }), ["cancelled"]);
    },
);

test(
    "reentrant configuration changes stop filling otherwise available slots",
    function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 3,
            },
        });

        engine.config.events.onChange = function (state) {
            if (state.activeCount) {
                engine.config.queue.enabled = false;
            }
        };

        engine.addFiles([file("a"), file("b"), file("c")]);
        assert.equal(attempts.length, 1);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.status; }), ["uploading", "queued", "queued"]);
    },
);

test(
    "throwing observers and error callbacks do not block other listeners or the queue",
    async function (t) {
        const logged = t.mock.method(console, "error", function () {});
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 1,
            },
        });
        const received: UploadState[] = [];

        engine.config.events.onError = function () { throw new Error("error observer failed"); };

        engine.subscribe(function () { throw new Error("state observer failed"); });
        engine.subscribe(function (state) { received.push(state); });
        engine.addFiles([file("bad"), file("next")]);
        attempts[0].reject(new Error("request failed"));
        await assert.rejects(attempts[0].promise, /request failed/u);
        assert.equal(attempts.length, 2);
        assert.equal(received.at(-1), engine.getState());
        assert.equal(logged.mock.callCount() > 0, true);
    },
);

test(
    "error callbacks can retry immediately without preserving the failed outcome",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 1,
            },
        });
        let errors = 0;

        engine.config.events.onError = function (error) {
            errors++;

            engine.retry(error.metadata!.itemId!);
        };

        const [id] = engine.addFiles(file()).accepted;

        attempts[0].reject(new Error("first attempt"));
        await assert.rejects(attempts[0].promise, /first attempt/u);
        assert.equal(errors, 1);
        assert.equal(attempts.length, 2);
        assert.equal(attempts[1].context.id, id);
        assert.equal(attempts[1].context.attempt, 2);
        assert.equal("error" in engine.getState().items[0], false);
        assert.equal(engine.getState().activeCount, 1);
    },
);

test(
    "destruction from a subscriber stops later delivery and queued transports",
    function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });

        engine.subscribe(function () { engine.destroy(); });
        engine.subscribe(function () { assert.fail("must not deliver after destruction"); });
        engine.addFiles([file("a"), file("b")]);
        assert.equal(attempts.length, 0);
        assert.equal(engine.getState().destroyed, true);
    },
);

test(
    "filter changes inside an admission notification cannot prematurely start work",
    function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });
        let changed = false;

        engine.config.events.onChange = function () {
            if (!changed) {
                changed = true;
                engine.config.files.accept = [".txt"];
                engine.config.queue.enabled = false;
            }
        };

        engine.addFiles(file());
        assert.equal(attempts.length, 0);
        assert.equal(engine.getState().items[0].status, "queued");
    },
);

test(
    "rejection callbacks finish their queue changes before any accepted upload can start",
    function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
            files: {
                accept: [".txt"],
            },
        });

        engine.config.events.onError = function () {
            engine.config.files.accept = [".txt", ".md"];
            engine.config.queue.enabled = false;
        };

        engine.addFiles([file("valid.txt"), file("invalid.exe")]);
        assert.equal(attempts.length, 0);
        assert.equal(engine.getState().items[0].status, "queued");
    },
);
