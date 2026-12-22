import assert from "node:assert/strict";
import { test } from "node:test";
import type { UploadState } from "workspace-packages/ui-engines/upload";
import { createClock, createFixture, file } from "#ui-engines/upload/tests/helpers";

test(
    "summaries follow a mixed queue through active work, pause, finalization, and success",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                concurrency: 3,
            },
        });

        engine.addFiles(Array.from({
            length: 12,
        }, function (_value, index) { return file(`${index}.txt`); }));
        assert.equal(engine.getState().statusSummaryFormatted, "12 items queued");
        engine.start();
        attempts[0].resolve("done");
        attempts[1].resolve("done");
        await Promise.all([attempts[0].promise, attempts[1].promise]);

        const running = engine.getState();

        assert.equal(running.statusSummaryFormatted, "3 uploading · 7 queued · 2 uploaded");

        engine.config.queue.enabled = false;

        for (const attempt of attempts.slice(2, 5)) attempt.resolve("done");

        await Promise.all(attempts
            .slice(2, 5)
            .map(function (attempt) { return attempt.promise; }),
        );
        assert.equal(engine.getState().statusFormatted, "Paused");
        assert.equal(engine.getState().statusSummaryFormatted, "5 uploaded · 7 waiting");
        assert.equal(engine.getState().progress.remainingFormatted, null);

        engine.config.queue.concurrency = 12;

        engine.start();

        for (const attempt of attempts.slice(5, 10)) attempt.resolve("done");

        await Promise.all(attempts
            .slice(5, 10)
            .map(function (attempt) { return attempt.promise; }),
        );

        for (const attempt of attempts.slice(10)) attempt.context.reportProgress({
            loaded: 10,
            total: 10,
        });

        assert.equal(engine.getState().statusFormatted, "Finishing…");
        assert.equal(engine.getState().statusSummaryFormatted, "10 uploaded · 2 finalizing");
        assert.equal(engine.getState().progress.remainingFormatted, null);

        for (const attempt of attempts.slice(10)) attempt.resolve("done");

        await Promise.all(attempts
            .slice(10)
            .map(function (attempt) { return attempt.promise; }),
        );

        const completed = engine.getState();

        assert.equal(completed.statusFormatted, "Completed");
        assert.equal(completed.progress.remainingSeconds, 0);
        assert.equal(completed.progress.remainingFormatted, null);
        assert.equal(completed.progress.remainingFormatted ?? completed.statusSummaryFormatted, "12 items uploaded");
        assert.equal(running.statusSummaryFormatted, "3 uploading · 7 queued · 2 uploaded");
    },
);

test(
    "completed summaries include failures and update after removal and retries without counting attempts",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 14,
            },
        });
        const ids = engine.addFiles(Array.from({
            length: 14,
        }, function (_value, index) { return file(`${index}.txt`); })).accepted;

        for (const attempt of attempts.slice(0, 12)) attempt.resolve("done");

        for (const attempt of attempts.slice(12)) attempt.reject(new Error("failed"));

        await Promise.allSettled(attempts.map(function (attempt) { return attempt.promise; }));
        assert.equal(engine.getState().statusSummaryFormatted, "12 items uploaded · 2 failed");
        assert.equal(engine.getState().progress.remainingFormatted, null);
        engine.remove(ids[13]);
        assert.equal(engine.getState().statusSummaryFormatted, "12 items uploaded · 1 failed");
        engine.retry(ids[12]);
        assert.equal(engine.getState().statusSummaryFormatted, "1 uploading · 12 uploaded");
        attempts[14].resolve("done");

        await attempts[14].promise;

        assert.equal(engine.getState().statusSummaryFormatted, "13 items uploaded");
        engine.clear();

        const [cancelled] = engine.addFiles(file("cancel.txt")).accepted;

        engine.cancel(cancelled);
        assert.equal(engine.getState().statusSummaryFormatted, "1 item cancelled");
        assert.equal(engine.getState().progress.remainingFormatted, null);
    },
);

test(
    "queue status is independent of ETA and the subtitle fallback is always populated",
    async function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t);
        const idle = engine.getState();

        assert.equal(idle.status, "idle");
        assert.equal(idle.statusFormatted, "Idle");
        assert.equal(idle.statusSummaryFormatted, "No items added");
        assert.equal(idle.progress.remainingFormatted, null);

        const snapshots: UploadState[] = [];

        engine.subscribe(function (state) { snapshots.push(state); });
        engine.addFiles(file());
        assert.equal(engine.getState().status, "paused");
        assert.equal(engine.getState().statusFormatted, "Paused");
        assert.equal(engine.getState().items[0].status, "queued");
        assert.equal(engine.getState().items[0].statusFormatted, "Queued");
        assert.equal(engine.getState().statusSummaryFormatted, "1 item queued");
        assert.equal(engine.getState().items[0].progress.remainingFormatted, null);

        engine.start();

        const active = engine.getState();

        assert.equal(active.status, "processing");
        assert.equal(active.statusFormatted, "Processing…");
        assert.equal(active.items[0].status, "uploading");
        assert.equal(active.items[0].statusFormatted, "Uploading…");
        assert.equal(active.statusSummaryFormatted, "1 item uploading");
        assert.equal(active.progress.remainingFormatted, "Calculating time remaining…");
        assert.equal(active.items[0].progress.remainingFormatted, "Calculating time remaining…");
        assert.equal(active.progress.remainingSeconds, null);

        clock.advance(1000);
        attempts[0].context.reportProgress({
            loaded: 100,
            total: 1000,
        });
        assert.equal(engine.getState().status, "processing");
        assert.equal(engine.getState().statusFormatted, "Processing…");
        assert.equal(engine.getState().progress.remainingFormatted, "9 seconds remaining");
        assert.equal(engine.getState().items[0].progress.remainingFormatted, "9 seconds remaining");
        attempts[0].context.reportProgress({
            loaded: 1000,
        });
        assert.equal(engine.getState().status, "finishing");
        assert.equal(engine.getState().statusFormatted, "Finishing…");
        assert.equal(engine.getState().statusSummaryFormatted, "1 item finalizing");
        assert.equal(engine.getState().progress.remainingFormatted, null);
        assert.equal(engine.getState().items[0].progress.remainingFormatted, null);
        assert.equal(engine.getState().items[0].status, "uploading");
        attempts[0].resolve("accepted");

        await attempts[0].promise;

        assert.equal(engine.getState().status, "completed");
        assert.equal(engine.getState().statusFormatted, "Completed");
        assert.equal(engine.getState().items[0].statusFormatted, "Succeeded");
        assert.equal(engine.getState().statusSummaryFormatted, "1 item uploaded");
        assert.equal(engine.getState().progress.remainingFormatted, null);
        assert.equal(active.status, "processing");
        assert.equal(idle.status, "idle");
        engine.clear();
        assert.equal(engine.getState().status, "idle");
        assert.equal(engine.getState().statusSummaryFormatted, "No items added");
        assert.equal(engine.getState().progress.remainingFormatted, null);

        for (const state of snapshots) {
            const subtitle = state.progress.remainingFormatted ?? state.statusSummaryFormatted;

            assert.equal(typeof subtitle, "string");
            assert.notEqual(subtitle.length, 0);
            assert.notEqual(state.statusSummaryFormatted.length, 0);
            assert.notEqual(state.statusFormatted.length, 0);

            for (const item of state.items) {
                if (item.progress.remainingFormatted !== null) {
                    assert.equal(typeof item.progress.remainingFormatted, "string");
                    assert.notEqual(item.progress.remainingFormatted.length, 0);
                }

                assert.notEqual(item.statusFormatted.length, 0);
            }
        }
    },
);

test(
    "mixed outcomes do not override running work and disabling scheduling waits for active operations",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 2,
            },
        });
        const ids = engine.addFiles([file("bad"), file("good"), file("next"), file("queued")]).accepted;

        attempts[0].reject(new Error("one file failed"));
        await assert.rejects(attempts[0].promise, /one file failed/u);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.status; }), ["failed", "uploading", "uploading", "queued"]);
        assert.equal(engine.getState().items[0].statusFormatted, "Failed");
        assert.equal(engine.getState().status, "processing");
        assert.equal(engine.getState().progress.remainingFormatted, null);

        engine.config.queue.enabled = false;

        assert.equal(engine.getState().status, "processing");
        attempts[1].resolve("done");

        await attempts[1].promise;

        assert.equal(engine.getState().status, "processing");
        attempts[2].resolve("done");

        await attempts[2].promise;

        assert.equal(engine.getState().status, "paused");
        assert.equal(engine.getState().statusSummaryFormatted, "2 uploaded · 1 waiting · 1 failed");
        assert.equal(engine.getState().progress.remainingFormatted, null);
        engine.start();
        assert.equal(engine.getState().status, "processing");
        engine.cancel(ids[3]);
        assert.equal(engine.getState().status, "completed");
        assert.equal(engine.getState().items[3].statusFormatted, "Cancelled");
        assert.equal(engine.getState().statusSummaryFormatted, "2 items uploaded · 1 failed · 1 cancelled");
        assert.equal(engine.getState().items[3].progress.remainingFormatted, null);
        assert.equal(engine.getState().activeCount, 1);
    },
);

test(
    "blocked directory descendants need attention only when no other queued or running work can proceed",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });

        engine.addEntries({
            kind: "directory",
            path: "root/child",
        });

        const root = engine.getState().items[0].id;

        assert.equal(engine.getState().status, "processing");
        assert.equal(engine.getState().progress.remainingFormatted, null);
        attempts[0].reject(new Error("directory failed"));
        await assert.rejects(attempts[0].promise, /directory failed/u);
        assert.equal(engine.getState().status, "needs-attention");
        assert.equal(engine.getState().statusFormatted, "Needs attention");
        assert.equal(engine.getState().items[1].statusFormatted, "Blocked");
        assert.equal(engine.getState().statusSummaryFormatted, "1 failed · 1 blocked");
        assert.equal(engine.getState().progress.remainingFormatted, null);
        engine.addFiles(file("unrelated"));
        assert.equal(engine.getState().status, "processing");
        attempts[1].resolve("done");

        await attempts[1].promise;

        assert.equal(engine.getState().status, "needs-attention");
        engine.retry(root);
        assert.equal(engine.getState().status, "processing");
        assert.equal(engine.getState().statusSummaryFormatted, "1 uploading · 1 queued · 1 uploaded");
        engine.cancel(root);
        assert.equal(engine.getState().status, "completed");
        assert.equal(engine.getState().statusSummaryFormatted, "1 item uploaded · 2 cancelled");
        engine.destroy();
        assert.equal(engine.getState().status, "idle");
        assert.equal(engine.getState().statusSummaryFormatted, "No items added");
        assert.equal(engine.getState().progress.remainingFormatted, null);
    },
);

test(
    "finishing waits for all pending transfers and terminal failures do not prevent that phase",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 1,
            },
        });

        engine.addFiles([file("first"), file("bad"), file("last")]);
        attempts[0].context.reportProgress({
            loaded: 10,
            total: 10,
        });
        assert.equal(engine.getState().status, "processing");
        assert.equal(engine.getState().progress.remainingFormatted, null);
        attempts[0].resolve("done");

        await attempts[0].promise;

        attempts[1].reject(new Error("failed"));
        await assert.rejects(attempts[1].promise, /failed/u);
        attempts[2].context.reportProgress({
            loaded: 10,
            total: 10,
        });
        assert.equal(engine.getState().status, "finishing");
        assert.equal(engine.getState().statusFormatted, "Finishing…");
        assert.equal(engine.getState().progress.remainingFormatted, null);
        attempts[2].resolve("done");

        await attempts[2].promise;

        assert.equal(engine.getState().status, "completed");
        assert.equal(engine.getState().items[1].status, "failed");
    },
);
