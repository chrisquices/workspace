import assert from "node:assert/strict";
import { test } from "node:test";
import { effectScope } from "vue";
import { useUpload } from "workspace-packages/ui-engines/upload/vue";
import { createProgress } from "#ui-engines/upload/progress";
import { createClock, createFixture, createTransport } from "#ui-engines/upload/tests/helpers";

function payload(name = "file.txt", size = 1000): File {
    return new File([new Uint8Array(size)], name);
}

test(
    "elapsed and remaining units share raw durations while labels adapt to duration and pluralization",
    function () {
        const examples = [
            [4802, "1 hour 20 minutes", "1 hour 20 minutes"],
            [7200, "2 hours", "2 hours"],
            [120, "2 minutes", "2 minutes"],
            [72, "1 minute 12 seconds", "1 minute 12 seconds"],
            [61, "1 minute 1 second", "1 minute 1 second"],
            [8, "8 seconds", "8 seconds"],
            [1, "1 second", "1 second"],
            [0, "0 seconds", "0 seconds"],
            [59.1, "59 seconds", "1 minute"],
            [3599.1, "59 minutes 59 seconds", "1 hour"],
        ] as const;

        for (const [seconds, elapsed, remaining] of examples) {
            const progress = createProgress({
                loaded: 0,
                total: 100,
                ratio: 0,
                elapsedSeconds: seconds,
                remainingSeconds: seconds,
                bytesPerSecond: 1_500_000,
                calculating: true,
            });

            assert.equal(progress.elapsedSeconds, seconds);
            assert.equal(progress.elapsedMinutes, seconds / 60);
            assert.equal(progress.elapsedHours, seconds / 3600);
            assert.equal(progress.remainingSeconds, seconds);
            assert.equal(progress.remainingMinutes, seconds / 60);
            assert.equal(progress.remainingHours, seconds / 3600);
            assert.equal(progress.elapsedFormatted, `${elapsed} elapsed`);
            assert.equal(progress.remainingFormatted, `${remaining} remaining`);
            assert.equal(progress.speedFormatted, "1.5 MB/s");
        }
    },
);

test(
    "file estimates use recent speed, refresh without reports, and become unknown during a stall",
    function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t);

        engine.addFiles(payload());

        const waiting = engine.getState().items[0].progress;

        assert.equal(waiting.elapsedSeconds, 0);
        assert.equal(waiting.elapsedFormatted, "0 seconds elapsed");
        assert.equal(waiting.remainingSeconds, null);
        assert.equal(waiting.speedFormatted, null);
        engine.start();
        clock.advance(1000);
        attempts[0].context.reportProgress({
            loaded: 100,
            total: 1000,
        });

        const first = engine.getState();

        assert.equal(first.items[0].progress.bytesPerSecond, 100);
        assert.equal(first.items[0].progress.speedFormatted, "100 B/s");
        assert.equal(first.items[0].progress.remainingSeconds, 9);
        assert.equal(first.items[0].progress.remainingFormatted, "9 seconds remaining");
        assert.equal(first.progress.elapsedSeconds, 1);
        clock.advance(1000);
        attempts[0].context.reportProgress({
            loaded: 200,
        });
        assert.equal(engine.getState().items[0].progress.remainingSeconds, 8);
        clock.advance(5000);

        const stalled = engine.getState();

        assert.equal(stalled.items[0].progress.elapsedSeconds, 7);
        assert.equal(stalled.items[0].progress.bytesPerSecond, 0);
        assert.equal(stalled.items[0].progress.speedFormatted, "0 B/s");
        assert.equal(stalled.items[0].progress.remainingSeconds, null);
        assert.equal(stalled.items[0].progress.remainingMinutes, null);
        assert.equal(stalled.items[0].progress.remainingHours, null);
        assert.equal(stalled.items[0].progress.remainingFormatted, "Calculating time remaining…");
        assert.equal(stalled.progress.remainingSeconds, null);
        assert.equal(first.items[0].progress.remainingSeconds, 9);
        attempts[0].context.reportProgress({
            loaded: 300,
        });
        assert.equal(engine.getState().items[0].progress.bytesPerSecond, 20);
        assert.equal(engine.getState().items[0].progress.remainingSeconds, 35);
    },
);

test(
    "unreported and unknown totals do not manufacture speed or remaining time",
    function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });

        engine.addFiles(payload());
        clock.advance(2000);
        assert.equal(engine.getState().items[0].progress.bytesPerSecond, null);
        assert.equal(engine.getState().items[0].progress.remainingSeconds, null);
        assert.equal(engine.getState().progress.remainingSeconds, null);
        attempts[0].context.reportProgress({
            loaded: 200,
        });
        assert.equal(engine.getState().items[0].progress.bytesPerSecond, 100);
        assert.equal(engine.getState().items[0].progress.remainingSeconds, null);
        assert.equal(engine.getState().progress.ratio, null);
        attempts[0].context.reportProgress({
            loaded: 200,
            total: 1000,
        });
        assert.equal(engine.getState().progress.loaded, 200);
        assert.equal(engine.getState().progress.remainingSeconds, 8);

        const before = engine.getState();

        attempts[0].context.reportProgress({
            loaded: 200,
            total: 1000,
        });
        attempts[0].context.reportProgress({
            loaded: 100,
            total: 1000,
        });
        assert.equal(engine.getState(), before);
    },
);

test(
    "a delayed first progress report measures from attempt start instead of inventing a burst",
    function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });

        engine.addFiles(payload());
        clock.advance(10000);
        attempts[0].context.reportProgress({
            loaded: 100,
            total: 1000,
        });
        assert.equal(engine.getState().items[0].progress.bytesPerSecond, 10);
        assert.equal(engine.getState().items[0].progress.remainingSeconds, 90);
        clock.advance(5000);
        assert.equal(engine.getState().items[0].progress.bytesPerSecond, 0);
    },
);

test(
    "instant progress is measurable after warmup and never produces infinite estimates",
    function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });

        engine.addFiles(payload());
        attempts[0].context.reportProgress({
            loaded: 100,
            total: 1000,
        });
        attempts[0].context.reportProgress({
            loaded: 200,
        });
        assert.equal(engine.getState().items[0].progress.bytesPerSecond, null);
        clock.advance(1000);
        assert.equal(engine.getState().items[0].progress.bytesPerSecond, 200);
        assert.equal(engine.getState().items[0].progress.remainingSeconds, 4);
    },
);

test(
    "finalization has a dynamic label without declaring success and terminal clocks stop",
    async function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });

        engine.addFiles(payload());
        clock.advance(1000);
        attempts[0].context.reportProgress({
            loaded: 1000,
            total: 1000,
        });
        assert.equal(engine.getState().items[0].status, "uploading");
        assert.equal(engine.getState().items[0].progress.remainingSeconds, null);
        assert.equal(engine.getState().items[0].progress.remainingFormatted, null);
        assert.equal(engine.getState().progress.remainingFormatted, null);
        assert.equal(engine.getState().status, "finishing");
        assert.equal(engine.getState().statusFormatted, "Finishing…");
        clock.advance(1500);
        attempts[0].resolve("accepted");

        await attempts[0].promise;
        const complete = engine.getState();

        assert.equal(complete.items[0].progress.elapsedSeconds, 2.5);
        assert.equal(complete.items[0].progress.remainingSeconds, 0);
        assert.equal(complete.items[0].progress.remainingFormatted, null);
        assert.equal(complete.progress.remainingSeconds, 0);
        assert.equal(complete.progress.loaded, 1000);
        assert.equal(complete.progress.ratio, 1);
        assert.equal(complete.progress.bytesPerSecond, null);
        clock.advance(10000);
        assert.equal(engine.getState(), complete);
    },
);

test(
    "cancellation freezes elapsed time and retry resets metrics while waiting for an aborted attempt",
    async function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 1,
            },
        });
        const [id] = engine.addFiles(payload()).accepted;

        clock.advance(1000);
        attempts[0].context.reportProgress({
            loaded: 100,
            total: 1000,
        });
        clock.advance(1000);
        engine.cancel(id);

        const cancelled = engine.getState();

        assert.equal(cancelled.items[0].progress.elapsedSeconds, 2);
        assert.equal(cancelled.items[0].progress.bytesPerSecond, null);
        assert.equal(cancelled.items[0].progress.remainingSeconds, null);
        assert.equal(cancelled.activeCount, 1);
        clock.advance(5000);
        assert.equal(engine.getState(), cancelled);
        engine.retry(id);
        assert.equal(engine.getState().items[0].progress.elapsedSeconds, 0);
        attempts[0].resolve("obsolete");

        await attempts[0].promise;

        attempts[0].context.reportProgress({
            loaded: 1000,
            total: 1000,
        });
        clock.advance(1000);
        attempts[1].context.reportProgress({
            loaded: 200,
            total: 1000,
        });
        assert.equal(engine.getState().items[0].progress.elapsedSeconds, 1);
        assert.equal(engine.getState().items[0].progress.bytesPerSecond, 200);
        assert.equal(engine.getState().items[0].progress.remainingSeconds, 4);
        assert.equal(engine.getState().progress.elapsedSeconds, 3);
    },
);

test(
    "queue metrics normalize request overhead and include queued files without double-counting parallel time",
    function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 2,
            },
        });

        engine.addFiles([payload("one"), payload("two"), payload("three")]);
        clock.advance(1000);
        attempts[0].context.reportProgress({
            loaded: 200,
            total: 2000,
        });
        attempts[1].context.reportProgress({
            loaded: 200,
            total: 2000,
        });

        const progress = engine.getState().progress;

        assert.equal(progress.loaded, 200);
        assert.equal(progress.total, 3000);
        assert.equal(progress.ratio, 200 / 3000);
        assert.equal(progress.bytesPerSecond, 200);
        assert.equal(progress.remainingSeconds, 14);
        assert.equal(progress.remainingFormatted, "14 seconds remaining");
        assert.equal(progress.elapsedSeconds, 1);

        engine.config.queue.enabled = false;

        assert.equal(engine.getState().progress.remainingSeconds, null);
        assert.equal(engine.getState().progress.bytesPerSecond, 200);

        engine.config.queue.enabled = true;

        assert.equal(engine.getState().progress.remainingSeconds, 14);
    },
);

test(
    "directory operations have elapsed time and keep queue ETA indeterminate until their work succeeds",
    async function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 2,
            },
        });

        engine.addEntries([
            {
                kind: "directory",
                path: "empty",
            },
            payload(),
        ]);
        clock.advance(1000);
        attempts[1].context.reportProgress({
            loaded: 100,
            total: 1000,
        });
        assert.equal(engine.getState().items[0].progress.elapsedSeconds, 1);
        assert.equal(engine.getState().items[0].progress.remainingFormatted, null);
        assert.equal(engine.getState().progress.remainingSeconds, null);
        attempts[0].resolve("created");

        await attempts[0].promise;

        assert.equal(engine.getState().progress.remainingSeconds, 9);
    },
);

test(
    "failed files freeze their clocks and suppress an estimate for the whole unfinished queue",
    async function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });

        engine.addFiles([payload("bad"), payload("good")]);
        clock.advance(1000);
        attempts[0].context.reportProgress({
            loaded: 100,
            total: 1000,
        });
        attempts[1].context.reportProgress({
            loaded: 100,
            total: 1000,
        });
        attempts[0].reject(new Error("failed"));
        await assert.rejects(attempts[0].promise, /failed/u);

        const failed = engine.getState().items[0];

        assert.equal(engine.getState().progress.remainingSeconds, null);
        clock.advance(1000);
        assert.equal(engine.getState().items[0], failed);
        assert.equal(failed.progress.elapsedSeconds, 1);
        assert.equal(engine.getState().items[1].progress.elapsedSeconds, 2);
    },
);

test(
    "zero-byte files finalize without bytes while reported request overhead still takes precedence",
    async function (t) {
        const clock = createClock(t);
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });

        engine.addFiles(payload("empty", 0));
        assert.equal(engine.getState().progress.remainingFormatted, null);
        assert.equal(engine.getState().statusFormatted, "Finishing…");
        attempts[0].context.reportProgress({
            loaded: 1,
            total: 10,
        });
        assert.equal(engine.getState().items[0].progress.remainingFormatted, "Calculating time remaining…");
        clock.advance(1000);
        assert.equal(engine.getState().items[0].progress.remainingSeconds, 9);
        attempts[0].resolve("done");

        await attempts[0].promise;

        assert.equal(engine.getState().progress.remainingSeconds, 0);
        assert.equal(engine.getState().progress.ratio, 1);
    },
);

for (const action of ["clear", "destroy"] as const) {
    test(
        `${action} stops the shared timer, releases metrics, and ignores late progress`,
        function (t) {
            const clock = createClock(t);
            const intervals = t.mock.method(globalThis, "setInterval");
            const { engine, attempts } = createFixture(t, {
                queue: {
                    enabled: true,
                },
            });

            engine.addFiles([payload("one"), payload("two"), payload("three")]);
            assert.equal(intervals.mock.callCount(), 1);
            clock.advance(1000);
            engine[action]();

            const empty = engine.getState();

            assert.equal(empty.progress.elapsedSeconds, 0);
            assert.equal(empty.progress.loaded, 0);
            assert.equal(empty.progress.remainingSeconds, null);
            clock.advance(10000);
            attempts[0].context.reportProgress({
                loaded: 100,
                total: 1000,
            });
            assert.equal(engine.getState(), empty);
        },
    );
}

test(
    "removing the last visible item resets timing even while its old request remains unsettled",
    function (t) {
        const clock = createClock(t);
        const { engine } = createFixture(t, {
            queue: {
                enabled: true,
            },
        });
        const [id] = engine.addFiles(payload()).accepted;

        clock.advance(1000);
        engine.remove(id);

        const removed = engine.getState();

        assert.equal(removed.activeCount, 1);
        assert.equal(removed.progress.elapsedSeconds, 0);
        clock.advance(5000);
        assert.equal(engine.getState(), removed);
    },
);

for (const action of ["scope", "manual"] as const) {
    test(
        `Vue bindings receive timing ticks and ${action} disposal stops delivery`,
        async function (t) {
            const clock = createClock(t);
            const requests = createTransport();
            const scope = effectScope();
            const binding = scope.run(function () {
                return useUpload({
                    transport: requests.transport,
                    config: {
                        queue: {
                            enabled: true,
                        },
                    },
                });
            })!;
            const engine = binding.engine.value!;

            t.after(async function () {
                scope.stop();
                await requests.release();
            });
            engine.addFiles(payload());
            clock.advance(1000);
            requests.attempts[0].context.reportProgress({
                loaded: 100,
                total: 1000,
            });
            assert.equal(binding.state.value?.items[0].progress.remainingFormatted, "9 seconds remaining");
            assert.equal(binding.state.value?.status, "processing");
            assert.equal(binding.state.value?.statusFormatted, "Processing…");
            assert.equal(binding.state.value?.statusSummaryFormatted, "1 item uploading");
            assert.equal(binding.state.value?.items[0].statusFormatted, "Uploading…");
            assert.equal(binding.state.value?.progress.elapsedFormatted, "1 second elapsed");

            if (action === "scope") {
                scope.stop();
            } else {
                engine.destroy();
            }

            clock.advance(10000);
            assert.equal(binding.engine.value, null);
            assert.equal(binding.state.value, null);
            assert.equal(engine.getState().progress.elapsedSeconds, 0);
        },
    );
}
