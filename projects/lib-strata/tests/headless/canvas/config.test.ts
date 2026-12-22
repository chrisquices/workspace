import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, addRectangle } from "./helpers.ts";

test(
    "configuration writes apply immediately and retained nested views follow engine changes",
    function (t) {
        const f = createFixture(t);
        const camera = f.engine.config.viewport.camera;

        f.engine.config.tools.activeTool = "draw";
        camera.zoom = 2;
        f.engine.config.shapes.fill = "#ff0000";
        f.engine.config.grid.enabled = true;

        assert.equal(f.engine.getState().tool, "draw");
        assert.equal(f.engine.getState().camera.zoom, 2);
        assert.equal(f.engine.getState().style.fill, "#ff0000");
        assert.equal(f.engine.getState().grid, true);
        f.engine.zoomIn();
        assert.equal(camera.zoom, 2.5);
        f.key("keydown", "v");
        assert.equal(f.engine.config.tools.activeTool, "select");

        const background = f.engine.config.document.background;

        f.engine.config.document.background = "#000000";

        f.engine.applyUndo();
        assert.equal(f.engine.config.document.background, background);
    },
);

test(
    "invalid configuration writes preserve the applied values and document",
    function (t) {
        const f = createFixture(t);
        const camera = {
            ...f.engine.config.viewport.camera,
        };

        assert.throws(function () { f.engine.config.viewport = new Date(); }, /must be an object/);
        assert.throws(function () { f.engine.config.viewport.camera.zoom = -1; }, /camera.zoom/);
        assert.throws(function () { delete f.engine.config.viewport.camera.x; }, /cannot be deleted/);
        assert.throws(
            function () {
                f.engine.config.shapes = {
                    fill: "black",
                    stroke: {
                        width: -1,
                    },
                };
            },
            /strokeWidth/,
        );
        assert.throws(function () { f.engine.config.viewport.zoom.min = 20; }, /zoom.max/);
        assert.throws(function () { f.engine.config.grid.enabled = "yes"; }, /boolean/);
        assert.deepEqual({
            ...f.engine.config.viewport.camera,
        }, camera);
        assert.equal(f.engine.config.shapes.fill, "transparent");
        assert.equal(f.engine.config.viewport.zoom.min, 0.05);
        assert.equal(f.engine.config.grid.enabled, false);
        assert.throws(function () { f.engine.config.unknown = true; }, /Unknown/);
        assert.throws(function () { delete f.engine.config.tools.activeTool; }, /cannot be deleted/);
    },
);

test(
    "nested document array edits commit once, reject malformed changes and own assigned data",
    function (t) {
        const source = createFixture(t);

        addRectangle(source);

        const shape = source.engine.getSerializedDocument().shapes[0];
        const f = createFixture(t);
        const shapes = f.engine.config.document.shapes;

        shapes.push(shape);
        assert.equal(f.events.length, 1);

        shape.x = 999;

        assert.equal(shapes[0].x, 100);

        shapes[0].x = 250;

        assert.equal(f.engine.getShape(shape.id).x, 250);

        const before = f.engine.getSerializedDocument();

        shapes.push({
            ...shape,
            id: shape.id,
        });
        assert.equal(f.errors.at(-1).id, "invalid-document");
        assert.deepEqual(f.engine.getSerializedDocument(), before);

        shapes.length = 0;

        assert.equal(f.engine.getState().shapes.length, 0);
    },
);

test(
    "configuration callbacks can be replaced and consumer failures stay isolated",
    function (t) {
        const f = createFixture(t);
        const changes = [], errors = [];

        t.mock.method(console, "error", function () {});

        f.engine.config.events.onChange = function (state) {
            changes.push(state.tool);

            throw new Error("consumer");
        };
        f.engine.config.events.onError = function (error) { return (errors.push(error)); };
        f.engine.config.tools.activeTool = "draw";
        f.engine.config.document = null;

        assert.deepEqual(changes, ["draw"]);
        assert.equal(f.events.length, 0);
        assert.equal(errors[0].id, "invalid-document");

        f.engine.config.events.onChange = undefined;
        f.engine.config.tools.activeTool = "select";

        assert.deepEqual(changes, ["draw"]);
    },
);

test(
    "runtime limits clamp zoom, resize the viewport and protect retained history",
    function (t) {
        const f = createFixture(t);

        f.engine.config.viewport.camera.zoom = 4;
        f.engine.config.viewport.zoom.max = 2;

        assert.equal(f.engine.config.viewport.camera.zoom, 2);

        f.engine.config.viewport.zoom.min = 2;
        f.engine.config.viewport.camera.zoom = 1;

        assert.equal(f.engine.config.viewport.camera.zoom, 2);

        f.engine.config.viewport.rendering.pixelRatio = 2;

        assert.equal(f.engine.getState().viewport.pixelRatio, 2);
        assert.equal(f.canvas.width, 1600);

        const id = addRectangle(f, {
            text: "retained text",
        });

        addRectangle(f);
        f.engine.setShape(id, {
            x: 200,
        });

        f.engine.config.history.limit = 1;

        assert.equal(f.engine.getState().undoCount, 1);
        assert.throws(function () { f.engine.config.limits.maxShapes = 1; }, /retained/);
        f.engine.removeShapes([id]);
        assert.throws(function () { f.engine.config.limits.maxTextLength = 5; }, /retained/);
        assert.equal(f.engine.config.limits.maxTextLength, 100000);
    },
);

test(
    "obsolete custom configuration is rejected without changing document or history",
    function (t) {
        const f = createFixture(t);

        addRectangle(f);

        const before = f.engine.getState();

        assert.throws(function () { f.engine.config.shapeDefinitions = []; }, /Unknown reactive/);
        assert.deepEqual(f.engine.getState(), before);
    },
);

test(
    "a newer tool write during gesture cancellation supersedes the earlier write",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
        });

        f.pointer("pointerdown", 20, 20);

        let updated = false;

        f.engine.subscribe(function (state) {
            if (!updated && state.interaction === "idle") {
                updated = true;
                f.engine.config.tools.activeTool = "hand";
            }
        });

        f.engine.config.tools.activeTool = "rectangle";

        assert.equal(f.engine.config.tools.activeTool, "hand");
        assert.equal(f.engine.getState().interaction, "idle");
    },
);

test(
    "stale array and getter writes cannot overwrite changes made while preparing an update",
    function (t) {
        const f = createFixture(t);

        addRectangle(f, {
            id: "first",
        });
        addRectangle(f, {
            id: "second",
            x: 300,
        });

        const shapes = f.engine.config.document.shapes;

        assert.throws(
            function () {
                return (shapes.sort(function () {
                    f.engine.config.document.shapes[0].x = 250;
                    return 0;
                }));
            },
            /changed during/,
        );
        assert.equal(f.engine.getShape("first").x, 250);
        assert.throws(
            function () {
                f.engine.config.viewport.camera = {
                    get x() {
                        f.engine.config.viewport.camera.y = 40;
                        return 100;
                    },
                };
            },
            /changed during/,
        );
        assert.equal(f.engine.config.viewport.camera.x, 0);
        assert.equal(f.engine.config.viewport.camera.y, 40);
    },
);

test(
    "document updates wait for a gesture while other settings apply immediately and nested writes accumulate",
    function (t) {
        const source = createFixture(t);

        addRectangle(source, {
            id: "replacement",
        });

        const document = source.engine.getSerializedDocument();
        const f = createFixture(t);

        addRectangle(f, {
            id: "original",
        });
        f.pointer("pointerdown", 150, 140);
        assert.equal(f.engine.getState().interaction, "dragging");

        f.engine.config.document = document;
        f.engine.config.document.shapes[0].x = 500;
        f.engine.config.document.shapes[0].y = 600;
        f.engine.config.viewport.zoom.min = 0.1;
        f.engine.config.viewport.zoom.max = 8;

        assert.equal(f.engine.config.viewport.zoom.min, 0.1);
        assert.equal(f.engine.config.viewport.zoom.max, 8);
        assert.equal(f.engine.getState().shapes[0].id, "original");
        assert.equal(f.engine.config.document.shapes[0].id, "replacement");

        document.shapes[0].x = 999;

        f.pointer("pointerup", 160, 150);
        assert.equal(f.engine.getState().shapes[0].id, "replacement");
        assert.equal(f.engine.getShape("replacement").x, 500);
        assert.equal(f.engine.getShape("replacement").y, 600);
        assert.equal(f.engine.getState().undoCount, 0);
    },
);

test(
    "pending documents are validated immediately and an invalid write preserves the latest valid request",
    function (t) {
        const source = createFixture(t);

        addRectangle(source, {
            id: "replacement",
        });

        const document = source.engine.getSerializedDocument();
        const f = createFixture(t);

        addRectangle(f, {
            id: "original",
        });
        f.pointer("pointerdown", 150, 140);

        f.engine.config.document = document;
        f.engine.config.document = {
            ...document,
            version: 99,
        };

        assert.equal(f.errors.at(-1).id, "invalid-document");
        assert.equal(f.engine.config.document.shapes[0].id, "replacement");
        assert.equal(f.engine.getState().shapes[0].id, "original");
        f.engine.resetInteraction();
        assert.equal(f.engine.getState().shapes[0].id, "replacement");
    },
);

test(
    "pending document replacement waits for transactions and text editing to finish",
    function (t) {
        for (const finish of ["applyTransaction", "resetTransaction", "applyTextChanges", "resetTextEditing"]) {
            const f = createFixture(t);
            const id = f.engine.addShape({
                type: "text",
                text: "Original",
            });
            const document = {
                ...f.engine.getSerializedDocument(),
                shapes: [],
            };

            if (finish.endsWith("Transaction")) {
                f.engine.startTransaction();
            } else {
                f.engine.startTextEditing(id);
            }

            f.engine.config.document = document;

            assert.equal(f.engine.getState().shapes.length, 1);
            f.engine[finish]();
            assert.deepEqual(f.engine.getSerializedDocument(), document);
        }
    },
);

test(
    "pending documents are revalidated when their protection ends",
    function (t) {
        const source = createFixture(t);

        addRectangle(source, {
            id: "first",
        });
        addRectangle(source, {
            id: "second",
        });

        const f = createFixture(t);

        addRectangle(f, {
            id: "original",
        });
        f.engine.startTransaction();

        f.engine.config.document = source.engine.getSerializedDocument();
        f.engine.config.limits.maxShapes = 1;

        f.engine.applyTransaction();
        assert.equal(f.errors.at(-1).id, "invalid-document");
        assert.equal(f.engine.getState().shapes[0].id, "original");
        assert.equal(f.engine.config.document.shapes[0].id, "original");
    },
);

test(
    "destroy discards a pending document without delivering or applying it",
    function (t) {
        const f = createFixture(t);

        addRectangle(f);
        f.engine.startTransaction();

        f.engine.config.document = {
            ...f.engine.getSerializedDocument(),
            shapes: [],
        };

        f.engine.destroy();

        const before = f.engine.getState();
        const events = f.events.length;

        f.engine.applyTransaction();
        assert.deepEqual(f.engine.getState(), before);
        assert.equal(f.engine.config.document.shapes.length, 1);
        assert.equal(f.events.length, events);
    },
);
test(
    "nested partial updates retain sibling settings and reject obsolete or unknown keys",
    function (t) {
        const f = createFixture(t, {
            viewport: {
                camera: {
                    x: 14,
                },
                zoom: {
                    min: 0.2,
                },
            },
            shapes: {
                hover: {
                    fill: "#123456",
                    pulse: {
                        duration: 1600,
                        minOpacity: 0.82,
                    },
                },
            },
        });
        const zoom = f.engine.config.viewport.zoom;
        const hover = f.engine.config.shapes.hover;

        f.engine.config.viewport = {
            zoom: {
                max: 8,
            },
            pan: {
                enabled: false,
            },
        };
        f.engine.config.shapes = {
            hover: {
                pulse: {
                    minOpacity: 1,
                },
            },
            stroke: {
                width: 5,
            },
        };

        assert.equal(zoom.min, 0.2);
        assert.equal(zoom.max, 8);
        assert.equal(f.engine.config.viewport.camera.x, 14);
        assert.equal(hover.fill, "#123456");
        assert.equal(hover.pulse.minOpacity, 1);
        assert.equal(f.engine.config.shapes.stroke.color, "#1f2937");
        assert.throws(function () { f.engine.config.viewport.zoom.extra = 1; }, /unknown config property/);
        assert.throws(function () { delete f.engine.config.viewport.zoom.enabled; }, /cannot be deleted/);
        assert.throws(function () { f.engine.config.tools.select = null; }, /must be an object/);
        assert.throws(function () { f.engine.config.camera = {}; }, /Unknown reactive/);
        assert.throws(
            function () {
                return (createFixture(t, {
                    gridEnabled: true,
                }));
            },
            /unknown config property/,
        );
        assert.throws(
            function () {
                return (createFixture(t, {
                    snapping: {
                        enabled: true,
                    },
                }));
            },
            /unknown config property/,
        );

        delete hover.fill;

        assert.equal(hover.fill, undefined);
    },
);

test(
    "disabled or invalid initial tools fall back to enabled Select or no tool",
    function (t) {
        for (const activeTool of ["draw", "invalid"]) {
            const selectable = createFixture(t, {
                tools: {
                    activeTool: activeTool,
                    draw: {
                        enabled: false,
                    },
                },
            });

            assert.equal(selectable.engine.config.tools.activeTool, "select");

            const disabled = createFixture(t, {
                tools: {
                    activeTool: activeTool,
                    select: {
                        enabled: false,
                    },
                    draw: {
                        enabled: false,
                    },
                },
            });

            assert.equal(disabled.engine.getState().tool, null);
            assert.equal(disabled.engine.config.tools.activeTool, null);
        }
    },
);

test(
    "tool flags block API and shortcut activation without blocking existing shape editing",
    function (t) {
        const f = createFixture(t, {
            tools: {
                rectangle: {
                    enabled: false,
                },
            },
        });
        const id = addRectangle(f);

        f.engine.config.tools.activeTool = "rectangle";

        f.key("keydown", "r");
        assert.equal(f.engine.getState().tool, "select");
        f.pointer("pointerdown", 120, 120);
        f.pointer("pointermove", 170, 170);
        f.pointer("pointerup", 170, 170);
        assert.equal(f.engine.getShape(id).x, 150);
        assert.equal(f.engine.getState().config.tools.rectangle.enabled, false);
    },
);

test(
    "disabling an active tool or enabling readOnly cancels only uncommitted line work",
    function (t) {
        for (const readOnly of [false, true]) {
            const f = createFixture(t, {
                tools: {
                    activeTool: "line",
                },
            });

            f.pointer("pointerdown", 20, 20);
            f.pointer("pointerup", 20, 20);
            f.pointer("pointerdown", 100, 20);
            f.pointer("pointerup", 100, 20);
            assert.equal(f.engine.getState().shapes.length, 1);
            assert.notEqual(f.engine.getState().lineDraft, null);

            const document = f.engine.getSerializedDocument();

            if (readOnly) {
                f.engine.config.readOnly = true;
            } else {
                f.engine.config.tools.line.enabled = false;
            }

            assert.equal(f.engine.getState().tool, "select");
            assert.equal(f.engine.getState().lineDraft, null);
            assert.deepEqual(f.engine.getSerializedDocument(), document);
            assert.equal(f.engine.getState().undoCount, 1);
        }
    },
);

test(
    "no active tool blocks document gestures and editing shortcuts but leaves navigation available",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
                select: {
                    enabled: false,
                },
            },
        });

        f.pointer("pointerdown", 20, 20);
        f.pointer("pointermove", 50, 50);

        f.engine.config.tools.draw.enabled = false;

        assert.equal(f.engine.getState().tool, null);
        assert.equal(f.engine.getState().shapes.length, 0);

        const id = addRectangle(f);

        f.engine.setSelection([id]);
        f.key("keydown", "Delete");
        f.pointer("pointerdown", 120, 120);
        f.pointer("pointerup", 170, 170);
        assert.equal(f.engine.getShape(id).x, 100);
        f.key("keydown", "+");
        assert.equal(f.engine.getState().camera.zoom, 1.25);
        f.pointer("pointerdown", 100, 100, {
            button: 1,
        });
        f.pointer("pointerup", 130, 140, {
            button: 1,
        });
        assert.equal(f.engine.getState().camera.x, -70);
    },
);

test(
    "disabled history discards both stacks while edits and transactions continue",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        f.engine.setShape(id, {
            x: 200,
        });
        f.engine.applyUndo();

        f.engine.config.history.enabled = false;

        assert.equal(f.engine.getState().undoCount, 0);
        assert.equal(f.engine.getState().redoCount, 0);
        assert.equal(f.engine.applyUndo(), false);
        assert.equal(f.engine.applyRedo(), false);
        f.engine.startTransaction();
        f.engine.setShape(id, {
            x: 300,
        });
        f.engine.applyTransaction();
        assert.equal(f.engine.getShape(id).x, 300);
        assert.equal(f.engine.getState().undoCount, 0);

        f.engine.config.history.enabled = true;

        assert.equal(f.engine.applyUndo(), false);
        f.engine.setShape(id, {
            x: 400,
        });
        assert.equal(f.engine.applyUndo(), true);
        assert.equal(f.engine.getShape(id).x, 300);
    },
);

test(
    "measurements default to hidden metric calculations and visibility changes retain calibration",
    function (t) {
        const f = createFixture(t);

        assert.equal(f.engine.config.measurements.enabled, false);
        assert.deepEqual(f.engine.measureDistance({
            x: 0,
            y: 0,
        }, {
            x: 20,
            y: 0,
        }), {
            value: 1,
            unit: "m",
            text: "1 m",
        });

        f.engine.config.measurements = {
            enabled: true,
            unitsPerGridSpace: 0.25,
            connector: "#123456",
        };
        f.engine.config.measurements = {
            enabled: false,
        };

        assert.equal(f.engine.config.measurements.unitsPerGridSpace, 0.25);
        assert.equal(f.engine.config.measurements.connector, "#123456");
        assert.deepEqual(f.engine.measureDistance({
            x: 0,
            y: 0,
        }, {
            x: 40,
            y: 0,
        }, "m"), {
            value: 0.5,
            unit: "m",
            text: "0.5 m",
        });
        assert.throws(function () { f.engine.config.measurements.system = "imperial"; }, /units.*system/);

        f.engine.config.measurements = {
            system: "imperial",
            baseUnit: "ft",
            display: "ft",
        };

        assert.equal(f.engine.formatMeasurement(2).text, "2 ft");
    },
);

test(
    "nested shape defaults affect future shapes without rewriting saved styles or history",
    function (t) {
        const f = createFixture(t);
        const original = f.engine.addShape({
            type: "text",
            text: "Before",
        });

        f.engine.config.shapes = {
            stroke: {
                color: "#123456",
                width: 4,
                dash: "dotted",
            },
            fill: "#abcdef",
            text: {
                fontFamily: "monospace",
                fontSize: 18,
                fontWeight: "bold",
                align: "right",
                lineHeight: 1.5,
            },
        };
        const next = f.engine.addShape({
            type: "text",
            text: "After",
        });

        assert.equal(f.engine.getShape(original).style.fontSize, 24);
        assert.deepEqual(f.engine.getShape(next).style, {
            stroke: "#123456",
            strokeWidth: 4,
            dash: "dotted",
            fill: "#abcdef",
            fontFamily: "monospace",
            fontSize: 18,
            fontWeight: "bold",
            textAlign: "right",
            lineHeight: 1.5,
            textColor: "#1f2937",
        });
        assert.equal(f.engine.getState().undoCount, 2);
    },
);

test(
    "history re-enabled during an older transaction does not resurrect its undo entry",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        f.engine.startTransaction();
        f.engine.setShape(id, {
            x: 200,
        });

        f.engine.config.history.enabled = false;

        f.engine.setShape(id, {
            x: 300,
        });

        f.engine.config.history.enabled = true;

        f.engine.applyTransaction();
        assert.equal(f.engine.getShape(id).x, 300);
        assert.equal(f.engine.getState().undoCount, 0);
        f.engine.setShape(id, {
            x: 400,
        });
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(id).x, 300);
    },
);

test(
    "disabling tools cancels native text and vertex drafts without changing saved shapes",
    function (t) {
        for (const editing of ["text", "vertex"]) {
            const f = createFixture(t);
            const id = editing === "text"
                ? f.engine.addShape({
                        type: "text",
                        text: "Original",
                    })
                : addRectangle(f);
            const before = f.engine.getSerializedDocument();

            if (editing === "text") {
                f.engine.startTextEditing(id);

                f.editors[0].value = "Draft";

                f.dispatch(f.editors[0], "input");
            } else {
                f.engine.startVertexEditing(id);
                f.engine.addPolygonVertex(id, 0);
            }

            f.events.length = 0;
            f.engine.config.tools.select.enabled = false;

            assert.ok(f.events.every(function (state) { return (state.tool === null); }));
            assert.equal(f.engine.getState().tool, null);
            assert.equal(f.engine.getState().editingId, null);
            assert.equal(f.engine.getState().vertexEditingId, null);
            assert.deepEqual(f.engine.getSerializedDocument(), before);
            assert.equal(f.engine.getState().undoCount, 1);
        }
    },
);

test(
    "a tools update can disable the old tool and explicitly activate another enabled tool",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
        });

        f.pointer("pointerdown", 20, 20);
        f.pointer("pointermove", 40, 40);

        f.engine.config.tools = {
            activeTool: "hand",
            draw: {
                enabled: false,
            },
        };

        assert.equal(f.engine.getState().tool, "hand");
        assert.equal(f.engine.getState().shapes.length, 0);
        assert.equal(f.engine.getState().interaction, "idle");
    },
);

test(
    "a camera assignment accompanying navigation disable remains a programmatic change",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "hand",
            },
        });

        f.pointer("pointerdown", 20, 20);
        f.pointer("pointermove", 40, 40);

        f.engine.config.viewport = {
            camera: {
                x: 500,
                y: 600,
            },
            pan: {
                enabled: false,
            },
        };

        assert.equal(f.engine.getState().interaction, "idle");
        assert.deepEqual(f.engine.getState().camera, {
            x: 500,
            y: 600,
            zoom: 1,
        });
    },
);
