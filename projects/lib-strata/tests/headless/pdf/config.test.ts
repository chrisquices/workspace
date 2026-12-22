import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createFixture, createPdfBytes, createDeferred, collectState } from "./helpers.ts";

test(
    "reactive settings apply before loading and follow navigation and fitted rendering",
    async function (t) {
        const f = createFixture(t);

        f.engine.config.page = 2;
        f.engine.config.viewport.zoom.value = 2;
        f.engine.config.viewport.rotation = 90;

        assert.equal(await f.engine.load(), true);
        assert.equal(f.engine.getState().renderedPageNumber, 2);
        assert.equal(f.engine.getState().zoom, 2);
        assert.equal(f.engine.getState().rotation, 90);
        f.engine.setPreviousPage();
        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.config.page, 1);

        f.engine.config.viewport.fit = "page";

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.config.viewport.zoom.value, f.engine.getState().zoom);

        f.engine.config.shortcuts.enabled = false;

        assert.equal(f.engine.getState().keyboardShortcuts, false);
    },
);
test(
    "invalid reactive values preserve applied settings and coupled constraints",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();
        assert.throws(function () { f.engine.config.page = 4; }, /page count/);
        assert.throws(function () { f.engine.config.viewport.zoom.min = 20; }, /viewport\.zoom\.max/);
        assert.throws(function () { f.engine.config.viewport.zoom.max = 0.01; }, /viewport\.zoom\.min/);
        assert.throws(function () { f.engine.config.viewport.rotation = 20; }, /multiple of 90/);
        assert.throws(
            function () {
                f.engine.config.request.httpHeaders = {
                    Authorization: 1,
                };
            },
            /string/,
        );
        assert.throws(function () { f.engine.config.source = new Uint8Array(); }, /source/);
        assert.throws(function () { f.engine.config.events.onChange = null; }, /function/);
        assert.equal(f.engine.config.page, 1);
        assert.equal(f.engine.config.viewport.rotation, 0);
        assert.equal(f.engine.config.viewport.zoom.min, 0.1);
        assert.equal(f.engine.config.viewport.zoom.max, 8);

        f.engine.config.viewport.fit = "width";

        assert.throws(function () { f.engine.config.viewport.element = null; }, /viewport/);
        assert.equal(f.engine.config.viewport.element, f.viewport);
        await collectState(f.engine, function (state) { return (!state.rendering); });
    },
);
test(
    "zoom limits and canvas allocation settings rerender with current reactive values",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        f.engine.config.viewport.zoom.value = 4;
        f.engine.config.viewport.zoom.max = 2;
        f.engine.config.viewport.zoom.min = 2;
        f.engine.config.viewport.rendering.pixelRatio = 2;
        f.engine.config.viewport.rendering.maxCanvasPixels = 120000;

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.config.viewport.zoom.value, 2);
        assert.equal(f.engine.getState().canZoomIn, false);
        assert.equal(f.engine.getState().canZoomOut, false);
        assert.ok(f.canvas.width * f.canvas.height <= 120000);
    },
);
test(
    "replacement sources own caller data and discard obsolete source loading",
    async function (t) {
        const obsolete = createDeferred<ArrayBuffer>();
        const requested = createDeferred();
        const f = createFixture(t, {
            source: {
                size: 100,

                arrayBuffer() {
                    requested.resolve();

                    return obsolete.promise;
                },
            },
        });
        const firstLoad = f.engine.load();

        await requested.promise;
        const bytes = createPdfBytes();
        const expected = bytes.slice();

        f.engine.config.source = bytes;

        bytes.fill(0);

        const view = f.engine.config.source;

        view.fill(0);
        assert.equal(await firstLoad, false);
        assert.equal(await f.engine.load(), true);
        obsolete.resolve(new ArrayBuffer(0));

        const download = await f.engine.createDownload();

        assert.deepEqual(new Uint8Array(await download.arrayBuffer()), expected);
        assert.equal(f.engine.getState().renderedPageNumber, 1);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "source replacement cancels old text and download requests without surfacing cancellation errors",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const textGate = f.setGate("GetTextContent");
        const text = f.engine.collectPageText();

        await textGate.requested.promise;
        const dataGate = f.setGate("GetData");
        const download = f.engine.createDownload();

        await dataGate.requested.promise;
        f.engine.config.source = createPdfBytes();

        assert.equal(await text, null);
        assert.equal(await download, null);
        textGate.resolve();
        dataGate.resolve();
        assert.equal(await f.engine.load(), true);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "nested headers and credentials changes reload URL sources using owned request options",
    async function (t) {
        const requests = [];

        t.mock.method(
            globalThis,
            "fetch",
            async function (_url, options) {
                requests.push(options);

                return new Response(createPdfBytes(), {
                    headers: {
                        'content-length': String(createPdfBytes().length),
                    },
                });
            },
        );

        const f = createFixture(t, {
            source: "./document.pdf",
            request: {
                httpHeaders: {
                    Authorization: "first",
                },
            },
        });

        await f.engine.load();

        const headers = f.engine.config.request.httpHeaders;

        headers.Authorization = "second";
        f.engine.config.request.withCredentials = true;

        assert.equal(await f.engine.load(), true);
        assert.equal(requests.at(-1).headers.Authorization, "second");
        assert.equal(requests.at(-1).credentials, "include");
        assert.equal(headers.Authorization, "second");
        assert.equal(await f.engine.collectPageText(), "First page");
    },
);
test(
    "viewport changes detach old keyboard listeners and enforce fit constraints",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const oldKeyboard = f.registrations.find(function (entry) { return (entry.type === "keydown" && !entry.removed); });

        f.engine.config.viewport.element = null;

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(oldKeyboard.removed, true);
        assert.ok(f.registrations.some(function (entry) { return (entry.type === "keydown" && entry.target === f.canvas && !entry.removed); }));
        assert.throws(function () { f.engine.config.viewport.fit = "page"; }, /viewport/);

        f.engine.config.viewport.element = f.viewport;

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.config.viewport.element, f.viewport);
        assert.equal(f.registrations.filter(function (entry) { return (entry.type === "keydown" && !entry.removed); }).length, 1);
    },
);
test(
    "reactive callbacks replace the initial handlers and remain isolated",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const changes = [], errors = [];

        t.mock.method(console, "error", function () { });

        const originalEvents = f.events.length;

        f.engine.config.events.onChange = function (state) {
            changes.push(state.pageNumber);

            throw new Error("consumer");
        };
        f.engine.config.events.onError = function (error) { errors.push(error); };
        f.engine.config.page = 2;

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.ok(changes.includes(2));
        assert.equal(f.events.length, originalEvents);

        f.engine.config.source = new Uint8Array([1, 2, 3]);

        assert.equal(await f.engine.load(), false);
        assert.equal(errors.at(-1).id, "document-load-failed");
        assert.deepEqual(f.errors, []);

        f.engine.config.events.onChange = undefined;
    },
);
test(
    "password writes during loading are applied when the document requests a password",
    async function (t) {
        const source = new Uint8Array(readFileSync(new URL("./fixtures/pdf-password.pdf", import.meta.url)));
        const f = createFixture(t, {
            source: source,
        });
        const gate = f.setGate("GetDocRequest");
        const pending = f.engine.load();

        await gate.requested.promise;
        f.engine.config.request.password = "test-password";

        gate.resolve();
        assert.equal(await pending, true);
        assert.equal(await f.engine.collectPageText(), "First page");
        assert.deepEqual(f.errors, []);
    },
);
test(
    "a failed viewport subscription restores the previous viewport and listener ownership",
    async function (t) {
        const options = {
            observerError: false,
        };
        const f = createFixture(t, {}, options);

        await f.engine.load();

        f.engine.config.viewport.element = null;
        options.observerError = true;

        assert.throws(function () { f.engine.config.viewport.element = f.viewport; }, /ResizeObserver/);
        assert.equal(f.engine.config.viewport.element, null);
        assert.equal(f.registrations.filter(function (entry) { return (entry.type === "keydown" && !entry.removed); }).length, 1);
        assert.ok(f.registrations.some(function (entry) { return (entry.type === "keydown" && entry.target === f.canvas && !entry.removed); }));
    },
);
