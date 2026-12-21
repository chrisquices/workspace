import assert from "node:assert/strict";
import { test } from "node:test";
import type { UploadError, UploadInput } from "workspace-packages/ui-engines/upload";
import { createFixture, file } from "#ui-engines/upload/tests/helpers";

test(
    "file rules support case-insensitive extensions, compound suffixes, MIME types, and overriding exclusions",
    function (t) {
        const errors: UploadError[] = [];
        const { engine } = createFixture(t, {
            files: {
                accept: [".png", ".tar.gz", "text/plain", "image/*"],
                exclude: [".exe", "image/gif"],
            },
            events: {
                onError: function (error) { errors.push(error); },
            },
        });
        const result = engine.addFiles([
            new File([], "photo.PNG"),
            new File([], "backup.TAR.GZ"),
            new File([], "notes", {
                type: "text/plain",
            }),
            new File([], "photo.jpeg", {
                type: "image/jpeg",
            }),
            new File([], "animated.gif", {
                type: "image/gif",
            }),
            new File([], "hidden.EXE", {
                type: "text/plain",
            }),
            new File([], "video.mp4", {
                type: "video/mp4",
            }),
            new File([], "unknown"),
        ]);

        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.entry.path; }), ["photo.PNG", "backup.TAR.GZ", "notes", "photo.jpeg"]);
        assert.equal(result.accepted.length, 4);
        assert.deepEqual(result.rejected.map(function (rejection) { return rejection.error.id; }), ["excluded-type", "excluded-type", "unsupported-type", "unsupported-type"]);
        assert.deepEqual(errors.map(function (error) { return error.metadata?.path; }), ["animated.gif", "hidden.EXE", "video.mp4", "unknown"]);

        for (const owned of [result, result.accepted, result.rejected, result.rejected[0], result.rejected[0].entry, result.rejected[0].error, result.rejected[0].error.metadata]) {
            assert.equal(Object.isFrozen(owned), true);
        }
    },
);

test(
    "extension rules use the destination filename and rejected files do not synthesize directories",
    function (t) {
        const { engine } = createFixture(t, {
            files: {
                accept: [".txt"],
            },
        });
        const result = engine.addEntries([
            {
                kind: "file",
                path: "reject-only/payload.exe",
                file: file("safe.txt"),
            },
            {
                kind: "file",
                path: "accepted/report.TXT",
                file: file("other.bin"),
            },
            {
                kind: "directory",
                path: "explicit/empty.exe",
            },
            {
                kind: "file",
                path: "explicit/empty.exe/reject.bin",
                file: file("bad.bin"),
            },
        ]);

        assert.equal(result.accepted.length, 2);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.entry.path; }), ["accepted", "accepted/report.TXT", "explicit", "explicit/empty.exe"]);
        assert.deepEqual(result.rejected.map(function (rejection) { return rejection.path; }), ["reject-only/payload.exe", "explicit/empty.exe/reject.bin"]);
    },
);

test(
    "size bounds are inclusive and zero-byte files are accepted unless a minimum excludes them",
    function (t) {
        const { engine } = createFixture(t, {
            files: {
                minSize: 2,
                maxSize: 4,
            },
        });
        const result = engine.addFiles([0, 1, 2, 3, 4, 5].map(function (size) { return new File([new Uint8Array(size)], `${size}.txt`); }));

        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.entry.path; }), ["2.txt", "3.txt", "4.txt"]);
        assert.deepEqual(result.rejected.map(function (rejection) { return rejection.error.id; }), ["file-too-small", "file-too-small", "file-too-large"]);

        engine.config.files = {
            minSize: undefined,
            maxSize: 0,
        };

        assert.equal(engine.addFiles(new File([], "empty")).accepted.length, 1);
        assert.equal(engine.addFiles(file("nonempty")).rejected[0].error.id, "file-too-large");
    },
);

test(
    "empty filters and the all-types wildcard accept files with no MIME type",
    function (t) {
        const { engine } = createFixture(t, {
            files: {
                accept: [],
                exclude: [],
            },
        });

        assert.equal(engine.addFiles(new File([], "unknown-one")).accepted.length, 1);

        engine.config.files.accept = ["*/*"];

        assert.equal(engine.addFiles(new File([], "unknown-two")).accepted.length, 1);

        engine.config.files.exclude = ["*/*"];

        assert.equal(engine.addFiles(new File([], "unknown-three")).rejected[0].error.id, "excluded-type");
        assert.equal(engine.addEntries({
            kind: "directory",
            path: "empty",
        }).accepted.length, 1);
    },
);

test(
    "filter settings are captured, frozen in snapshots, and only affect later admission",
    function (t) {
        const accept = [".txt"];
        const { engine } = createFixture(t, {
            files: {
                accept: accept,
            },
        });

        accept.push(".exe");

        const [id] = engine.addFiles(file("accepted.txt")).accepted;
        const before = engine.getState();

        assert.equal(engine.addFiles(file("rejected.exe")).accepted.length, 0);
        assert.equal(Object.isFrozen(before.config.files.accept), true);

        const replacement = [".png"];

        engine.config.files.accept = replacement;

        replacement.push(".exe");
        assert.equal(engine.getState().items[0].id, id);
        assert.deepEqual(before.config.files.accept, [".txt"]);
        assert.deepEqual(engine.getState().config.files.accept, [".png"]);
        assert.equal(engine.addFiles(file("rejected-again.txt")).accepted.length, 0);

        engine.config.files.accept = undefined;

        assert.equal(engine.addFiles(file("now-allowed.bin")).accepted.length, 1);
    },
);

test(
    "invalid filter updates reject the entire group without changing state",
    function (t) {
        const { engine } = createFixture(t, {
            files: {
                minSize: 5,
                maxSize: 10,
                accept: [".txt"],
            },
        });
        const before = engine.getState();
        const invalid = [
            {
                accept: "text/plain",
            },
            {
                accept: ["txt"],
            },
            {
                accept: [""],
            },
            {
                accept: ["image/"],
            },
            {
                exclude: ["*.png"],
            },
            {
                accept: [null],
            },
            {
                minSize: -1,
            },
            {
                maxSize: 1.5,
            },
            {
                minSize: Infinity,
            },
            {
                maxSize: Number.MAX_SAFE_INTEGER + 1,
            },
            {
                minSize: 11,
            },
            {
                maxSize: 4,
            },
            {
                minSize: 9,
                maxSize: 8,
            },
            {
                accept: [".png"],
                maxSize: -1,
            },
        ];

        for (const value of invalid) {
            assert.throws(function () { Reflect.set(engine.config, "files", value); }, TypeError);
            assert.equal(engine.getState(), before);
        }

        engine.config.files = {
            minSize: 20,
            maxSize: 30,
        };

        assert.equal(engine.config.files.minSize, 20);
        assert.equal(engine.config.files.maxSize, 30);
    },
);

test(
    "invalid relative paths reject individual entries and do not interfere with valid entries",
    function (t) {
        const { engine } = createFixture(t);
        const invalid = ["", "/absolute", "C:/absolute", "C:relative", "../escape", "a/../b", "a/./b", "a//b", "a/", "a\\b", "a\u0000b", "a\nb"];
        const result = engine.addEntries(invalid
            .map(function (path) {
                return {
                    kind: "directory" as const,
                    path: path,
                };
            })
            .concat([
                {
                    kind: "directory",
                    path: "valid/empty",
                },
            ]),
        );

        assert.equal(result.accepted.length, 1);
        assert.equal(result.rejected.length, invalid.length);
        assert.equal(result.rejected.every(function (entry) { return entry.error.id === "invalid-path"; }), true);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.entry.path; }), ["valid", "valid/empty"]);
    },
);

test(
    "first admitted path wins, directory paths are reusable, and file-directory collisions are rejected",
    function (t) {
        const { engine } = createFixture(t);
        const result = engine.addEntries([
            file("file"),
            {
                kind: "directory",
                path: "file/child",
            },
            {
                kind: "directory",
                path: "file",
            },
            {
                kind: "directory",
                path: "dir/child",
            },
            file("dir"),
            {
                kind: "file",
                path: "dir/child",
                file: file(),
            },
            file("file"),
            {
                kind: "directory",
                path: "dir",
            },
            {
                kind: "directory",
                path: "Dir",
            },
        ]);

        assert.equal(result.accepted.length, 4);
        assert.equal(result.rejected.length, 5);
        assert.equal(result.rejected.every(function (rejection) { return rejection.error.id === "path-conflict"; }), true);
        assert.deepEqual(engine
            .getState().items
            .map(function (item) { return item.entry.path; }), ["file", "dir", "dir/child", "Dir"]);
    },
);

test(
    "malformed entry batches are rejected before mutation and captured descriptors preserve File identity",
    function (t) {
        const { engine } = createFixture(t);
        const before = engine.getState();

        assert.throws(
            function () {
                engine.addEntries([
                    {
                        kind: "directory",
                        path: "okay",
                    },
                    {
                        kind: "file",
                        path: "bad",
                        file: {},
                    } as UploadInput,
                ]);
            },
            TypeError,
        );
        assert.equal(engine.getState(), before);

        const value = file("original");
        let reads = 0;
        const entry = {
            kind: "file" as const,
            path: "folder/destination",

            get file() {
                reads++;
                return value;
            },
        };

        engine.addEntries(entry);

        entry.path = "changed";

        assert.equal(reads, 1);
        assert.equal(engine.getState().items[1].entry.path, "folder/destination");

        const admitted = engine.getState().items[1].entry;

        if (admitted.kind === "file") {
            assert.equal(admitted.file, value);
        }
    },
);

for (const action of ["clear", "destroy"] as const) {
    test(
        `input getters cannot enqueue after reentrant ${action}`,
        function (t) {
            const { engine } = createFixture(t);
            const result = engine.addEntries({
                kind: "directory",

                get path() {
                    engine[action]();

                    return "obsolete";
                },
            });

            assert.deepEqual(result, {
                accepted: [],
                rejected: [],
            });
            assert.equal(engine.getState().items.length, 0);
        },
    );
}

test(
    "rejection callbacks see the complete admitted batch and can clear it before scheduling",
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
            assert.deepEqual(engine
                .getState().items
                .map(function (item) { return item.entry.path; }), ["good.txt", "second.txt"]);
            engine.clear();
        };
        const result = engine.addFiles([file("good.txt"), file("bad.exe"), file("second.txt")]);

        assert.equal(result.accepted.length, 2);
        assert.equal(result.rejected.length, 1);
        assert.equal(attempts.length, 0);
        assert.equal(engine.getState().items.length, 0);
    },
);

test(
    "invalid caller-owned File metadata cannot partially commit a batch",
    function (t) {
        const { engine } = createFixture(t, {
            files: {
                accept: ["text/plain"],
            },
        });
        const before = engine.getState();
        const invalid = file("invalid");

        Object.defineProperty(invalid, "type", {
            value: null,
        });
        assert.throws(function () { engine.addFiles([file("valid"), invalid]); }, TypeError);
        assert.equal(engine.getState(), before);
    },
);
