import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { createUpload } from "workspace-packages/ui-engines/upload";
import type { UploadContext, UploadError, UploadState } from "workspace-packages/ui-engines/upload";
import { createFixture, file } from "#ui-engines/upload/tests/helpers";

test(
    "cancelled retries wait for settlement, retain identity, and ignore old progress and success",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 1,
            },
        });
        const errors: UploadError[] = [];

        engine.config.events.onError = function (error) { errors.push(error); };

        const [first, second] = engine.addFiles([file("first"), file("second")]).accepted;
        const old = attempts[0];

        old.context.reportProgress({
            loaded: 2,
            total: 8,
        });
        assert.equal(engine.cancel(first), true);
        assert.equal(engine.cancel(first), false);
        assert.equal(old.context.signal.aborted, true);
        assert.equal(engine.getState().activeCount, 1);
        assert.equal(engine.retry(first), true);
        assert.equal(engine.retry(first), false);
        old.context.reportProgress({
            loaded: 8,
            total: 8,
        });
        assert.equal(engine.getState().items[0].progress.loaded, 0);
        assert.equal(attempts.length, 1);

        old.resolve("obsolete result");

        await old.promise;

        assert.equal(attempts[1].context.id, second);
        assert.equal(engine.getState().items[0].status, "queued");
        assert.equal("result" in engine.getState().items[0], false);
        attempts[1].resolve("second result");

        await attempts[1].promise;

        const retry = attempts[2];

        assert.equal(retry.context.id, first);
        assert.equal(retry.context.attempt, 2);
        old.context.reportProgress({
            loaded: 7,
            total: 8,
        });
        assert.equal(engine.getState().items[0].progress.loaded, 0);
        retry.resolve("current result");

        await retry.promise;

        const completed = engine.getState().items[0];

        assert.equal(completed.status, "succeeded");

        if (completed.status === "succeeded") {
            assert.equal(completed.result, "current result");
        }

        assert.deepEqual(errors, []);
        assert.equal(engine.retry(first), false);
    },
);

test(
    "removing active files retains their slots and late failures cannot recreate them",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 1,
            },
        });
        const errors: UploadError[] = [];

        engine.config.events.onError = function (error) { errors.push(error); };

        const [first, second] = engine.addFiles([file("first"), file("second")]).accepted;

        assert.equal(engine.remove(first), true);
        assert.equal(engine.remove(first), false);
        assert.equal(attempts[0].context.signal.aborted, true);
        assert.equal(engine.getState().activeCount, 1);
        assert.equal(attempts.length, 1);
        attempts[0].reject(new Error("late failure"));
        await assert.rejects(attempts[0].promise, /late failure/u);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.id; }), [second]);
        assert.equal(attempts[1].context.id, second);
        assert.deepEqual(errors, []);
    },
);

test(
    "clear cancels active work while preserving configuration and later additions",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 2,
            },
        });

        engine.addFiles([file("a"), file("b"), file("c")]);
        engine.clear();
        assert.deepEqual(engine.getState().items, []);
        assert.equal(engine.getState().activeCount, 2);
        assert.equal(attempts.every(function (attempt) { return attempt.context.signal.aborted; }), true);

        const [next] = engine.addFiles(file("next")).accepted;

        assert.equal(attempts.length, 2);
        attempts[0].resolve("old");

        await attempts[0].promise;

        assert.equal(attempts[2].context.id, next);
        assert.equal(engine.getState().items.length, 1);
        assert.deepEqual(engine.getState().config.queue, {
            enabled: true,
            concurrency: 2,
        });
    },
);

test(
    "clear commits removal before abort listeners add replacement work",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 1,
            },
        });

        engine.addFiles(file("old"));
        attempts[0].context.signal.addEventListener("abort", function () { engine.addFiles(file("replacement")); });
        engine.clear();
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.entry.path; }), ["replacement"]);
        assert.equal(attempts.length, 1);
        attempts[0].resolve("old");

        await attempts[0].promise;

        assert.equal(attempts[1].entry.path, "replacement");
    },
);

test(
    "destroy aborts requests and makes every retained callback and action inert",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });
        const received: UploadState[] = [];
        const errors: UploadError[] = [];

        engine.subscribe(function (state) { received.push(state); });

        engine.config.events.onError = function (error) { errors.push(error); };

        const [id] = engine.addFiles([file("a"), file("b")]).accepted;
        const before = engine.getState();
        const count = received.length;

        engine.destroy();
        engine.destroy();
        attempts[0].context.reportProgress({
            loaded: 8,
            total: 8,
        });
        attempts[0].resolve("late");
        attempts[1].reject(new Error("late"));
        await Promise.allSettled(attempts.map(function (attempt) { return attempt.promise; }));

        assert.equal(attempts.every(function (attempt) { return attempt.context.signal.aborted; }), true);
        assert.equal(received.length, count);
        assert.deepEqual(errors, []);
        assert.equal(before.items.length, 2);
        assert.equal(before.destroyed, false);
        assert.deepEqual(engine.getState().items, []);
        assert.equal(engine.getState().destroyed, true);
        assert.equal(engine.getState().activeCount, 0);
        assert.deepEqual(engine.addFiles(file()), {
            accepted: [],
            rejected: [],
        });
        assert.equal(engine.cancel(id), false);
        assert.equal(engine.retry(id), false);
        assert.equal(engine.remove(id), false);
        engine.start();
        engine.clear();

        engine.config.queue.concurrency = 0;

        engine.subscribe(function () { assert.fail("destroyed subscription must stay silent"); });
        assert.equal(engine.getState().config.queue.concurrency, 3);
    },
);

test(
    "synchronous transport throws fail once and release capacity for the next file",
    async function (t) {
        const cause = new Error("request setup failed");
        const errors: UploadError[] = [];
        const engine = createUpload({
            transport: function (value) {
                if (value.path === "bad") throw cause;

                return Promise.resolve("accepted");
            },

            config: {
                queue: {
                    enabled: true,
                    concurrency: 1,
                },
                events: {
                    onError: function (error) { errors.push(error); },
                },
            },
        });

        t.after(function () { engine.destroy(); });
        engine.addFiles([file("bad"), file("good")]);
        await setImmediate();
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.status; }), ["failed", "succeeded"]);
        assert.equal(engine.getState().activeCount, 0);
        assert.equal(errors.length, 1);
        assert.equal(errors[0].metadata?.cause, cause);
    },
);

test(
    "destroying during transport invocation still handles its eventual rejection",
    async function (t) {
        let context: UploadContext | undefined;
        const engine = createUpload({
            transport: function (_file, current) {
                context = current;

                engine.destroy();

                return Promise.reject(new Error("late rejection"));
            },

            config: {
                queue: {
                    enabled: true,
                },
            },
        });

        t.after(function () { engine.destroy(); });
        engine.addFiles([file("first"), file("never started")]);
        await setImmediate();
        assert.equal(context?.signal.aborted, true);
        assert.equal(engine.getState().destroyed, true);
        assert.deepEqual(engine.getState().items, []);
    },
);

test(
    "unreadable rejection messages fail safely and release the next queue slot",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 1,
            },
        });
        const errors: UploadError[] = [];
        const cause = new Error("original");

        engine.config.events.onError = function (error) { errors.push(error); };

        Object.defineProperty(cause, "message", {
            get: function () { throw new Error("message cannot be read"); },
        });
        engine.addFiles([file("bad"), file("next")]);
        attempts[0].reject(cause);
        await Promise.allSettled([attempts[0].promise]);
        await setImmediate();

        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.status; }), ["failed", "uploading"]);
        assert.equal(attempts.length, 2);
        assert.equal(engine.getState().activeCount, 1);
        assert.equal(errors.length, 1);
        assert.equal(errors[0].message, "The upload failed.");
        assert.equal(errors[0].metadata?.cause, cause);
    },
);

for (const action of ["remove", "destroy", "retry"] as const) {
    test(
        `failure normalization cannot overwrite a reentrant ${action}`,
        async function (t) {
            const { engine, attempts } = createFixture(t, {
                queue: {
                    enabled: true,
                    concurrency: 1,
                },
            });
            const errors: UploadError[] = [];
            const [id] = engine.addFiles(file()).accepted;
            const cause = new Error("original");
            let reads = 0;

            engine.config.events.onError = function (error) { errors.push(error); };

            Object.defineProperty(cause, "message", {
                get: function () {
                    reads++;

                    if (action === "destroy") {
                        engine.destroy();
                    } else if (action === "remove") {
                        engine.remove(id);
                    } else {
                        engine.cancel(id);
                        engine.retry(id);
                    }

                    return "failure";
                },
            });
            attempts[0].reject(cause);
            await Promise.allSettled([attempts[0].promise]);

            assert.equal(reads, 1);
            assert.deepEqual(errors, []);

            if (action === "retry") {
                assert.equal(attempts.length, 2);
                assert.equal(engine.getState().items[0].status, "uploading");
                assert.equal(engine.getState().items[0].attempt, 2);
                assert.equal(engine.getState().activeCount, 1);
            } else {
                assert.deepEqual(engine.getState().items, []);
                assert.equal(engine.getState().activeCount, 0);
                assert.equal(engine.getState().destroyed, action === "destroy");
            }
        },
    );
}
