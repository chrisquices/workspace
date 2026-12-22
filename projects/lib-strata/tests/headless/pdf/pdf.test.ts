import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createPdf } from "workspace-packages/ui-engines/pdf";
import { createFixture, createPdfBytes, createDeferred, collectState } from "./helpers.ts";

test(
    "automatic loading renders real PDF pixels and exposes embedded text and original download bytes",
    async function (t) {
        const source = createPdfBytes();
        const expected = source.slice();
        const f = createFixture(t, {
            source: source,
        });

        source.fill(0);
        assert.equal(await f.engine.load(), true);
        assert.equal(f.engine.getState().ready, true);
        assert.equal(f.engine.getState().pageCount, 3);
        assert.equal(f.engine.getState().renderedPageNumber, 1);
        assert.equal(f.canvas.width, 200);
        assert.equal(f.canvas.height, 300);
        assert.equal(f.canvas.style.width, "200px");
        assert.deepEqual(f.getPixel(), [255, 0, 0, 255]);
        assert.equal(await f.engine.collectPageText(), "First page");
        assert.equal(await f.engine.collectPageText(2), "Second page");
        assert.equal(await f.engine.collectPageText(3), "");

        const blob = await f.engine.createDownload();

        assert.equal(blob.type, "application/pdf");
        assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), expected);
        assert.deepEqual(f.errors, []);
        assert.equal(f.workers[0].settings.type, "module");
        assert.match(f.workers[0].url.pathname, /shared\/vendor\/pdfjs\/pdf\.worker\.mjs$/);
    },
);
test(
    "page controls clamp the initial page and reject out-of-range navigation without emitting changes",
    async function (t) {
        const f = createFixture(t, {
            page: 99,
        });

        await f.engine.load();

        const before = f.events.length;

        assert.equal(f.engine.getState().pageNumber, 3);
        assert.equal(f.engine.setNextPage(), false);
        assert.throws(function () { f.engine.config.page = 4; }, /page count/);

        f.engine.config.page = 3;

        assert.equal(f.engine.config.page, 3);
        assert.equal(f.events.length, before);
        assert.equal(f.engine.setPreviousPage(), true);
        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.getState().renderedPageNumber, 2);
        assert.deepEqual(f.getPixel(), [0, 0, 255, 255]);
        assert.equal(f.engine.getState().canPreviousPage, true);
        assert.equal(f.engine.getState().canNextPage, true);
    },
);
test(
    "fit, rotation and pixel density change display geometry while respecting the backing pixel limit",
    async function (t) {
        const f = createFixture(t, {
            viewport: {
                fit: "page",
                rendering: {
                    pixelRatio: 2,
                    maxCanvasPixels: 540000,
                },
            },
        });

        await f.engine.load();
        assert.equal(f.engine.getState().zoom, 1.5);
        assert.equal(f.engine.getState().width, 300);
        assert.equal(f.engine.getState().height, 450);
        assert.equal(f.canvas.width, 600);
        assert.equal(f.canvas.height, 900);
        f.engine.rotateClockwise();
        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.getState().zoom, 2);
        assert.equal(f.engine.getState().width, 600);
        assert.equal(f.engine.getState().height, 400);
        assert.ok(f.canvas.width * f.canvas.height <= 540000);

        (f.engine.config.viewport.zoom.value = 3);

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.getState().fit, "none");
        assert.equal(f.engine.getState().width, 900);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "collapsed fitted viewers defer rendering until their viewport becomes measurable",
    async function (t) {
        const f = createFixture(t, {
            viewport: {
                fit: "width",
            },
        });

        f.resize(0, 0);
        await f.engine.load();
        assert.equal(f.engine.getState().renderedPageNumber, 0);
        assert.equal(f.engine.getState().renderFailed, false);
        f.resize(400, 600);
        await collectState(f.engine, function (state) { return (state.renderedPageNumber === 1 && !state.rendering); });
        assert.equal(f.engine.getState().width, 400);
        assert.equal(f.engine.getState().height, 600);

        const count = f.events.length;

        f.resize(400, 600);
        assert.equal(f.events.length, count);
    },
);
test(
    "rapid page and zoom changes only commit the latest requested view",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const gate = f.setGate("GetPage");

        (f.engine.config.page = 2);
        (f.engine.config.viewport.zoom.value = 2);
        (f.engine.config.page = 3);

        assert.deepEqual(f.getPixel(), [255, 0, 0, 255]);
        gate.resolve();
        await collectState(f.engine, function (state) { return (!state.rendering && state.renderedPageNumber === 3); });
        assert.deepEqual(f.getPixel(), [0, 255, 0, 255]);
        assert.equal(f.canvas.width, 400);
        assert.equal(f.canvas.height, 200);
        assert.equal(f.events.some(function (state) { return (state.renderedPageNumber === 2); }), false);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "no-op setters and subscriptions are silent and subscribers receive independent snapshots",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const seen = [];

        const mutate = function (state) { state.pageNumber = 999; };

        const unsubscribe = f.engine.subscribe(mutate);

        f.engine.subscribe(mutate);
        f.engine.subscribe(function (state) { return (seen.push(state)); });

        const before = f.events.length;

        (f.engine.config.page = 1);
        (f.engine.config.viewport.zoom.value = 1);
        (f.engine.config.viewport.fit = "none");
        (f.engine.config.viewport.rotation = 360);

        assert.equal(f.events.length, before);
        assert.deepEqual(seen, []);

        (f.engine.config.page = 2);

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.ok(seen.every(function (state) { return (state.pageNumber === 2); }));
        assert.equal(f.engine.getState().pageNumber, 2);
        unsubscribe();
    },
);
test(
    "reentrant navigation supersedes stale callbacks and throwing subscribers cannot starve delivery",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();
        t.mock.method(console, "error", function () { });
        f.engine.subscribe(function (state) {
            if (state.pageNumber === 2) {
                (f.engine.config.page = 3);
            }
        });
        f.engine.subscribe(function () { throw new Error("consumer"); });

        const seen = [];

        f.engine.subscribe(function (state) { return (seen.push(state.pageNumber)); });

        (f.engine.config.page = 2);

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.ok(seen.length > 0);
        assert.ok(seen.every(function (value) { return (value === 3); }));
        assert.equal(f.engine.getState().renderedPageNumber, 3);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "malformed documents report a durable load failure and can retry without leaking workers",
    async function (t) {
        const f = createFixture(t, {
            source: new Uint8Array([1, 2, 3]),
        });

        t.mock.method(console, "log", function () { });
        assert.equal(await f.engine.load(), false);
        assert.equal(f.engine.getState().status, "error");
        assert.equal(f.errors[0].id, "document-load-failed");
        assert.equal(await f.engine.load(), false);
        assert.equal(f.errors.length, 2);
        assert.equal(f.workers.length, 1);
    },
);
test(
    "worker failure settles in-flight document work and reports one error",
    async function (t) {
        const f = createFixture(t);
        const gate = f.setGate("GetDocRequest");
        const pending = f.engine.load();

        await gate.requested.promise;

        f.workers[0].dispatchEvent(new Event("error"));
        assert.equal(await pending, false);
        assert.equal(f.engine.getState().status, "error");
        assert.equal(f.errors.length, 1);
        assert.equal(f.errors[0].id, "pdf-worker-failed");
        assert.equal(await f.engine.load(), false);
        gate.resolve();
    },
);
test(
    "destroy releases the document, worker, listeners and observer and restores canvas dimensions",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const resize = f.registrations.find(function (entry) { return (entry.type === "resize"); }).listener;
        const before = f.events.length;
        const pending = f.engine.destroy();

        assert.equal(f.engine.destroy(), pending);

        await pending;

        assert.equal(f.workers[0].terminated, true);
        assert.ok(f.registrations.every(function (entry) { return (entry.removed || entry.options?.signal?.aborted); }));
        assert.equal(f.getDisconnected(), true);
        assert.equal(f.canvas.width, 300);
        assert.equal(f.canvas.height, 150);
        assert.equal(f.canvas.style.width, "100%");
        assert.equal(f.canvas.style.height, "auto");
        resize();

        const previousPage = f.engine.config.page;

        f.engine.config.page = null;

        assert.equal(f.engine.config.page, previousPage);

        const previousZoom = f.engine.config.viewport.zoom.value;

        f.engine.config.viewport.zoom.value = null;

        assert.equal(f.engine.config.viewport.zoom.value, previousZoom);

        const previousRotation = f.engine.config.viewport.rotation;

        f.engine.config.viewport.rotation = null;

        assert.equal(f.engine.config.viewport.rotation, previousRotation);

        const previousPassword = f.engine.config.request.password;

        f.engine.config.request.password = null;

        assert.equal(f.engine.config.request.password, previousPassword);

        const previousFit = f.engine.config.viewport.fit;

        f.engine.config.viewport.fit = null;

        assert.equal(f.engine.config.viewport.fit, previousFit);

        const previousKeyboardShortcutsEnabled = f.engine.config.shortcuts.enabled;

        f.engine.config.shortcuts.enabled = null;

        assert.equal(f.engine.config.shortcuts.enabled, previousKeyboardShortcutsEnabled);
        assert.equal(await f.engine.load(), false);
        assert.equal(await f.engine.applyRender(), false);
        assert.equal(await f.engine.collectPageText(), null);
        assert.equal(await f.engine.createDownload(), null);
        assert.equal(f.events.length, before);
    },
);
test(
    "destroy during source loading prevents late work and does not surface a cancellation error",
    async function (t) {
        const bytes = createDeferred<ArrayBuffer>();
        const requested = createDeferred();
        const source = {
            size: 100,

            arrayBuffer: function () {
                requested.resolve();

                return bytes.promise;
            },
        };
        const f = createFixture(t, {
            source: source,
        });
        const pending = f.engine.load();

        await requested.promise;

        await f.engine.destroy();
        bytes.resolve(createPdfBytes().buffer);
        assert.equal(await pending, false);
        assert.equal(f.workers[0].terminated, true);
        assert.equal(f.workers[0].messages.some(function (message) { return (message.action === "GetDocRequest"); }), false);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "invalid factory arguments fail before workers, subscriptions or DOM resources are acquired",
    async function (t) {
        const f = createFixture(t);

        await f.engine.destroy();

        const invalid = [
            null,
            {},
            {
                source: "",
            },
            {
                source: new Uint8Array(),
            },
            {
                page: 0,
            },
            {
                viewport: {
                    zoom: {
                        value: 0,
                    },
                },
            },
            {
                viewport: {
                    zoom: {
                        min: 2,
                        max: 1,
                    },
                },
            },
            {
                viewport: {
                    zoom: {
                        step: 1,
                    },
                },
            },
            {
                viewport: {
                    rotation: 45,
                },
            },
            {
                viewport: {
                    fit: "other",
                },
            },
            {
                viewport: {
                    fit: "page",
                    element: null,
                },
            },
            {
                shortcuts: {
                    enabled: 1,
                },
            },
            {
                viewport: {
                    rendering: {
                        pixelRatio: 0,
                    },
                },
            },
            {
                viewport: {
                    rendering: {
                        maxCanvasPixels: 1.5,
                    },
                },
            },
            {
                request: {
                    password: 5,
                },
            },
            {
                request: {
                    withCredentials: 1,
                },
            },
            {
                request: {
                    httpHeaders: {
                        Authorization: 1,
                    },
                },
            },
            {
                events: {
                    onChange: 1,
                },
            },
            {
                events: {
                    onError: null,
                },
            },
        ];
        const workers = f.workers.length;
        const registrations = f.registrations.length;

        for (const options of [
            undefined,
            null,
            false,
            1,
            "pdf",
            [],
        ]) {
            assert.throws(function () { return (createPdf(options)); }, {
                name: "TypeError",
                message: "createPdf: 'options' must be an object.",
            });
        }

        assert.throws(
            function () {
                return (createPdf({
                    element: f.canvas,
                }));
            },
            /'config' must be an options object/,
        );
        assert.throws(
            function () {
                return (createPdf({
                    element: f.canvas,
                    config: [],
                }));
            },
            /'config' must be an options object/,
        );

        for (const config of invalid) {
            const options = config === null ? null : { source: createPdfBytes(), ...config };

            if (config && Object.keys(config).length === 0) {
                delete options.source;
            }

            assert.throws(
                function () {
                    return (createPdf({
                        element: f.canvas,
                        config: options,
                    }));
                },
                TypeError,
            );
        }

        assert.throws(
            function () {
                return (createPdf({
                    config: {
                        source: createPdfBytes(),
                    },
                }));
            },
            /canvas element/,
        );
        assert.throws(
            function () {
                return (createPdf({
                    element: {},
                    config: {
                        source: createPdfBytes(),
                    },
                }));
            },
            /canvas element/,
        );
        assert.equal(f.workers.length, workers);
        assert.equal(f.registrations.length, registrations);
    },
);
test(
    "failed observer setup releases the worker and all listeners acquired before the failure",
    async function (t) {
        const f = createFixture(t, {}, {
            observerError: true,
        });

        assert.equal(f.engine.getState().status, "error");
        assert.equal(f.errors[0].id, "pdf-setup-failed");
        assert.equal(f.workers[0].terminated, true);
        assert.ok(f.registrations.every(function (entry) { return (entry.removed); }));
        assert.equal(f.getDisconnected(), true);
        assert.equal(await f.engine.load(), false);
    },
);
test(
    "cross-origin worker scripts load through an owned module wrapper that is released on destroy",
    async function (t) {
        const f = createFixture(t, {}, {
            crossOriginWorker: true,
        });

        assert.equal(await f.engine.load(), true);
        assert.deepEqual(f.getPixel(), [255, 0, 0, 255]);
        assert.equal(f.objectUrls.length, 1);
        assert.equal(f.workers[0].url, f.objectUrls[0].url);
        assert.equal(f.workers[0].settings.type, "module");
        assert.match(await f.objectUrls[0].blob.text(), /^import ".*\/shared\/vendor\/pdfjs\/pdf\.worker\.mjs";$/);
        assert.equal(f.objectUrls[0].revoked, false);
        await f.engine.destroy();
        assert.equal(f.objectUrls[0].revoked, true);
        assert.equal(f.workers[0].terminated, true);
        assert.deepEqual(f.errors, []);
    },
);

for (const failure of ["blobWorkerError", "observerError"]) {
    test(
        `cross-origin worker wrappers are released after ${failure}`,
        async function (t) {
            const f = createFixture(t, {}, {
                crossOriginWorker: true,
                [failure]: true,
            });

            assert.equal(await f.engine.load(), false);
            assert.equal(f.engine.getState().status, "error");
            assert.equal(f.objectUrls.length, 1);
            assert.equal(f.objectUrls[0].revoked, true);
            assert.equal(f.errors.length, 1);
            assert.equal(f.errors[0].id, "pdf-setup-failed");
            assert.ok(f.workers.every(function (worker) { return (worker.terminated); }));
            assert.ok(f.registrations.every(function (entry) { return (entry.removed); }));
        },
    );
}

test(
    "password prompts persist in state, reject a wrong password and resume with the correct password",
    async function (t) {
        const source = new Uint8Array(readFileSync(new URL("./fixtures/pdf-password.pdf", import.meta.url)));
        const f = createFixture(t, {
            source: source,
        });
        const pending = f.engine.load();

        await collectState(f.engine, function (state) { return (state.passwordRequired); });
        assert.equal(f.engine.getState().passwordIncorrect, false);

        f.engine.config.request.password = "wrong";

        assert.equal(f.engine.config.request.password, "wrong");
        await collectState(f.engine, function (state) { return (state.passwordRequired && state.passwordIncorrect); });

        f.engine.config.request.password = "test-password";

        assert.equal(f.engine.config.request.password, "test-password");
        assert.equal(await pending, true);
        assert.equal(f.engine.getState().passwordRequired, false);
        assert.equal(f.engine.getState().passwordIncorrect, false);
        assert.deepEqual(f.getPixel(), [255, 0, 0, 255]);
        assert.equal(await f.engine.collectPageText(), "First page");
        assert.deepEqual(f.errors, []);
    },
);
test(
    "configured passwords load without prompting and a destroyed password prompt settles pending loading",
    async function (t) {
        const source = new Uint8Array(readFileSync(new URL("./fixtures/pdf-password.pdf", import.meta.url)));
        const unlocked = createFixture(t, {
            source: source,
            request: {
                password: "test-password",
            },
        });

        assert.equal(await unlocked.engine.load(), true);
        assert.equal(unlocked.events.some(function (state) { return (state.passwordRequired); }), false);

        const locked = createFixture(t, {
            source: source,
        });
        const pending = locked.engine.load();

        await collectState(locked.engine, function (state) { return (state.passwordRequired); });
        await locked.engine.destroy();
        assert.equal(await pending, false);

        const previousPassword = locked.engine.config.request.password;

        locked.engine.config.request.password = "test-password";

        assert.equal(locked.engine.config.request.password, previousPassword);
        assert.equal(locked.workers[0].terminated, true);
        assert.deepEqual(locked.errors, []);
    },
);
test(
    "URL loading resolves against the host document and preserves configured headers across a network retry",
    async function (t) {
        const requests = [];
        const bytes = createPdfBytes();
        const headers = {
            Authorization: "test-token",
        };

        t.mock.method(
            globalThis,
            "fetch",
            async function (url, options) {
                requests.push({
                    url: url,
                    options: options,
                });

                if (requests.length === 1) {
                    throw new Error("Connection interrupted");
                }

                const response = new Response(bytes, {
                    headers: {
                        'Content-Length': String(bytes.byteLength),
                        'Content-Type': "application/pdf",
                    },
                });

                Object.defineProperty(response, "url", {
                    value: String(url),
                });

                return response;
            },
        );

        const f = createFixture(t, {
            source: "./example.pdf",
            request: {
                httpHeaders: headers,
                withCredentials: true,
            },
        });

        headers.Authorization = "changed";

        assert.equal(await f.engine.load(), false);
        assert.equal(await f.engine.load(), true);
        assert.equal(requests.length, 2);
        assert.equal(requests[1].url, "https://pdf.example.test/documents/example.pdf");
        assert.equal(requests[1].options.headers.Authorization, "test-token");
        assert.equal(requests[1].options.credentials, "include");
        assert.equal(f.engine.getState().loadedPercent, 100);
        assert.equal(f.errors.length, 1);
        assert.equal(f.errors[0].id, "document-load-failed");
        assert.deepEqual(f.getPixel(), [255, 0, 0, 255]);
        assert.equal(f.workers.length, 1);
    },
);
test(
    "a rendering context failure preserves the previous frame and can be retried",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const context = f.canvas.getContext;

        f.canvas.getContext = function () { return (null); };
        (f.engine.config.page = 2);

        await collectState(f.engine, function (state) { return (state.renderFailed); });
        assert.equal(f.engine.getState().ready, true);
        assert.equal(f.engine.getState().renderedPageNumber, 1);
        assert.equal(f.errors[0].id, "page-render-failed");

        f.canvas.getContext = context;

        assert.deepEqual(f.getPixel(), [255, 0, 0, 255]);
        assert.equal(await f.engine.applyRender(), true);
        assert.equal(f.engine.getState().renderFailed, false);
        assert.deepEqual(f.getPixel(), [0, 0, 255, 255]);
    },
);
test(
    "destroy settles pending text, download and render operations without waiting for their worker responses",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const page = f.setGate("GetPage");
        const data = f.setGate("GetData");
        const text = f.engine.collectPageText(2);
        const download = f.engine.createDownload();

        (f.engine.config.page = 2);
        const render = f.engine.applyRender();

        await Promise.all([page.requested.promise, data.requested.promise]);
        await f.engine.destroy();
        assert.equal(await text, null);
        assert.equal(await download, null);
        assert.equal(await render, false);
        assert.equal(f.workers[0].terminated, true);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "destroying from a ready subscriber suppresses later callbacks and prevents rendering",
    async function (t) {
        const f = createFixture(t);

        f.engine.subscribe(function (state) {
            if (state.ready) {
                void f.engine.destroy();
            }
        });

        const seen = [];

        f.engine.subscribe(function (state) { return (seen.push(state)); });
        assert.equal(await f.engine.load(), false);
        await f.engine.destroy();
        assert.equal(seen.some(function (state) { return (state.ready); }), false);
        assert.equal(f.scratchCanvases.length, 0);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "separate viewers retain independent page state and workers after either one is destroyed",
    async function (t) {
        const first = createFixture(t);
        const second = createFixture(t, {
            page: 2,
        });

        await Promise.all([first.engine.load(), second.engine.load()]);
        await first.engine.destroy();

        (second.engine.config.page = 3);

        await collectState(second.engine, function (state) { return (!state.rendering); });
        assert.equal(first.workers[0].terminated, true);
        assert.equal(second.workers[0].terminated, false);
        assert.deepEqual(second.getPixel(), [0, 255, 0, 255]);
        assert.deepEqual(second.errors, []);
    },
);
test(
    "the pixel allocation cap also holds when an extreme limit rounds a dimension up to one pixel",
    async function (t) {
        const f = createFixture(t, {
            viewport: {
                rendering: {
                    maxCanvasPixels: 1,
                },
            },
        });

        await f.engine.load();
        assert.equal(f.canvas.width, 1);
        assert.equal(f.canvas.height, 1);
        assert.equal(f.engine.getState().width, 200);
        assert.equal(f.engine.getState().height, 300);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "streaming progress supports unknown sizes and destruction aborts the request and cancels its reader",
    async function (t) {
        let signal;
        let cancelled = false;
        const body = new ReadableStream({
            start(controller) { controller.enqueue(createPdfBytes().slice(0, 100)); },

            cancel() { cancelled = true; },
        });

        t.mock.method(
            globalThis,
            "fetch",
            async function (_, options) {
                signal = options.signal;
                return new Response(body);
            },
        );

        const f = createFixture(t, {
            source: "./streaming.pdf",
        });
        const pending = f.engine.load();

        await collectState(f.engine, function (state) { return (state.bytesLoaded === 100); });
        assert.equal(f.engine.getState().loadedPercent, null);
        await f.engine.destroy();
        assert.equal(await pending, false);
        assert.equal(signal.aborted, true);
        assert.equal(cancelled, true);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "HTTP failures abort unread response bodies and never start parsing an error document",
    async function (t) {
        let signal;

        t.mock.method(
            globalThis,
            "fetch",
            async function (_, options) {
                signal = options.signal;
                return new Response("Not found", {
                    status: 404,
                });
            },
        );

        const f = createFixture(t, {
            source: "./missing.pdf",
        });

        assert.equal(await f.engine.load(), false);
        assert.equal(signal.aborted, true);
        assert.equal(f.engine.getState().status, "error");
        assert.match(f.errors[0].metadata.message, /HTTP 404/);
        assert.equal(f.workers[0].messages.some(function (message) { return (message.action === "GetDocRequest"); }), false);
    },
);
test(
    "zoom bounds and normalized rotation provide accurate control availability without duplicate changes",
    async function (t) {
        const f = createFixture(t, {
            viewport: {
                zoom: {
                    min: 0.5,
                    max: 2,
                },
            },
        });

        await f.engine.load();

        (f.engine.config.viewport.zoom.value = 50);

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.getState().zoom, 2);
        assert.equal(f.engine.getState().canZoomIn, false);

        const before = f.events.length;

        assert.equal(f.engine.zoomIn(), false);
        assert.equal(f.events.length, before);

        (f.engine.config.viewport.zoom.value = 0.01);

        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.getState().zoom, 0.5);
        assert.equal(f.engine.getState().canZoomOut, false);
        f.engine.rotateCounterClockwise();
        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(f.engine.getState().rotation, 270);
        assert.throws(function () { return ((f.engine.config.page = 0)); }, /positive integer/);
        assert.throws(function () { return ((f.engine.config.viewport.zoom.value = NaN)); }, /positive finite/);
        assert.throws(function () { return ((f.engine.config.viewport.rotation = 1)); }, /multiple of 90/);
        assert.throws(function () { return ((f.engine.config.viewport.fit = "invalid")); }, /fit/);
        assert.throws(function () { return ((f.engine.config.request.password = null)); }, /string/);
        assert.throws(function () { return (f.engine.subscribe(null)); }, /listener/);
    },
);

for (const kind of ["blob", "buffer"]) {
    test(
        `${kind} sources load through the same document API without transferring caller-owned bytes`,
        async function (t) {
            const bytes = createPdfBytes();
            const source = kind === "blob"
                ? new Blob([bytes], {
                        type: "application/pdf",
                    })
                : bytes.buffer;
            const f = createFixture(t, {
                source: source,
            });

            assert.equal(await f.engine.load(), true);
            assert.equal(bytes.byteLength, 1157);
            assert.deepEqual(f.getPixel(), [255, 0, 0, 255]);
            assert.deepEqual(f.errors, []);
        },
    );
}
