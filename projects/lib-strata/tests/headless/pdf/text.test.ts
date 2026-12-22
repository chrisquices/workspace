import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, collectState } from "./helpers.ts";

test(
    "collecting current-page text publishes busy state, the text and its page number",
    async function (t) {
        const f = createFixture(t);

        assert.equal(await f.engine.collectText(), false);
        await f.engine.load();

        const before = f.events.length;

        assert.equal(await f.engine.collectText(), true);
        assert.deepEqual(f.events
            .slice(before)
            .map(function (state) { return ([state.extracting, state.extractedText, state.textPageNumber]); }), [
            [true, null, 0],
            [false, "First page", 1],
        ]);

        const state = f.engine.getState();
        const count = f.events.length;

        assert.equal(await f.engine.collectPageText(2), "Second page");
        assert.deepEqual(f.engine.getState(), state);
        assert.equal(f.events.length, count);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "pages without embedded text produce an empty result that can be cleared",
    async function (t) {
        const f = createFixture(t, {
            page: 3,
        });

        await f.engine.load();
        assert.equal(await f.engine.collectText(), true);
        assert.equal(f.engine.getState().extractedText, "");
        assert.equal(f.engine.getState().textPageNumber, 3);
        assert.equal(f.engine.getState().extracting, false);
        assert.equal(f.engine.clearText(), true);
        assert.equal(f.engine.getState().extractedText, null);
        assert.equal(f.engine.getState().textPageNumber, 0);

        const before = f.events.length;

        assert.equal(f.engine.clearText(), false);
        assert.equal(f.events.length, before);
    },
);
test(
    "duplicate extraction requests do not start another read or notify again",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const gate = f.setGate("GetTextContent");
        const pending = f.engine.collectText();

        await gate.requested.promise;
        const before = f.events.length;

        assert.equal(await f.engine.collectText(), false);
        assert.equal(f.engine.getState().extracting, true);
        assert.equal(f.events.length, before);
        assert.equal(f.workers[0].messages.filter(function (message) { return (message.action === "GetTextContent"); }).length, 1);
        gate.resolve();
        assert.equal(await pending, true);
        assert.equal(f.engine.getState().extractedText, "First page");
    },
);
test(
    "changing pages clears extracted text while no-op navigation and view changes preserve it",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();
        await f.engine.collectText();

        (f.engine.config.page = 1);
        (f.engine.config.viewport.zoom.value = 2);

        f.engine.rotateClockwise();
        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.getState().extractedText, "First page");

        (f.engine.config.page = 2);

        assert.equal(f.engine.getState().extractedText, null);
        assert.equal(f.engine.getState().textPageNumber, 0);
        assert.equal(f.engine.getState().extracting, false);
        await collectState(f.engine, function (state) { return (!state.rendering); });
    },
);

for (const completion of ["old-first", "new-first"]) {
    test(
        `navigation prevents stale extraction results from replacing the current read (${completion})`,
        async function (t) {
            const f = createFixture(t);

            await f.engine.load();

            const oldGate = f.setGate("GetTextContent");
            const oldRequest = f.engine.collectText();

            await oldGate.requested.promise;
            (f.engine.config.page = 2);

            assert.equal(f.engine.getState().extracting, false);
            await collectState(f.engine, function (state) { return (!state.rendering); });

            const newGate = f.setGate("GetTextContent");
            const newRequest = f.engine.collectText();

            await newGate.requested.promise;

            if (completion === "old-first") {
                oldGate.resolve();
                assert.equal(await oldRequest, false);
                assert.equal(f.engine.getState().extracting, true);
                assert.equal(f.engine.getState().extractedText, null);
            }

            newGate.resolve();
            assert.equal(await newRequest, true);

            const before = f.events.length;

            if (completion === "new-first") {
                oldGate.resolve();
                assert.equal(await oldRequest, false);
            }

            assert.equal(f.events.length, before);
            assert.equal(f.engine.getState().extracting, false);
            assert.equal(f.engine.getState().extractedText, "Second page");
            assert.equal(f.engine.getState().textPageNumber, 2);
            assert.deepEqual(f.errors, []);
        },
    );
}

test(
    "leaving and returning to the same page still invalidates its pending extraction",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const gate = f.setGate("GetTextContent");
        const pending = f.engine.collectText();

        await gate.requested.promise;
        (f.engine.config.page = 2);
        (f.engine.config.page = 1);

        await collectState(f.engine, function (state) { return (!state.rendering); });
        gate.resolve();
        assert.equal(await pending, false);
        assert.equal(f.engine.getState().extracting, false);
        assert.equal(f.engine.getState().extractedText, null);
        assert.equal(f.engine.getState().textPageNumber, 0);
    },
);
test(
    "clearing text during a refresh prevents late results from reopening it and permits another read",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();
        await f.engine.collectText();

        const gate = f.setGate("GetTextContent");
        const pending = f.engine.collectText();

        await gate.requested.promise;

        assert.equal(f.engine.getState().extractedText, "First page");
        assert.equal(f.engine.clearText(), true);

        const before = f.events.length;

        gate.resolve();
        assert.equal(await pending, false);
        assert.equal(f.events.length, before);
        assert.equal(f.engine.getState().extracting, false);
        assert.equal(f.engine.getState().extractedText, null);
        assert.equal(f.engine.getState().textPageNumber, 0);
        assert.equal(await f.engine.collectText(), true);
    },
);
test(
    "destroy settles pending extraction without publishing a result or an error",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const gate = f.setGate("GetTextContent");
        const pending = f.engine.collectText();

        await gate.requested.promise;
        const before = f.events.length;

        await f.engine.destroy();
        assert.equal(await pending, false);
        assert.equal(f.events.length, before);
        assert.equal(f.engine.getState().extracting, false);
        assert.equal(f.engine.getState().extractedText, null);
        assert.equal(f.engine.getState().textPageNumber, 0);
        assert.equal(await f.engine.collectText(), false);
        assert.equal(f.engine.clearText(), false);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "worker failure clears pending extraction and reports only the worker error",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const gate = f.setGate("GetTextContent");
        const pending = f.engine.collectText();

        await gate.requested.promise;

        f.workers[0].dispatchEvent(new Event("error"));
        assert.equal(await pending, false);
        assert.equal(f.engine.getState().extracting, false);
        assert.equal(f.engine.getState().extractedText, null);
        assert.equal(await f.engine.collectText(), false);
        assert.deepEqual(f.errors.map(function (error) { return (error.id); }), ["pdf-worker-failed"]);
    },
);
test(
    "text-read failures report an error, clear the busy state and allow retrying",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const worker = f.workers[0];
        const postMessage = worker.postMessage;
        let fail = true;

        t.mock.method(
            worker,
            "postMessage",
            function (message, transfer) {
                if (fail && message.action === "GetTextContent") {
                    throw new Error("Text read failed");
                }

                postMessage(message, transfer);
            },
        );
        assert.equal(await f.engine.collectText(), false);
        assert.equal(f.engine.getState().extracting, false);
        assert.equal(f.engine.getState().extractedText, null);
        assert.equal(f.engine.getState().textPageNumber, 0);
        assert.deepEqual(f.errors.map(function (error) { return (error.id); }), ["text-extraction-failed"]);

        fail = false;

        assert.equal(await f.engine.collectText(), true);
        assert.equal(f.engine.getState().extractedText, "First page");
    },
);
test(
    "navigation from a busy-state subscriber stops extraction before requesting text",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();
        f.engine.subscribe(function (state) {
            if (state.extracting) {
                f.engine.setNextPage();
            }
        });
        assert.equal(await f.engine.collectText(), false);
        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.getState().pageNumber, 2);
        assert.equal(f.engine.getState().extracting, false);
        assert.equal(f.engine.getState().extractedText, null);
        assert.equal(f.workers[0].messages.some(function (message) { return (message.action === "GetTextContent"); }), false);
    },
);
