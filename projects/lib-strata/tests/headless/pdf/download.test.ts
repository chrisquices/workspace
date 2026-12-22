import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createPdfBytes } from "./helpers.ts";

test(
    "saving downloads the original PDF through its host document and releases the URL after dispatch",
    async function (t) {
        const source = createPdfBytes();
        const f = createFixture(t, {
            source: source,
            viewport: {
                zoom: {
                    value: 2,
                },
                rotation: 90,
            },
        });

        await f.engine.load();

        const before = f.events.length;

        assert.equal(await f.engine.saveDocument("field-guide.pdf"), true);
        assert.deepEqual(f.events
            .slice(before)
            .map(function (state) { return (state.downloading); }), [true, false]);
        assert.equal(f.links.length, 1);
        assert.equal(f.links[0].download, "field-guide.pdf");
        assert.equal(f.links[0].href, f.objectUrls[0].url);
        assert.equal(f.links[0].clicks, 1);
        assert.equal(f.links[0].connectedAtClick, true);
        assert.equal(f.bodyChildren.size, 0);
        assert.equal(f.objectUrls[0].blob.type, "application/pdf");
        assert.deepEqual(new Uint8Array(await f.objectUrls[0].blob.arrayBuffer()), source);
        assert.equal(f.objectUrls[0].revoked, false);

        const timer = [...f.timers.values()][0];

        timer.callback();
        assert.equal(f.objectUrls[0].revoked, true);
        assert.equal(f.timers.size, 0);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "saving ignores duplicate requests while the PDF bytes are being prepared",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const gate = f.setGate("GetData");
        const pending = f.engine.saveDocument("first.pdf");

        await gate.requested.promise;

        assert.equal(f.engine.getState().downloading, true);
        assert.equal(await f.engine.saveDocument("duplicate.pdf"), false);
        assert.equal(f.workers[0].messages.filter(function (message) { return (message.action === "GetData"); }).length, 1);
        assert.equal(f.links.length, 0);
        gate.resolve();
        assert.equal(await pending, true);
        assert.equal(f.engine.getState().downloading, false);
        assert.equal(f.links.length, 1);
        assert.equal(f.links[0].download, "first.pdf");
    },
);
test(
    "saving requires a ready document and validates filenames before acquiring download resources",
    async function (t) {
        const f = createFixture(t);

        assert.equal(await f.engine.saveDocument(), false);
        await f.engine.load();

        const before = f.events.length;

        for (const filename of [null, 1, "", "   "]) {
            await assert.rejects(f.engine.saveDocument(filename), /'filename' must be a non-empty string/);
        }

        assert.equal(f.events.length, before);
        assert.equal(f.objectUrls.length, 0);
        assert.equal(await f.engine.saveDocument(), true);
        assert.equal(f.links[0].download, "document.pdf");
        await f.engine.destroy();
        assert.equal(await f.engine.saveDocument(null), false);
    },
);
test(
    "destroy cancels a pending save without clicking a link or reporting an error",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const gate = f.setGate("GetData");
        const pending = f.engine.saveDocument("cancelled.pdf");

        await gate.requested.promise;
        const before = f.events.length;

        await f.engine.destroy();
        assert.equal(await pending, false);
        assert.equal(f.engine.getState().downloading, false);
        assert.equal(f.events.length, before);
        assert.equal(f.objectUrls.length, 0);
        assert.equal(f.links.length, 0);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "a worker failure settles a pending save and reports only the worker error",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const gate = f.setGate("GetData");
        const pending = f.engine.saveDocument();

        await gate.requested.promise;

        f.workers[0].dispatchEvent(new Event("error"));
        assert.equal(await pending, false);
        assert.equal(f.engine.getState().downloading, false);
        assert.equal(await f.engine.saveDocument(), false);
        assert.equal(f.links.length, 0);
        assert.deepEqual(f.errors.map(function (error) { return (error.id); }), ["pdf-worker-failed"]);
    },
);
test(
    "a failure to prepare the download reports one error and clears the busy state",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();
        t.mock.method(f.window, "Blob", function () { throw new Error("Blob allocation failed"); });
        assert.equal(await f.engine.saveDocument(), false);
        assert.equal(f.engine.getState().downloading, false);
        assert.equal(f.objectUrls.length, 0);
        assert.equal(f.links.length, 0);
        assert.deepEqual(f.errors.map(function (error) { return (error.id); }), ["document-download-failed"]);
    },
);

for (const boundary of ["createObjectURL", "setTimeout"]) {
    test(
        `a ${boundary} failure releases acquired resources and permits another save`,
        async function (t) {
            const f = createFixture(t);

            await f.engine.load();

            const target = boundary === "createObjectURL" ? f.window.URL : f.window;
            const original = target[boundary];
            let fail = true;

            t.mock.method(
                target,
                boundary,
                function (...args) {
                    if (fail) {
                        throw new Error("Browser download setup failed");
                    }

                    return original.apply(target, args);
                },
            );
            assert.equal(await f.engine.saveDocument(), false);
            assert.equal(f.engine.getState().downloading, false);
            assert.ok(f.objectUrls.every(function (entry) { return (entry.revoked); }));
            assert.equal(f.timers.size, 0);
            assert.equal(f.bodyChildren.size, 0);
            assert.deepEqual(f.errors.map(function (error) { return (error.id); }), ["document-download-failed"]);

            fail = false;

            assert.equal(await f.engine.saveDocument(), true);
            assert.equal(f.links[0].clicks, 1);
        },
    );
}

test(
    "a failed browser click removes the temporary link and revokes its URL",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const createElement = f.document.createElement;

        t.mock.method(
            f.document,
            "createElement",
            function (name) {
                const element = createElement(name);

                if (name === "a") {
                    element.click = function () { throw new Error("Download blocked"); };
                }

                return element;
            },
        );
        assert.equal(await f.engine.saveDocument(), false);
        assert.equal(f.engine.getState().downloading, false);
        assert.equal(f.bodyChildren.size, 0);
        assert.equal(f.objectUrls[0].revoked, true);
        assert.equal(f.timers.size, 0);
        assert.deepEqual(f.errors.map(function (error) { return (error.id); }), ["document-download-failed"]);
    },
);
test(
    "destroy releases every pending download URL and timer without affecting another viewer",
    async function (t) {
        const first = createFixture(t, {}, {
            crossOriginWorker: true,
        });
        const second = createFixture(t);

        await Promise.all([first.engine.load(), second.engine.load()]);
        await first.engine.saveDocument("one.pdf");
        await first.engine.saveDocument("two.pdf");
        await second.engine.saveDocument("other.pdf");

        const staleTimers = [...first.timers.values()];

        await first.engine.destroy();

        for (const timer of staleTimers)
            timer.callback();

        assert.equal(first.objectUrls.length, 3);
        assert.ok(first.objectUrls.every(function (entry) { return (entry.revoked); }));
        assert.equal(first.timers.size, 0);
        assert.equal(second.objectUrls[0].revoked, false);
        assert.equal(second.timers.size, 1);
        assert.equal(await second.engine.saveDocument(), true);
    },
);
test(
    "destroying from a busy-state subscriber prevents download preparation and dispatch",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();
        f.engine.subscribe(function (state) {
            if (state.downloading) {
                void f.engine.destroy();
            }
        });
        assert.equal(await f.engine.saveDocument(), false);
        assert.equal(f.engine.getState().downloading, false);
        assert.equal(f.workers[0].messages.some(function (message) { return (message.action === "GetData"); }), false);
        assert.equal(f.objectUrls.length, 0);
        assert.equal(f.links.length, 0);
        assert.deepEqual(f.errors, []);
    },
);
