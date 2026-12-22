import type { TestContext } from "node:test";
import { createUpload } from "workspace-packages/ui-engines/upload";
import type { UploadConfig, UploadContext, UploadEntry } from "workspace-packages/ui-engines/upload";

export interface ControlledAttempt {
    entry: UploadEntry
    context: UploadContext
    promise: Promise<unknown>
    resolve: (value: unknown) => void
    reject: (cause: unknown) => void
}

/** Cancellation is deliberately delayed until the test settles the request. */
export function createTransport() {
    const attempts: ControlledAttempt[] = [];

    function transport(entry: UploadEntry, context: UploadContext): Promise<unknown> {
        const completion = Promise.withResolvers<unknown>();

        attempts.push({
            entry: entry,
            context: context,
            promise: completion.promise,
            resolve: completion.resolve,
            reject: completion.reject,
        });

        return completion.promise;
    }

    async function release(): Promise<void> {
        for (const attempt of attempts) attempt.resolve(undefined);

        await Promise.allSettled(attempts.map(function (attempt) { return attempt.promise; }));
    }

    return {
        attempts: attempts,
        transport: transport,
        release: release,
    };
}

export function createFixture(t: TestContext, config: UploadConfig = {}) {
    const requests = createTransport();
    const engine = createUpload({
        transport: requests.transport,
        config: config,
    });

    t.after(async function () {
        engine.destroy();
        await requests.release();
    });

    return {
        engine: engine,
        attempts: requests.attempts,
    };
}

export function file(name = "document.txt"): File {
    return new File(["contents"], name, {
        type: "text/plain",
    });
}

export function createClock(t: TestContext) {
    let now = 0;

    t.mock.method(performance, "now", function () { return now; });
    t.mock.timers.enable({
        apis: ["setInterval"],
    });

    return {
        advance(milliseconds: number) {
            while (milliseconds > 0) {
                const step = Math.min(1000, milliseconds);

                now += step;
                milliseconds -= step;

                t.mock.timers.tick(step);
            }
        },
    };
}
