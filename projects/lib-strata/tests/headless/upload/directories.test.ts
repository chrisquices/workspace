import assert from "node:assert/strict";
import { test } from "node:test";
import type { UploadError, UploadHandle } from "workspace-packages/ui-engines/upload";
import { createFixture, file } from "#ui-engines/upload/tests/helpers";

function directory(name: string, children: UploadHandle[] = []): FileSystemDirectoryHandle {
    return {
        kind: "directory",
        name: name,

        async* values() { yield* children; },
    } as unknown as FileSystemDirectoryHandle;
}

function fileHandle(name: string, read: () => Promise<File> = function () { return Promise.resolve(file(name)); }): FileSystemFileHandle {
    return {
        kind: "file",
        name: name,
        getFile: read,
    } as FileSystemFileHandle;
}

test(
    "a five-level entirely empty tree executes five parent-ordered directory operations",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                concurrency: 5,
            },
        });
        const result = engine.addEntries({
            kind: "directory",
            path: "one/two/three/four/five",
        });
        const paths = ["one", "one/two", "one/two/three", "one/two/three/four", "one/two/three/four/five"];
        const initial = engine.getState();

        assert.equal(result.accepted.length, 1);
        assert.deepEqual(result.rejected, []);
        assert.deepEqual(initial.items.map(function (item) { return item.entry.path; }), paths);
        assert.equal(initial.items.every(function (item) { return item.entry.kind === "directory"; }), true);
        assert.equal(result.accepted[0], initial.items[4].id);
        engine.start();

        const serverResults = paths.map(function (path) {
            return {
                serverPath: path,
            };
        });

        for (let index = 0; index < paths.length; index++) {
            assert.equal(attempts.length, index + 1);
            assert.equal(engine.getState().activeCount, 1);

            const attempt = attempts[index];

            assert.equal(attempt.entry.path, paths[index]);
            assert.equal(attempt.context.parent?.id ?? null, index ? initial.items[index - 1].id : null);
            assert.equal(attempt.context.parent?.path ?? null, index ? paths[index - 1] : null);
            assert.equal(attempt.context.parent?.result ?? null, index ? serverResults[index - 1] : null);

            if (attempt.context.parent) {
                assert.equal(Object.isFrozen(attempt.context.parent), true);
            }

            attempt.resolve(serverResults[index]);

            await attempt.promise;
        }

        assert.equal(engine
            .getState().items
            .every(function (item) { return item.status === "succeeded"; }), true);
        assert.equal(engine.getState().activeCount, 0);
        assert.equal(initial.items.every(function (item) { return item.status === "queued"; }), true);
    },
);

test(
    "mixed files, explicit folders, and native relative paths share parents and run siblings concurrently",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 3,
            },
        });
        const nested = file("native.txt");

        Object.defineProperty(nested, "webkitRelativePath", {
            value: "folder/native.txt",
        });

        const result = engine.addEntries([
            nested,
            {
                kind: "directory",
                path: "folder/empty",
            },
            {
                kind: "file",
                path: "folder/renamed.txt",
                file: file("original.txt"),
            },
            file("loose.txt"),
            {
                kind: "directory",
                path: "folder",
            },
        ]);

        assert.equal(result.accepted.length, 5);
        assert.deepEqual(result.rejected, []);
        assert.equal(engine.getState().items.length, 5);
        assert.deepEqual(attempts.map(function (attempt) { return attempt.entry.path; }), ["folder", "loose.txt"]);

        const parentResult = {
            directoryId: "server-folder",
        };

        attempts[0].resolve(parentResult);

        await attempts[0].promise;

        assert.equal(attempts.length, 4);
        assert.equal(attempts[2].context.parent?.result, parentResult);
        assert.equal(attempts[3].context.parent?.result, parentResult);
        assert.equal(engine.getState().activeCount, 3);
        attempts[1].resolve("loose");

        await attempts[1].promise;

        assert.equal(attempts[4].entry.path, "folder/renamed.txt");
        assert.equal(attempts[4].context.parent?.result, parentResult);
        assert.equal(engine.addEntries({
            kind: "directory",
            path: "folder",
        }).accepted[0], result.accepted[4]);
        assert.equal(engine.getState().items.length, 5);
    },
);

test(
    "native handle intake preserves every empty directory and mixes file and directory roots",
    async function (t) {
        const { engine } = createFixture(t);
        const root = directory("one", [directory("two", [directory("three", [directory("four", [directory("five")])])]), fileHandle("inside.txt")]);
        const result = await engine.addHandles([root, fileHandle("outside.txt"), directory("empty")]);

        assert.deepEqual(result.rejected, []);
        assert.equal(result.accepted.length, 8);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.entry.path; }), [
            "one",
            "one/two",
            "one/two/three",
            "one/two/three/four",
            "one/two/three/four/five",
            "one/inside.txt",
            "outside.txt",
            "empty",
        ]);
    },
);

test(
    "handle read failures are reported while readable siblings and known directories are retained",
    async function (t) {
        const errors: UploadError[] = [];
        const { engine } = createFixture(t, {
            events: {
                onError: function (error) { errors.push(error); },
            },
        });
        const cause = new Error("permission denied");
        const unreadable = {
            kind: "directory",
            name: "closed",

            async* values() { throw cause; },
        } as unknown as FileSystemDirectoryHandle;
        const result = await engine.addHandles(directory("root", [
            fileHandle("bad.txt", function () { return Promise.reject(cause); }),
            fileHandle("good.txt"),
            unreadable,
            directory("empty"),
        ]));

        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.entry.path; }), ["root", "root/good.txt", "root/closed", "root/empty"]);
        assert.deepEqual(result.rejected.map(function (rejection) { return [rejection.path, rejection.error.id]; }), [
            ["root/bad.txt", "read-failed"],
            ["root/closed", "read-failed"],
        ]);
        assert.equal(errors.length, 2);
        assert.equal(errors[0].metadata?.cause, cause);
    },
);

for (const action of ["clear", "destroy"] as const) {
    test(
        `a late directory read cannot enqueue after ${action}, even when the queue was empty`,
        async function (t) {
            const { engine, attempts } = createFixture(t, {
                queue: {
                    enabled: true,
                },
            });
            const completion = Promise.withResolvers<File>();
            const started = Promise.withResolvers<void>();
            const collection = engine.addHandles(directory("root", [
                fileHandle(
                    "late.txt",
                    function () {
                        started.resolve();

                        return completion.promise;
                    },
                ),
                directory("empty"),
            ]));

            await started.promise;

            assert.equal(engine.getState().items.length, 0);
            engine[action]();
            completion.resolve(file("late.txt"));
            assert.deepEqual(await collection, {
                accepted: [],
                rejected: [],
            });
            assert.equal(engine.getState().items.length, 0);
            assert.equal(attempts.length, 0);

            if (action === "clear") {
                assert.equal((await engine.addHandles(directory("new"))).accepted.length, 1);
                assert.equal(attempts[0].entry.path, "new");
            }
        },
    );
}

test(
    "directory failure blocks descendants before notifying and retry releases the whole subtree",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 2,
            },
        });
        const result = engine.addEntries([
            {
                kind: "directory",
                path: "root/empty/deep",
            },
            {
                kind: "file",
                path: "root/readme.txt",
                file: file(),
            },
            file("outside"),
        ]);
        const root = engine.getState().items[0];
        let errors = 0;

        engine.config.events.onError = function () {
            errors++;

            assert.equal(engine.getState().items[1].status, "blocked");
        };

        attempts[0].reject(new Error("folder failed"));
        await assert.rejects(attempts[0].promise, /folder failed/u);

        assert.equal(errors, 1);
        assert.equal(attempts.length, 2);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.status; }), ["failed", "blocked", "blocked", "blocked", "uploading"]);

        const child = engine.getState().items[1];

        if (child.status === "blocked") {
            assert.equal(child.blockedBy, root.id);
        }

        assert.equal(engine.retry(result.accepted[0]), false);

        const added = engine.addEntries({
            kind: "directory",
            path: "root/later",
        });

        assert.equal(engine
            .getState().items
            .at(-1)?.status, "blocked");
        assert.equal(engine.retry(root.id), true);
        assert.equal(attempts[2].entry.path, "root");
        attempts[2].resolve("directory-result");

        await attempts[2].promise;

        assert.equal(attempts[3].entry.path, "root/empty");
        assert.equal(attempts[3].context.parent?.result, "directory-result");
        assert.equal(engine
            .getState().items
            .find(function (item) { return item.id === added.accepted[0]; })?.status, "queued");
    },
);

test(
    "cancelling a succeeded directory cancels unfinished descendants before abort callbacks and can retry them",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 2,
            },
        });
        const result = engine.addEntries([
            {
                kind: "directory",
                path: "root",
            },
            {
                kind: "file",
                path: "root/a",
                file: file("a"),
            },
            {
                kind: "directory",
                path: "root/child/deep",
            },
        ]);

        attempts[0].resolve("root-result");

        await attempts[0].promise;

        assert.equal(attempts.length, 3);
        attempts[1].context.signal.addEventListener(
            "abort",
            function () {
                assert.deepEqual(engine
                    .getState().items
                    .map(function (item) { return item.status; }), ["succeeded", "cancelled", "cancelled", "cancelled"]);
            },
        );
        assert.equal(engine.cancel(result.accepted[0]), true);
        assert.equal(attempts[1].context.signal.aborted, true);
        assert.equal(attempts[2].context.signal.aborted, true);
        assert.equal(engine.getState().activeCount, 2);
        assert.equal(engine.retry(result.accepted[0]), true);
        assert.equal(attempts.length, 3);
        attempts[1].resolve("obsolete");

        await attempts[1].promise;

        assert.equal(attempts[3].entry.path, "root/a");
        assert.equal(attempts[3].context.parent?.result, "root-result");
        assert.equal(attempts[3].context.attempt, 2);
        attempts[2].resolve("obsolete child");

        await attempts[2].promise;

        assert.equal(attempts[4].entry.path, "root/child");
        assert.equal(engine.getState().items[0].attempt, 1);
        assert.equal(engine.getState().items[3].status, "queued");
    },
);

test(
    "new children under a cancelled parent block until the parent is retried",
    function (t) {
        const { engine } = createFixture(t);
        const [root] = engine.addEntries({
            kind: "directory",
            path: "root",
        }).accepted;

        engine.cancel(root);

        const [child] = engine.addEntries({
            kind: "directory",
            path: "root/child",
        }).accepted;

        assert.equal(engine.getState().items[1].status, "blocked");
        assert.equal(engine.retry(child), false);
        engine.retry(root);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.status; }), ["queued", "queued"]);
    },
);

test(
    "removing a directory removes its subtree and holds overlapping paths until old requests settle",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 3,
            },
        });
        const result = engine.addEntries([
            {
                kind: "directory",
                path: "root",
            },
            {
                kind: "file",
                path: "root/file.txt",
                file: file(),
            },
        ]);

        attempts[0].resolve("old directory");

        await attempts[0].promise;

        assert.equal(attempts[1].entry.path, "root/file.txt");
        engine.remove(result.accepted[0]);
        assert.equal(engine.getState().items.length, 0);
        engine.addEntries([
            {
                kind: "directory",
                path: "root/empty",
            },
            file("unrelated"),
        ]);
        assert.deepEqual(attempts.map(function (attempt) { return attempt.entry.path; }), ["root", "root/file.txt", "unrelated"]);
        assert.equal(attempts[1].context.signal.aborted, true);
        attempts[1].resolve("late old file");

        await attempts[1].promise;

        assert.equal(attempts[3].entry.path, "root");
        assert.equal(attempts[3].context.parent, null);
        assert.equal(engine
            .getState().items
            .some(function (item) { return item.id === result.accepted[1]; }), false);
    },
);

test(
    "a replacement file cannot overlap an unsettled removed upload to the same path",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 3,
            },
        });
        const [old] = engine.addFiles(file("same.txt")).accepted;

        engine.remove(old);

        const [replacement] = engine.addFiles(file("same.txt")).accepted;

        engine.addFiles(file("other.txt"));
        assert.equal(attempts.length, 2);
        assert.equal(attempts[1].entry.path, "other.txt");
        attempts[0].reject(new Error("old cancelled"));
        await assert.rejects(attempts[0].promise, /old cancelled/u);
        assert.equal(attempts[2].context.id, replacement);
        assert.equal(attempts[2].context.attempt, 1);
    },
);

test(
    "replacing a removed directory with a file waits for its unsettled descendants",
    async function (t) {
        const { engine, attempts } = createFixture(t, {
            queue: {
                enabled: true,
                concurrency: 3,
            },
        });

        engine.addEntries({
            kind: "file",
            path: "root/child",
            file: file(),
        });

        const rootId = engine.getState().items[0].id;

        attempts[0].resolve("directory");

        await attempts[0].promise;

        engine.remove(rootId);
        engine.addFiles(file("root"));
        assert.equal(attempts.length, 2);
        attempts[1].resolve("late child");

        await attempts[1].promise;

        assert.equal(attempts[2].entry.kind, "file");
        assert.equal(attempts[2].entry.path, "root");
    },
);
