import assert from "node:assert/strict";
import { test } from "node:test";
import { effectScope, isReadonly, reactive, ref } from "vue";
import { useUpload } from "workspace-packages/ui-engines/upload/vue";
import type { UploadConfig } from "workspace-packages/ui-engines/upload";
import { createTransport, file } from "#ui-engines/upload/tests/helpers";

test(
    "Vue preserves one engine while reactive configuration and progress update",
    async function (t) {
        const requests = createTransport();
        const scope = effectScope();
        const config = reactive<UploadConfig>({
            queue: {
                enabled: false,
                concurrency: 1,
            },
        });

        const binding = scope.run(function () {
            return useUpload({
                transport: requests.transport,
                config: config,
            });
        })!;
        const engine = binding.engine.value!;

        t.after(async function () {
            scope.stop();
            await requests.release();
        });

        const ids = engine.addFiles([file("a"), file("b")]);

        assert.equal(binding.state.value?.items.length, 2);
        assert.equal(isReadonly(binding.engine), true);
        assert.equal(isReadonly(binding.state), true);

        config.queue!.enabled = true;

        assert.equal(requests.attempts.length, 1);

        config.queue!.concurrency = 2;

        assert.equal(requests.attempts.length, 2);
        assert.equal(binding.engine.value, engine);
        assert.deepEqual(binding.state.value?.items.map(function (item) { return item.id; }), ids);
        requests.attempts[0].context.reportProgress({
            loaded: 4,
            total: 8,
        });
        assert.equal(binding.state.value?.items[0].progress.ratio, 0.5);
        requests.attempts[0].resolve("result");

        await requests.attempts[0].promise;

        assert.equal(binding.state.value?.items[0].status, "succeeded");

        scope.stop();
        assert.equal(binding.engine.value, null);
        assert.equal(binding.state.value, null);
        assert.equal(requests.attempts[1].context.signal.aborted, true);
        requests.attempts[1].context.reportProgress({
            loaded: 8,
            total: 8,
        });
        requests.attempts[1].resolve("late");

        await requests.attempts[1].promise;

        assert.equal(binding.state.value, null);
        assert.equal(engine.getState().destroyed, true);
    },
);

for (const source of ["ref", "getter"] as const) {
    test(
        `Vue accepts a ${source} config and stops tracking it on disposal`,
        async function (t) {
            const requests = createTransport();
            const scope = effectScope();
            const config = ref<UploadConfig>({
                queue: {
                    enabled: false,
                },
            });
            let reads = 0;
            const binding = scope.run(function () {
                return useUpload({
                    transport: requests.transport,
                    config: source === "ref"
                        ? config
                        : function () {
                            reads++;
                            return config.value;
                        },
                });
            })!;
            const engine = binding.engine.value!;

            t.after(async function () {
                scope.stop();
                await requests.release();
            });

            const [id] = engine.addFiles(file());

            config.value = {
                queue: {
                    enabled: true,
                    concurrency: 1,
                },
            };

            assert.equal(binding.engine.value, engine);
            assert.equal(requests.attempts[0].context.id, id);
            scope.stop();

            const before = reads;

            config.value = {
                queue: {
                    concurrency: 0,
                },
            };

            assert.equal(reads, before);
            assert.equal(binding.state.value, null);
            assert.equal(engine.getState().config.queue.concurrency, 1);
        },
    );
}

test(
    "Vue requires a scope so automatic cleanup cannot silently be skipped",
    function () {
        const requests = createTransport();

        assert.throws(
            function () {
                useUpload({
                    transport: requests.transport,
                    config: {},
                });
            },
            /active Vue scope/u,
        );
        assert.deepEqual(requests.attempts, []);
    },
);
