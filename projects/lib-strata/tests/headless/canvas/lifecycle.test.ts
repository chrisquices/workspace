import assert from "node:assert/strict";
import { test } from "node:test";
import { createCanvas } from "workspace-packages/ui-engines/canvas";
import { createFixture, addRectangle } from "./helpers.ts";

test(
    "a document loaded into a collapsed canvas stays silent until the first real change",
    function (t) {
        const source = createFixture(t);
        const id = addRectangle(source);
        const document = source.engine.getSerializedDocument();
        const f = createFixture(t, {
            document: document,
        }, {
            width: 0,
            height: 0,
        });

        f.dispatch(f.canvas, "blur");
        f.engine.setShape(id, {
            x: 100,
        });

        assert.equal(f.events.length, 0);
        assert.deepEqual(f.engine.getSerializedDocument(), document);

        f.engine.setShape(id, {
            x: 200,
        });

        assert.equal(f.events.length, 1);
        assert.equal(f.events[0].shapes[0].x, 200);
        assert.equal(f.events[0].undoCount, 1);
    },
);

test(
    "failed viewport setup releases registered listeners and restores the host element",
    function (t) {
        const f = createFixture(t);

        f.engine.destroy();

        let disconnected = 0;

        f.window.ResizeObserver = function () {
            return {
                observe() { throw new Error("observer unavailable"); },

                disconnect() { disconnected++; },
            };
        };

        assert.throws(
            function () {
                return (createCanvas({
                    element: f.canvas,
                    config: {},
                }));
            },
            /observer unavailable/,
        );

        assert.equal(disconnected, 1);
        assert.ok(f.registrations.every(function (entry) { return (entry.removed); }));
        assert.ok(f.editors.every(function (editor) { return (editor.removed); }));
        assert.equal(f.canvas.style.touchAction, "");
        assert.equal(f.canvas.getAttribute("tabindex"), null);
        assert.equal(f.canvas.width, 300);
        assert.equal(f.canvas.height, 150);
        assert.equal(f.frames.size, 0);
    },
);

test(
    "configuration errors occur before listeners and DOM resources are registered",
    function (t) {
        const f = createFixture(t);

        f.engine.destroy();

        const count = f.registrations.length, editors = f.editors.length;
        const invalid = [
            null,
            {
                viewport: {
                    zoom: {
                        min: 0,
                    },
                },
            },
            {
                viewport: {
                    zoom: {
                        min: 3,
                        max: 2,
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
                history: {
                    limit: 0.5,
                },
            },
            {
                limits: {
                    maxPointsPerShape: 1,
                },
            },
            {
                viewport: {
                    wheel: {
                        mode: "scroll",
                    },
                },
            },
            {
                grid: {
                    enabled: "yes",
                },
            },
            {
                events: {
                    onChange: 3,
                },
            },
            {
                style: null,
            },
            {
                shapes: {
                    text: {
                        fontSize: -1,
                    },
                },
            },
            {
                shapeDefinitions: [
                    {
                        type: "draw",

                        render() {},
                    },
                ],
            },
            {
                viewport: {
                    camera: {
                        zoom: NaN,
                    },
                },
            },
        ];

        for (const config of invalid) assert.throws(
            function () {
                return (createCanvas({
                    element: f.canvas,
                    config: config,
                }));
            },
            TypeError,
        );

        assert.equal(f.registrations.length, count);
        assert.equal(f.editors.length, editors);
        assert.throws(
            function () {
                return (createCanvas({
                    element: {},
                    config: {},
                }));
            },
            /canvas element/,
        );
    },
);

test(
    "malformed shape fields fail loudly and undefined optional style fields retain defaults",
    function (t) {
        const f = createFixture(t);

        for (const changes of [
            {
                x: null,
            },
            {
                visible: null,
            },
            {
                style: null,
            },
            {
                bindings: null,
            },
            {
                points: null,
            },
            {
                opacity: 2,
            },
            {
                rotation: Infinity,
            },
            {
                groupId: 3,
            },
            {
                style: {
                    strokeWidth: -1,
                },
            },
            {
                style: {
                    unknown: true,
                },
            },
        ]) {
            assert.throws(function () { return (addRectangle(f, changes)); }, /createCanvas:/);
        }

        assert.equal(f.engine.getState().shapes.length, 0);

        const id = addRectangle(f, {
            style: {
                strokeWidth: undefined,
            },
        });

        assert.equal(f.engine.getShape(id).style.strokeWidth, 2);
        f.engine.setShape(id, {
            style: {
                stroke: undefined,
            },
        });
        assert.equal(f.engine.getShape(id).style.stroke, "#1f2937");

        const document = f.engine.getSerializedDocument();

        delete document.shapes[0].style.fontSize;
        const beforeLoad = f.engine.getState();

        f.engine.config.document = document;

        assert.deepEqual(f.engine.getState(), beforeLoad);
    },
);

test(
    "subscribers own snapshots, duplicate subscriptions share identity and no-op changes are silent",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);
        let firstCount = 0;

        const first = function (state) {
            firstCount++;

            assert.equal(Reflect.set(state.shapes[0], "x", 999), false);
            state.selectedIds.push("not-real");

            state.camera.x = 999;
        };

        const unsubscribe = f.engine.subscribe(first);

        assert.equal(f.engine.subscribe(first), unsubscribe);

        const received = [];

        f.engine.subscribe(function (state) { return (received.push(state)); });
        f.engine.setShape(id, {
            x: 200,
        });
        assert.equal(received[0].shapes[0].x, 200);
        assert.deepEqual(received[0].selectedIds, []);
        assert.equal(received[0].camera.x, 0);
        f.engine.setShape(id, {
            x: 200,
        });
        assert.equal(firstCount, 1);
        unsubscribe();
        f.engine.setShape(id, {
            x: 300,
        });
        assert.equal(firstCount, 1);
    },
);

test(
    "reentrant changes supersede stale deliveries and throwing consumers do not starve listeners",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        t.mock.method(console, "error", function () {});
        f.engine.subscribe(function (state) {
            if (state.shapes[0].x === 200) {
                f.engine.setShape(id, {
                    x: 300,
                });
            }
        });
        f.engine.subscribe(function () { throw new Error("consumer"); });

        const seen = [];

        f.engine.subscribe(function (state) { return (seen.push(state.shapes[0].x)); });
        f.engine.setShape(id, {
            x: 200,
        });
        assert.deepEqual(seen, [300]);
        assert.equal(f.engine.getShape(id).x, 300);
    },
);

test(
    "destroy during state delivery prevents later listeners and releases all instance resources",
    function (t) {
        const f = createFixture(t);
        let late = 0;

        f.engine.subscribe(function () { return (f.engine.destroy()); });
        f.engine.subscribe(function () { return (late++); });
        addRectangle(f);
        assert.equal(late, 0);
        assert.ok(f.registrations.every(function (entry) { return (entry.removed); }));
        assert.equal(f.getObserverDisconnected(), true);
        assert.equal(f.editors[0].removed, true);
        assert.equal(f.canvas.getAttribute("tabindex"), null);
        assert.equal(f.canvas.style.touchAction, "");
        assert.equal(f.canvas.width, 300);
        assert.equal(f.canvas.height, 150);
        assert.equal(f.frames.size, 0);
    },
);

test(
    "retained events and public writes are inert after teardown while owned snapshots remain readable",
    async function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);
        const move = f.registrations.find(function (entry) { return (entry.type === "pointermove"); }).listener;

        f.engine.destroy();

        const before = f.engine.getState();

        assert.equal(f.engine.addShape(null), false);
        assert.equal(f.engine.setShape(id, {
            x: 10,
        }), false);
        assert.equal(f.engine.setSelection([id]), false);

        f.engine.config.tools.activeTool = "draw";
        f.engine.config.viewport.camera = {
            zoom: 2,
        };
        const beforeLoad = f.engine.getState();

        f.engine.config.document = null;

        assert.deepEqual(f.engine.getState(), beforeLoad);
        assert.equal(f.engine.applyRender(), false);
        assert.equal(await f.engine.createImageExport(), null);
        move({
            clientX: 100,
            clientY: 100,
            pointerId: 1,
        });
        f.engine.destroy();
        assert.deepEqual(f.engine.getState(), before);

        const read = f.engine.getShape(id);

        read.x = 123;

        assert.equal(f.engine.getShape(id).x, 100);
    },
);

test(
    "engine instances use their owning documents and remain independent",
    function (t) {
        const a = createFixture(t), b = createFixture(t);

        a.engine.config.tools.activeTool = "draw";

        a.pointer("pointerdown", 10, 10);
        a.pointer("pointerup", 30, 40);
        assert.equal(a.engine.getState().shapes.length, 1);
        assert.equal(b.engine.getState().shapes.length, 0);
        a.engine.destroy();

        const id = addRectangle(b);

        assert.equal(b.engine.getShape(id).x, 100);
        assert.ok(b.registrations.every(function (entry) { return (!entry.removed); }));
    },
);

test(
    "external document mutations cannot replace an in-progress gesture",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
        });

        f.pointer("pointerdown", 20, 20);

        const id = f.engine.getState().shapes[0].id;

        assert.equal(f.engine.setShape(id, {
            x: 100,
        }), false);
        assert.equal(f.engine.removeShapes([id]), false);
        assert.equal(f.engine.addShape({
            type: "rectangle",
        }), false);

        const beforeLoad = f.engine.getState();

        f.engine.config.document = f.engine.getSerializedDocument();

        assert.deepEqual(f.engine.getState(), beforeLoad);
        f.pointer("pointerup", 50, 50);
        assert.equal(f.engine.getShape(id).x, 20);
    },
);

test(
    "reentrant cancellation during pointer-up cannot commit a cancelled document",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
        });

        f.pointer("pointerdown", 20, 20);
        f.engine.subscribe(function (state) {
            if (state.shapes[0]?.points.length === 2) {
                f.engine.resetInteraction();
            }
        });
        f.pointer("pointerup", 80, 80);
        assert.equal(f.engine.getState().shapes.length, 0);
        assert.equal(f.engine.isUndoAvailable(), false);
        assert.equal(f.engine.getState().interaction, "idle");
    },
);

test(
    "error callback failures are isolated and cannot leave a partial configuration update",
    function (t) {
        t.mock.method(console, "error", function () {});

        const f = createFixture(t);

        addRectangle(f);

        f.engine.config.events.onError = function () { throw new Error("consumer"); };
        const before = f.engine.getSerializedDocument();

        f.engine.config.document = null;

        assert.deepEqual(f.engine.getSerializedDocument(), before);
        assert.equal(f.engine.applyRender(), true);
    },
);

test(
    "pointer cancellation and window blur restore an unfinished edit",
    function (t) {
        const f = createFixture(t, {
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });
        const id = addRectangle(f);

        f.pointer("pointerdown", 150, 140);
        f.pointer("pointermove", 250, 200);
        f.dispatch(f.window, "blur");
        assert.equal(f.engine.getShape(id).x, 100);
        assert.equal(f.engine.getState().interaction, "idle");
        assert.equal(f.engine.getState().inTransaction, false);
    },
);

test(
    "destruction from a shape callback prevents further selection or resources",
    function (t) {
        const f = createFixture(t);

        addRectangle(f);

        f.engine.config.events.onShapeDoubleClick = function () { f.engine.destroy(); };

        f.dispatch(f.canvas, "dblclick", {
            clientX: 130,
            clientY: 140,
            button: 0,
        });

        const count = f.canvases.length;

        assert.deepEqual(f.engine.getShapesInBounds({
            x: -1e6,
            y: -1e6,
            width: 2e6,
            height: 2e6,
        }), []);
        assert.equal(f.engine.getShapeAtPoint(110, 110, 1000), null);
        assert.equal(f.canvases.length, count);
        assert.ok(f.registrations.every(function (entry) { return (entry.removed); }));
    },
);

for (const cancellation of ["pointercancel", "blur"]) {
    test(
        `cancelling the remaining finger through ${cancellation} releases its tracked pointer`,
        function (t) {
            const f = createFixture(t, {
                viewport: {
                    pan: {
                        dragPan: {
                            enabled: false,
                        },
                    },
                },
                tools: {
                    activeTool: "draw",
                },
            });

            f.pointer("pointerdown", 100, 100, {
                pointerId: 1,
                pointerType: "touch",
            });
            f.pointer("pointerdown", 200, 100, {
                pointerId: 2,
                pointerType: "touch",
            });
            f.pointer("pointerup", 200, 100, {
                pointerId: 2,
                pointerType: "touch",
            });

            if (cancellation === "pointercancel") {
                f.pointer("pointercancel", 100, 100, {
                    pointerId: 1,
                    pointerType: "touch",
                });
            } else {
                f.dispatch(f.window, "blur");
            }

            f.pointer("pointerdown", 300, 300, {
                pointerId: 3,
                pointerType: "touch",
            });
            assert.equal(f.engine.getState().interaction, "drawing");
            f.pointer("pointerup", 350, 350, {
                pointerId: 3,
                pointerType: "touch",
            });
            assert.equal(f.engine.getState().shapes.length, 1);
        },
    );
}

for (const phase of ["draft", "commit"]) {
    test(
        `destroying from an arrow ${phase} notification leaves retained state stable`,
        function (t) {
            const f = createFixture(t);

            f.engine.config.tools.activeTool = "arrow";
            let snapshot;

            f.engine.subscribe(function (state) {
                if (phase === "draft" ? state.arrowDraft !== null : state.shapes.length > 0) {
                    f.engine.destroy();

                    snapshot = f.engine.getState();
                }
            });
            f.pointer("pointerdown", 100, 100);
            f.pointer("pointerup", 100, 100);

            if (phase === "commit") {
                f.pointer("pointerdown", 300, 100);
                f.pointer("pointerup", 300, 100);
            }

            assert.deepEqual(f.engine.getState(), snapshot);
            assert.ok(f.registrations.every(function (entry) { return (entry.removed); }));
        },
    );
}

test(
    "destruction from a hover notification prevents further hover-state mutations",
    function (t) {
        const f = createFixture(t);
        const target = addRectangle(f, {
            x: 300,
        });
        let snapshot;

        f.engine.subscribe(function (state) {
            if (state.hoveredId === target) {
                f.engine.destroy();

                snapshot = f.engine.getState();
            }
        });

        const hover = f.registrations.find(function (entry) { return (entry.target === f.document && entry.type === "pointermove"); }).listener;

        hover({
            target: f.canvas,
            clientX: 330,
            clientY: 140,
            pointerId: 1,
        });
        f.dispatch(f.document, "pointermove", {
            clientX: 0,
            clientY: 0,
            pointerId: 1,
        });
        assert.deepEqual(f.engine.getState(), snapshot);
        assert.ok(f.registrations.every(function (entry) { return (entry.removed); }));
    },
);

test(
    "grid rounding at document limits cannot strand shape creation",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "rectangle",
            },
            grid: {
                enabled: true,
                size: 6,
            },
            viewport: {
                camera: {
                    x: -1e12,
                },
            },
        });

        f.pointer("pointerdown", 0, 100);
        f.pointer("pointerup", 0, 100);
        assert.equal(f.engine.getState().interaction, "idle");
        assert.equal(f.engine.getState().inTransaction, false);
        assert.equal(f.engine.getState().shapes.length, 0);
        assert.equal(f.errors.at(-1).id, "geometry-limit");
    },
);

test(
    "an out-of-range arrow endpoint cannot commit its draft or create history",
    function (t) {
        const f = createFixture(t, {
            viewport: {
                camera: {
                    x: -1e12,
                },
            },
            tools: {
                activeTool: "arrow",
            },
        });

        f.pointer("pointerdown", 0, 100);
        f.pointer("pointerup", 0, 100);
        f.pointer("pointerdown", 1000, 150);
        f.pointer("pointerup", 1000, 150);
        assert.equal(f.errors.at(-1).id, "geometry-limit");
        assert.equal(f.engine.getState().shapes.length, 0);
        assert.equal(f.engine.getState().undoCount, 0);
        f.engine.resetInteraction();
        assert.equal(f.engine.getState().interaction, "idle");
    },
);

test(
    "text input is optional when a document body is unavailable",
    function (t) {
        const f = createFixture(t, {}, {
            body: false,
        });
        const id = f.engine.addShape({
            type: "text",
            text: "Readonly canvas text",
        });

        assert.equal(f.engine.startTextEditing(id), false);
        assert.equal(f.errors.at(-1).id, "text-editing-unavailable");
        assert.equal(f.engine.getState().inTransaction, false);
        assert.equal(f.engine.applyRender(), true);
    },
);

test(
    "clipboard events copy rich shape data and paste plain text without HTML interpretation",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        f.engine.setSelection([id]);

        const values = new Map();
        const clipboardData = {
            setData(type, value) { values.set(type, value); },

            getData(type) { return values.get(type) ?? ""; },
        };

        assert.equal(f.dispatch(f.canvas, "copy", {
            clipboardData: clipboardData,
        }).defaultPrevented, true);
        assert.equal(f.dispatch(f.canvas, "paste", {
            clipboardData: clipboardData,
        }).defaultPrevented, true);
        assert.equal(f.engine.getState().shapes.length, 2);
        values.clear();
        values.set("text/plain", "<script>alert(1)</script>");
        f.dispatch(f.canvas, "paste", {
            clipboardData: clipboardData,
        });

        const text = f.engine
            .getState().shapes
            .at(-1);

        assert.equal(text.type, "text");
        assert.equal(text.text, "<script>alert(1)</script>");
    },
);

test(
    "panning a large document reuses immutable snapshots without serializing the document",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "hand",
            },
        });

        f.engine.addShapes(Array.from(
            {
                length: 2000,
            },
            function (_, index) {
                return (({
                    type: "rectangle",
                    x: 10000 + index * 30,
                    y: 10000,
                    width: 20,
                    height: 20,
                }));
            },
        ));

        const original = f.events.at(-1).shapes;
        const stringify = JSON.stringify;
        let documentCopies = 0;
        const spy = t.mock.method(
            JSON,
            "stringify",
            function (value, ...rest) {
                if (value?.shapes || Array.isArray(value) && value[0]?.type === "rectangle") {
                    documentCopies++;
                }

                return stringify(value, ...rest);
            },
        );

        f.events.length = 0;

        f.pointer("pointerdown", 0, 0);

        for (let position = 1; position <= 10; position++) f.pointer("pointermove", position, position);

        f.pointer("pointerup", 10, 10);
        spy.mock.restore();

        assert.equal(documentCopies, 0);
        assert.ok(f.events.length > 0);

        for (const state of f.events) assert.equal(state.shapes, original);

        assert.equal(Object.isFrozen(original), true);
        assert.equal(Reflect.set(original[0].style, "stroke", "red"), false);

        const read = f.engine.getState();

        read.shapes[0].x = -100;

        assert.equal(f.engine.getShape(original[0].id).x, 10000);
        assert.deepEqual(read.camera, {
            x: 10,
            y: 10,
            zoom: 1,
        });
    },
);

test(
    "document snapshots reuse unchanged shapes and invalidate through history and loading",
    function (t) {
        const f = createFixture(t);
        const a = addRectangle(f), b = addRectangle(f, {
            x: 300,
        });

        f.engine.setSelection([a]);

        const before = f.events.at(-1);

        f.engine.setShape(a, {
            x: 200,
        });

        const changed = f.events.at(-1);

        assert.notEqual(changed.shapes[0], before.shapes[0]);
        assert.equal(changed.shapes[1], before.shapes[1]);
        assert.equal(changed.selectionBounds.x, 200);
        assert.equal(changed.documentBounds.x, 200);
        f.engine.applyUndo();
        assert.equal(f.events.at(-1).shapes[0], before.shapes[0]);
        assert.equal(f.events.at(-1).selectionBounds.x, 100);
        f.engine.applyRedo();
        assert.equal(f.events.at(-1).shapes[0], changed.shapes[0]);

        f.engine.config.document = {
            ...f.engine.getSerializedDocument(),
            shapes: [],
        };

        assert.deepEqual(f.events.at(-1).shapes, []);
        assert.equal(f.events.at(-1).documentBounds, null);
        assert.equal(f.events.at(-1).selectionBounds, null);
        assert.equal(before.shapes[1].id, b);
    },
);

test(
    "text blur commits without requesting focus and explicit completion returns to the canvas",
    function (t) {
        const f = createFixture(t);
        const id = f.engine.addShape({
            type: "text",
            text: "Before",
        });

        f.engine.clearHistory();
        f.engine.startTextEditing(id);

        f.editors[0].value = "After";
        const focus = t.mock.method(f.canvas, "focus");
        const input = f.document.createElement("input");

        input.focus();

        assert.equal(f.document.activeElement, input);
        assert.equal(focus.mock.callCount(), 0);
        assert.equal(f.engine.getShape(id).text, "After");
        assert.equal(f.engine.getState().editingId, null);
        assert.equal(f.engine.getState().undoCount, 1);
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(id).text, "Before");
        f.engine.startTextEditing(id);
        f.dispatch(f.editors[0], "keydown", {
            key: "Enter",
            ctrlKey: true,
        });
        assert.equal(focus.mock.callCount(), 1);
        assert.equal(f.document.activeElement, f.canvas);
    },
);


test(
    "notifications and getState expose consistent independently owned nested config snapshots",
    function (t) {
        const f = createFixture(t);

        addRectangle(f);

        const notification = f.events.at(-1);

        assert.deepEqual(notification, f.engine.getState());

        notification.config.viewport.camera.x = 500;
        notification.config.tools.select.enabled = false;
        notification.measurement.enabled = true;

        assert.equal(f.engine.config.viewport.camera.x, 0);
        assert.equal(f.engine.config.tools.select.enabled, true);
        assert.equal(f.engine.config.measurements.enabled, false);

        f.engine.config.shapes.hover.fill = "#ff0000";

        assert.deepEqual(f.events.at(-1), f.engine.getState());

        f.engine.config.shapes.hover.fill = undefined;

        assert.deepEqual(f.events.at(-1), f.engine.getState());
    },
);
