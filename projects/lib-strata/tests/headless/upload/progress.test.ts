import assert from "node:assert/strict";
import { test } from "node:test";
import type { UploadError, UploadProgress, UploadProgressInput } from "workspace-packages/ui-engines/upload";
import { createFixture, file } from "#ui-engines/upload/tests/helpers";

function bytes(progress: UploadProgress) {
    return {
        loaded: progress.loaded,
        total: progress.total,
        ratio: progress.ratio,
    };
}

test(
    "progress is monotonic, retains its first known total, and does not imply server acceptance",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });

        engine.addFiles(file());

        const context = attempts[0].context;

        context.reportProgress({
            loaded: 2,
        });
        assert.deepEqual(bytes(engine.getState().items[0].progress), {
            loaded: 2,
            total: null,
            ratio: null,
        });
        context.reportProgress({
            loaded: 2,
            total: 10,
        });

        const before = engine.getState();
        const invalid: unknown[] = [
            null,
            {},
            {
                loaded: -1,
            },
            {
                loaded: 1,
            },
            {
                loaded: NaN,
            },
            {
                loaded: Infinity,
            },
            {
                loaded: "3",
            },
            {
                loaded: 11,
            },
            {
                loaded: 3,
                total: 0,
            },
            {
                loaded: 3,
                total: null,
            },
            {
                loaded: 3,
                total: 20,
            },
        ];

        context.reportProgress({
            loaded: 2,
            total: 10,
        });

        for (const input of invalid) context.reportProgress(input as UploadProgressInput);

        assert.equal(engine.getState(), before);

        context.reportProgress({
            loaded: 10,
        });
        assert.equal(engine.getState().items[0].progress.ratio, 1);
        assert.equal(engine.getState().items[0].status, "uploading");
        attempts[0].resolve("accepted");

        await attempts[0].promise;

        assert.equal(engine.getState().items[0].status, "succeeded");
    },
);

test(
    "snapshots freeze owned state while preserving opaque files and results",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });
        const value = file();

        engine.addFiles(value);

        const before = engine.getState();
        const result = {
            url: "/uploaded.txt",
        };

        for (const owned of [before, before.progress, before.items, before.items[0], before.items[0].entry, before.items[0].progress, before.config, before.config.queue, before.config.files]) {
            assert.equal(Object.isFrozen(owned), true);
        }

        assert.equal(Reflect.set(before.items[0], "status", "failed"), false);
        assert.equal(Object.isFrozen(value), false);
        attempts[0].resolve(result);

        await attempts[0].promise;

        const complete = engine.getState().items[0];

        assert.equal(complete.status, "succeeded");

        if (complete.status === "succeeded") {
            assert.equal(complete.result, result);
        }

        assert.equal(complete.entry.kind, "file");

        if (complete.entry.kind === "file") {
            assert.equal(complete.entry.file, value);
        }

        assert.equal(Object.isFrozen(result), false);
        assert.deepEqual(bytes(complete.progress), {
            loaded: 0,
            total: null,
            ratio: 1,
        });
        assert.equal(before.items[0].status, "uploading");
        assert.equal(before.items[0].progress.ratio, null);
    },
);

test(
    "uncancelled AbortError is a failure whose progress is retained until an explicit retry",
    async function (t) {
        const errors: UploadError[] = [];
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
            events: {
                onError: function (error) { errors.push(error); },
            },
        });
        const [id] = engine.addFiles(file()).accepted;
        const cause = new DOMException("transport aborted independently", "AbortError");

        attempts[0].context.reportProgress({
            loaded: 4,
            total: 8,
        });
        attempts[0].reject(cause);
        await assert.rejects(attempts[0].promise, {
            name: "AbortError",
        });

        const failed = engine.getState().items[0];

        assert.equal(failed.status, "failed");
        assert.equal(failed.progress.ratio, 0.5);
        assert.equal(errors.length, 1);
        assert.deepEqual(errors[0].metadata, {
            itemId: id,
            attempt: 1,
            path: failed.entry.path,
            entry: failed.entry,
            cause: cause,
        });

        if (failed.status === "failed") {
            assert.equal(Object.isFrozen(failed.error), true);
            assert.equal(Object.isFrozen(failed.error.metadata), true);
        }

        engine.config.queue.enabled = false;

        engine.retry(id);
        assert.equal(engine.getState().items[0].status, "queued");
        assert.equal("error" in engine.getState().items[0], false);
        assert.deepEqual(bytes(engine.getState().items[0].progress), {
            loaded: 0,
            total: null,
            ratio: null,
        });
        assert.equal(attempts.length, 1);
    },
);
