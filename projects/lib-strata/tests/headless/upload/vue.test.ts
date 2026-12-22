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

        const ids = engine.addFiles([file("a"), file("b")]).accepted;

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

            const [id] = engine.addFiles(file()).accepted;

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

test(
    "manual Vue engine destruction also clears bindings and stops configuration tracking",
    async function (t) {
        const requests = createTransport();
        const scope = effectScope();
        const config = ref<UploadConfig>({
            queue: {
                enabled: true,
            },
        });
        let reads = 0;
        const binding = scope.run(function () {
            return useUpload({
                transport: requests.transport,

                config: function () {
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
        engine.addFiles(file());
        requests.attempts[0].context.signal.addEventListener("abort", function () { engine.destroy(); });
        engine.destroy();
        engine.destroy();

        const before = reads;

        assert.equal(scope.active, true);
        assert.equal(binding.engine.value, null);
        assert.equal(binding.state.value, null);
        assert.equal(engine.getState().destroyed, true);
        assert.equal(requests.attempts[0].context.signal.aborted, true);

        config.value = {
            queue: {
                concurrency: 0,
            },
        };

        assert.equal(reads, before);
        requests.attempts[0].resolve("late");

        await requests.attempts[0].promise;

        assert.equal(binding.state.value, null);
    },
);

test(
    "Vue applies only changed source fields and preserves direct engine settings",
    async function (t) {
        const requests = createTransport();
        const scope = effectScope();
        const config = reactive<UploadConfig>({
            queue: {
                enabled: false,
                concurrency: 1,
            },

            events: {},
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
        engine.addFiles([file("a"), file("b")]);
        engine.start();

        config.queue!.concurrency = 2;

        assert.equal(engine.config.queue.enabled, true);
        assert.equal(requests.attempts.length, 2);

        engine.config.queue.concurrency = 1;
        config.events!.onError = function () {};

        assert.equal(engine.config.queue.concurrency, 1);
        assert.equal(engine.config.queue.enabled, true);

        config.queue!.enabled = true;
        config.queue!.enabled = false;

        assert.equal(engine.config.queue.enabled, false);
    },
);

test(
    "Vue installs replacement callbacks before applying queue changes",
    async function (t) {
        const requests = createTransport();
        const scope = effectScope();
        const calls: string[] = [];
        const config = ref<UploadConfig>({
            queue: {
                enabled: false,
            },
            events: {
                onChange: function () { calls.push("old"); },
            },
        });
        const binding = scope.run(function () {
            return useUpload({
                transport: requests.transport,
                config: config,
            });
        })!;

        t.after(async function () {
            scope.stop();
            await requests.release();
        });
        binding.engine.value!.addFiles(file());

        calls.length = 0;
        config.value = {
            queue: {
                enabled: true,
            },
            events: {
                onChange: function (state) { calls.push(state.items[0].status); },
            },
        };

        assert.equal(calls.includes("old"), false);
        assert.equal(calls.includes("uploading"), true);
        assert.equal(requests.attempts.length, 1);
    },
);

test(
    "Vue validates a source replacement before applying either configuration group",
    async function (t) {
        t.mock.method(console, "warn", function () {});

        const requests = createTransport();
        const scope = effectScope();

        const original = function () {};

        const config = ref<UploadConfig>({
            events: {
                onChange: original,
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
        assert.throws(
            function () {
                config.value = {
                    events: {
                        onChange: function () {},
                    },
                    queue: {
                        concurrency: 0,
                    },
                };
            },
            TypeError,
        );
        assert.equal(engine.config.events.onChange, original);
        assert.deepEqual(engine.getState().config.queue, {
            enabled: false,
            concurrency: 3,
        });
    },
);

test(
    "Vue callback replacement cannot start queued work before a simultaneous disable",
    async function (t) {
        const requests = createTransport();
        const scope = effectScope();
        let changed = false;
        const config = ref<UploadConfig>({
            queue: {
                enabled: true,
            },
            events: {
                onChange: function (state) {
                    if (!changed && state.items.some(function (item) { return item.status === "queued"; })) {
                        changed = true;
                        config.value = {
                            queue: {
                                enabled: false,
                            },
                            events: {
                                onChange: function () {},
                            },
                        };
                    }
                },
            },
        });
        const binding = scope.run(function () {
            return useUpload({
                transport: requests.transport,
                config: config,
            });
        })!;

        t.after(async function () {
            scope.stop();
            await requests.release();
        });
        binding.engine.value!.addFiles(file());
        assert.equal(requests.attempts.length, 0);
        assert.equal(binding.state.value?.items[0].status, "queued");
        assert.equal(binding.engine.value!.config.queue.enabled, false);
    },
);

test(
    "Vue compares filter arrays by contents and preserves independent engine changes",
    async function (t) {
        const requests = createTransport();
        const scope = effectScope();
        const config = ref<UploadConfig>({
            files: {
                accept: [".txt"],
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

        engine.config.files.accept = [".png"];
        config.value = {
            files: {
                accept: [".txt"],
            },
            queue: {
                concurrency: 2,
            },
        };

        assert.deepEqual(engine.getState().config.files.accept, [".png"]);
        assert.equal(engine.config.queue.concurrency, 2);
        assert.equal(engine.addFiles(file("allowed.png")).accepted.length, 1);
        assert.equal(engine.addFiles(file("rejected.txt")).rejected.length, 1);

        config.value.files!.accept = [".txt", ".md"];

        assert.deepEqual(engine.getState().config.files.accept, [".txt", ".md"]);

        config.value.files!.accept = undefined;

        assert.equal(engine.addFiles(file("unrestricted.bin")).accepted.length, 1);
    },
);

test(
    "Vue validates changed file bounds against live values before applying any group",
    async function (t) {
        t.mock.method(console, "warn", function () {});

        const requests = createTransport();
        const scope = effectScope();

        const original = function () {};

        const config = ref<UploadConfig>({
            files: {
                minSize: 5,
                maxSize: 20,
            },
            events: {
                onChange: original,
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

        engine.config.files.minSize = 15;

        assert.throws(
            function () {
                config.value = {
                    files: {
                        minSize: 5,
                        maxSize: 10,
                    },
                    queue: {
                        enabled: true,
                    },
                    events: {
                        onChange: function () {},
                    },
                };
            },
            TypeError,
        );
        assert.equal(engine.config.events.onChange, original);
        assert.equal(engine.config.files.minSize, 15);
        assert.equal(engine.config.files.maxSize, 20);
        assert.equal(engine.config.queue.enabled, false);
    },
);

test(
    "Vue applies a simultaneous disable before filter callbacks can add new work",
    async function (t) {
        const requests = createTransport();
        const scope = effectScope();
        const config = ref<UploadConfig>({
            queue: {
                enabled: true,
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

        let added = false;

        config.value = {
            queue: {
                enabled: false,
            },
            files: {
                accept: [".txt"],
            },
            events: {
                onChange: function () {
                    if (!added) {
                        added = true;

                        engine.addFiles(file("queued.txt"));
                    }
                },
            },
        };

        assert.equal(added, true);
        assert.equal(requests.attempts.length, 0);
        assert.equal(binding.state.value?.items[0].status, "queued");
        assert.deepEqual(engine.getState().config.files.accept, [".txt"]);
    },
);
