import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, addRectangle, validatePoint } from "./helpers.ts";

test(
    "canvas starts with a readable empty document and silent subscriptions",
    function (t) {
        const f = createFixture(t);
        const state = f.engine.getState();

        assert.equal(state.shapes.length, 0);
        assert.deepEqual(state.camera, {
            x: 0,
            y: 0,
            zoom: 1,
        });
        assert.deepEqual(state.viewport, {
            width: 800,
            height: 600,
            pixelRatio: 1,
        });
        assert.equal(state.canUndo, false);
        assert.equal(f.events.length, 0);

        f.engine.config.viewport.camera = {
            x: 0,
        };
        f.engine.config.shapes.stroke = {
            width: 2,
        };
        f.engine.config.grid.enabled = false;

        assert.equal(f.events.length, 0);
    },
);

test(
    "shape creation and updates own their data and reject a malformed batch atomically",
    function (t) {
        const f = createFixture(t);
        const data = {
            tags: ["original"],
        };
        const id = addRectangle(f, {
            data: data,
        });

        data.tags[0] = "mutated";
        const read = f.engine.getShape(id);

        read.style.fill = "black";

        read.data.tags.push("mutated");
        assert.equal(f.engine.getShape(id).style.fill, "#ef4444");
        assert.deepEqual(f.engine.getShape(id).data, {
            tags: ["original"],
        });

        const before = f.engine.getSerializedDocument();

        assert.throws(
            function () {
                return (f.engine.setShapes([
                    {
                        id: id,
                        changes: {
                            x: 200,
                        },
                    },
                    {
                        id: id,
                        changes: {
                            height: -1,
                        },
                    },
                ]));
            },
            /height/,
        );
        assert.deepEqual(f.engine.getSerializedDocument(), before);
        assert.throws(
            function () {
                return (f.engine.addShapes([
                    {
                        type: "ellipse",
                        id: "duplicate",
                    },
                    {
                        type: "rectangle",
                        id: "duplicate",
                    },
                ]));
            },
            /unique/,
        );
        assert.deepEqual(f.engine.getSerializedDocument(), before);
        assert.equal(f.engine.getState().undoCount, 1);
    },
);

test(
    "undo and redo track document edits while preserving viewport and tool settings",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        f.engine.setShape(id, {
            x: 250,
        });

        f.engine.config.viewport.camera = {
            x: 21,
            y: 32,
            zoom: 2,
        };
        f.engine.config.tools.activeTool = "draw";

        assert.equal(f.engine.applyUndo(), true);
        assert.equal(f.engine.getShape(id).x, 100);
        assert.deepEqual(f.engine.getState().camera, {
            x: 21,
            y: 32,
            zoom: 2,
        });
        assert.equal(f.engine.getState().tool, "draw");
        assert.equal(f.engine.applyRedo(), true);
        assert.equal(f.engine.getShape(id).x, 250);
        f.engine.applyUndo();
        f.engine.setShape(id, {
            y: 250,
        });
        assert.equal(f.engine.isRedoAvailable(), false);
    },
);

test(
    "transactions group edits, cancel exactly, preserve redo and enforce the history limit",
    function (t) {
        const f = createFixture(t, {
            history: {
                limit: 2,
            },
        });
        const id = addRectangle(f);

        f.engine.clearHistory();
        f.engine.startTransaction();
        f.engine.setShape(id, {
            x: 300,
        });
        f.engine.setShape(id, {
            opacity: 0.25,
        });
        assert.equal(f.engine.applyUndo(), false);
        assert.equal(f.engine.startTransaction(), false);
        f.engine.applyTransaction();
        assert.equal(f.engine.getState().undoCount, 1);
        f.engine.applyUndo();

        const before = f.engine.getSerializedDocument();

        f.engine.startTransaction();
        f.engine.removeShapes([id]);
        addRectangle(f, {
            x: 400,
        });
        f.engine.resetTransaction();
        assert.deepEqual(f.engine.getSerializedDocument(), before);
        assert.equal(f.engine.isRedoAvailable(), true);
        f.engine.startTransaction();
        f.engine.applyTransaction();
        assert.equal(f.engine.isRedoAvailable(), true);
        f.engine.applyRedo();
        f.engine.setShape(id, {
            x: 1,
        });
        f.engine.setShape(id, {
            x: 2,
        });
        assert.equal(f.engine.getState().undoCount, 2);
    },
);

test(
    "undefined partial updates preserve the current shape fields and do not create history",
    function (t) {
        const f = createFixture(t);
        const id = f.engine.addShape({
            type: "draw",
            x: 50,
            y: 60,
            width: 20,
            height: 30,
            points: [
                {
                    x: 10,
                    y: 20,
                },
            ],
            data: {
                label: "stroke",
            },
            opacity: 0.4,
        });

        f.engine.clearHistory();

        const before = f.engine.getSerializedDocument();

        assert.equal(f.engine.setShape(id, {
            x: undefined,
            width: undefined,
            points: undefined,
            data: undefined,
            opacity: undefined,
        }), false);
        assert.deepEqual(f.engine.getSerializedDocument(), before);
        assert.equal(f.engine.isUndoAvailable(), false);
        f.engine.setShape(id, {
            height: 60,
            width: undefined,
        });
        assert.equal(f.engine.getShape(id).width, 20);
        assert.deepEqual(f.engine.getShape(id).points[0], {
            x: 10,
            y: 40,
            pressure: 0.5,
        });
    },
);

test(
    "fractional path resizing preserves edge points and leaves the unchanged axis exact",
    function (t) {
        for (const type of ["draw", "line", "arrow"]) {
            const f = createFixture(t);
            const id = f.engine.addShape({
                type: type,
                width: 0.1,
                height: 10.11,
                points: [
                    {
                        x: 0.05,
                        y: 0.05,
                    },
                    {
                        x: 0.1,
                        y: 10.11,
                    },
                ],
            });
            const before = f.engine.getSerializedDocument();

            f.engine.clearHistory();
            assert.equal(f.engine.setShape(id, {
                width: 0.1,
                height: 10.11,
            }), false);
            assert.equal(f.engine.isUndoAvailable(), false);
            assert.equal(f.engine.setShape(id, {
                width: 0.2,
            }), true);
            assert.deepEqual(f.engine.getShape(id).points, [
                {
                    x: 0.1,
                    y: 0.05,
                    pressure: 0.5,
                },
                {
                    x: 0.2,
                    y: 10.11,
                    pressure: 0.5,
                },
            ]);

            const resized = f.engine.getSerializedDocument();

            assert.equal(f.engine.applyUndo(), true);
            assert.deepEqual(f.engine.getSerializedDocument(), before);
            assert.equal(f.engine.applyRedo(), true);
            assert.deepEqual(f.engine.getSerializedDocument(), resized);

            f.engine.config.document = resized;

            assert.deepEqual(f.engine.getSerializedDocument(), resized);
        }
    },
);

test(
    "binding geometry outside document limits is rejected atomically and the document remains reloadable",
    function (t) {
        const f = createFixture(t);
        const a = addRectangle(f, {
                x: -1e12,
            }), b = addRectangle(f, {
                x: 1e12 - 100,
            });
        const before = f.engine.getSerializedDocument();

        f.engine.clearHistory();

        const arrow = f.engine.addShape({
            type: "arrow",
            bindings: {
                start: {
                    shapeId: a,
                    anchorX: 0.5,
                    anchorY: 0.5,
                },
                end: {
                    shapeId: b,
                    anchorX: 0.5,
                    anchorY: 0.5,
                },
            },
        });

        assert.equal(arrow, false);
        assert.equal(f.errors.at(-1).id, "geometry-limit");
        assert.deepEqual(f.engine.getSerializedDocument(), before);
        assert.equal(f.engine.isUndoAvailable(), false);

        const other = createFixture(t);

        other.engine.config.document = f.engine.getSerializedDocument();

        assert.deepEqual(other.engine.getSerializedDocument(), f.engine.getSerializedDocument());
    },
);

test(
    "serialization round trips all shape types without view, selection, or history",
    function (t) {
        const f = createFixture(t);

        for (const type of ["rectangle", "ellipse", "diamond", "triangle", "line", "arrow", "text", "note"]) f.engine.addShape({
            type: type,
            text: "<hello>\n世界",
            data: {
                type: type,
            },
        });

        f.engine.addShape({
            type: "draw",
            points: [
                {
                    x: 0,
                    y: 0,
                    pressure: 0.2,
                },
                {
                    x: 12,
                    y: 24,
                    pressure: 0.8,
                },
            ],
        });

        f.engine.config.viewport.camera = {
            x: 200,
            zoom: 2,
        };

        f.engine.selectAll();

        const serialized = JSON.parse(JSON.stringify(f.engine.getSerializedDocument()));

        assert.deepEqual(Object.keys(serialized), ["version", "background", "groups", "shapes"]);

        const other = createFixture(t);

        other.engine.config.document = serialized;

        assert.deepEqual(other.engine.getSerializedDocument(), serialized);
        assert.equal(other.engine.isUndoAvailable(), false);
        assert.equal(other.engine.getState().camera.zoom, 1);
        assert.deepEqual(other.engine.getState().selectedIds, []);
    },
);

test(
    "invalid or future documents leave the existing document and history intact",
    function (t) {
        const f = createFixture(t);

        addRectangle(f);

        const before = f.engine.getState();
        const original = f.engine.getSerializedDocument();
        const cases = [
            null,
            "{invalid",
            {
                ...original,
                version: 2,
            },
            {
                ...original,
                shapes: [original.shapes[0], original.shapes[0]],
            },
            {
                ...original,
                shapes: [
                    {
                        type: "rectangle",
                    },
                ],
            },
        ];

        for (const value of cases) {
            const beforeLoad = f.engine.getState();

            f.engine.config.document = value;

            assert.deepEqual(f.engine.getState(), beforeLoad);
            assert.deepEqual(f.engine.getState(), before);
            assert.equal(f.errors.at(-1).id, "invalid-document");
        }
    },
);

test(
    "shape data rejects cycles, nonfinite values and non-JSON resources",
    function (t) {
        const f = createFixture(t);
        const cycle = {};

        cycle.self = cycle;

        for (const data of [
            cycle,
            {
                value: Infinity,
            },
            {
                fn() {},
            },
            new Date(),
            {
                node: f.canvas,
            },
        ]) {
            assert.throws(
                function () {
                    return (addRectangle(f, {
                        data: data,
                    }));
                },
                /JSON|nesting/,
            );
        }

        assert.equal(f.engine.getState().shapes.length, 0);
    },
);

test(
    "locked and hidden objects obey selection and edit boundaries",
    function (t) {
        const f = createFixture(t);
        const locked = addRectangle(f, {
            locked: true,
        });
        const hidden = addRectangle(f, {
            visible: false,
        });
        const normal = addRectangle(f, {
            x: 300,
        });

        f.engine.selectAll();
        assert.deepEqual(f.engine.getState().selectedIds, [locked, normal]);
        assert.equal(f.engine.setShape(locked, {
            x: 400,
        }), false);
        f.engine.removeShapes([locked, hidden, normal]);
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [locked]);
        assert.equal(f.engine.setShape(locked, {
            locked: false,
        }), true);
        assert.equal(f.engine.clear(), true);
    },
);

test(
    "explicit group selection duplicates with fresh identities and undoes as one operation",
    function (t) {
        const f = createFixture(t);
        const a = addRectangle(f), b = addRectangle(f, {
            x: 250,
        });

        f.engine.setSelection([a, b]);

        const group = f.engine.setSelectionGroup();

        f.engine.clearSelection();
        f.engine.setSelection([a]);
        assert.deepEqual(f.engine.getState().selectedIds, [a]);
        f.engine.setSelection(f.engine
            .getState().groups
            .find(function (entry) { return (entry.id === group); }).shapeIds);

        const count = f.engine.getState().undoCount;
        const copies = f.engine.addSelectionCopies({
            x: 50,
            y: 20,
        });

        assert.equal(copies.length, 2);
        assert.equal(f.engine.getShape(copies[0]).x, 150);
        assert.notEqual(f.engine.getShape(copies[0]).groupId, group);
        assert.equal(f.engine.getShape(copies[0]).groupId, f.engine.getShape(copies[1]).groupId);
        assert.equal(f.engine.getState().undoCount, count + 1);
        f.engine.applyUndo();
        assert.deepEqual(f.engine.getState().selectedIds, [a, b]);
        assert.equal(f.engine.clearSelectionGroup(), true);
        assert.equal(f.engine.getShape(a).groupId, null);
    },
);

test(
    "arrangement preserves relative order and aligns and distributes geometry",
    function (t) {
        const f = createFixture(t);
        const a = addRectangle(f, {
                x: 0,
                width: 20,
            }), b = addRectangle(f, {
                x: 100,
                width: 20,
            }), c = addRectangle(f, {
                x: 300,
                width: 20,
            });

        f.engine.setSelection([a, c]);
        f.engine.setSelectionOrder("front");
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [b, a, c]);
        f.engine.setSelectionOrder("back");
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [a, c, b]);
        f.engine.selectAll();
        f.engine.setSelectionDistribution("x");
        assert.equal(f.engine.getShape(b).x, 150);
        f.engine.setSelectionAlignment("bottom");
        assert.equal(f.engine.getShape(a).y, 100);
        f.engine.setSelectionAlignment("left");
        assert.equal(f.engine.getShape(c).x, 0);
    },
);

test(
    "alignment and distribution move groups as units and preserve member offsets",
    function (t) {
        const f = createFixture(t);
        const a = addRectangle(f, {
            x: 0,
            width: 20,
            groupId: "first",
        });
        const b = addRectangle(f, {
            x: 30,
            width: 20,
            groupId: "first",
        });
        const c = addRectangle(f, {
            x: 100,
            width: 50,
        });
        const d = addRectangle(f, {
            x: 300,
            width: 20,
            groupId: "last",
        });
        const e = addRectangle(f, {
            x: 330,
            width: 20,
            groupId: "last",
        });

        f.engine.setSelection([a]);
        assert.equal(f.engine.setSelectionAlignment("left"), false);
        f.engine.selectAll();
        f.engine.setSelectionDistribution("x");
        assert.equal(f.engine.getShape(c).x, 150);
        assert.equal(f.engine.getShape(b).x - f.engine.getShape(a).x, 30);
        assert.equal(f.engine.getShape(e).x - f.engine.getShape(d).x, 30);
        f.engine.setSelectionAlignment("left");
        assert.deepEqual([a, b, c, d, e].map(function (id) { return (f.engine.getShape(id).x); }), [0, 30, 0, 0, 30]);
        f.engine.applyUndo();
        assert.deepEqual([a, b, c, d, e].map(function (id) { return (f.engine.getShape(id).x); }), [0, 30, 150, 300, 330]);
    },
);

test(
    "copying a selection beyond document limits leaves selection and history intact",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f, {
            x: 1e12,
        });

        f.engine.setSelection([id]);
        f.engine.clearHistory();

        const before = f.engine.getState();

        assert.equal(f.engine.addSelectionCopies(), false);
        assert.deepEqual(f.engine.getState(), before);
        assert.equal(f.errors.at(-1).id, "geometry-limit");
        assert.ok(f.engine.addSelectionCopies({
            x: -20,
            y: 0,
        }));
        assert.equal(f.engine.getState().undoCount, 1);
    },
);

test(
    "automatic text height stays within serializable limits for large valid typography",
    function (t) {
        const f = createFixture(t);
        const id = f.engine.addShape({
            type: "text",
            text: "\n".repeat(10000),
            style: {
                fontSize: 10000,
                lineHeight: 10,
            },
        });

        assert.equal(f.engine.getShape(id).height, 1e9);

        const other = createFixture(t);

        other.engine.config.document = f.engine.getSerializedDocument();

        assert.deepEqual(other.engine.getSerializedDocument(), f.engine.getSerializedDocument());
    },
);

test(
    "bound documents survive repeated transforms, undo, redo and exact save-load cycles",
    function (t) {
        const f = createFixture(t, {
                events: {
                    onChange: function () {},
                },
            }), loaded = createFixture(t, {
                events: {
                    onChange: function () {},
                },
            });
        const target = addRectangle(f, {
            x: 100.3,
            y: -123.7,
            rotation: 37,
        });
        const arrow = f.engine.addShape({
            type: "arrow",
            x: -51.3,
            y: 72.8,
            width: 200.7,
            height: 100.3,
            rotation: 23,
        });

        f.engine.setArrowBinding(arrow, "end", {
            shapeId: target,
            anchorX: 0.37,
            anchorY: 0.73,
        });

        let seed = 23;

        function getValue() {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return (seed % 20000) / 10 - 1000;
        }

        for (let index = 0; index < 200; index++) {
            const before = f.engine.getSerializedDocument();

            f.engine.setShape(target, {
                x: getValue(),
                y: getValue(),
                rotation: getValue(),
                width: Math.abs(getValue()) + 1,
                height: Math.abs(getValue()) + 1,
            });

            const after = f.engine.getSerializedDocument();

            loaded.engine.config.document = after;

            assert.deepEqual(loaded.engine.getSerializedDocument(), after, `round trip ${index}`);
            assert.equal(f.engine.applyUndo(), true);
            assert.deepEqual(f.engine.getSerializedDocument(), before, `undo ${index}`);
            assert.equal(f.engine.applyRedo(), true);
            assert.deepEqual(f.engine.getSerializedDocument(), after, `redo ${index}`);
        }
    },
);

test(
    "arrow endpoints follow targets through movement, rotation, deletion and history",
    function (t) {
        const f = createFixture(t);
        const target = addRectangle(f);
        const arrow = f.engine.addShape({
            type: "arrow",
            x: 0,
            y: 0,
            width: 100,
            height: 100,
        });

        f.engine.setArrowBinding(arrow, "end", {
            shapeId: target,
            anchorX: 1,
            anchorY: 0.5,
        });

        let shape = f.engine.getShape(arrow);

        validatePoint(f.engine.getCanvasPointFromShape(arrow, shape.points[1].x, shape.points[1].y), {
            x: 200,
            y: 140,
        });
        f.engine.setShape(target, {
            x: 300,
            rotation: 90,
        });

        shape = f.engine.getShape(arrow);

        validatePoint(f.engine.getCanvasPointFromShape(arrow, shape.points[1].x, shape.points[1].y), {
            x: 350,
            y: 190,
        });
        f.engine.removeShapes([target]);
        assert.equal(f.engine.getShape(arrow).bindings.end, null);
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(arrow).bindings.end.shapeId, target);
    },
);

test(
    "clipboard remaps internal arrow references and strips external bindings",
    function (t) {
        const f = createFixture(t);
        const target = addRectangle(f);
        const arrow = f.engine.addShape({
            type: "arrow",
        });

        f.engine.setArrowBinding(arrow, "end", {
            shapeId: target,
            anchorX: 0.5,
            anchorY: 0.5,
        });
        f.engine.setSelection([arrow]);
        assert.equal(f.engine.getClipboard().shapes[0].bindings.end, null);
        f.engine.setSelection([target, arrow]);

        const pasted = f.engine.addClipboardShapes(f.engine.getClipboard(), {
            x: 500,
            y: 300,
        });

        assert.equal(f.engine.getShape(pasted[1]).bindings.end.shapeId, pasted[0]);
        assert.notEqual(pasted[0], target);
    },
);

test(
    "unsupported shape records are rejected while built-in shapes retain opaque data on reload",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f, {
            data: {
                count: 3,
            },
        });
        const original = f.engine.getSerializedDocument();

        assert.throws(
            function () {
                return (f.engine.addShape({
                    type: "counter",
                    data: {
                        count: 4,
                    },
                }));
            },
            /unsupported shape type/,
        );

        f.engine.config.document = {
            ...original,
            shapes: [
                {
                    ...original.shapes[0],
                    type: "counter",
                },
            ],
        };

        assert.equal(f.errors.at(-1).id, "invalid-document");
        assert.deepEqual(f.engine.getSerializedDocument(), original);

        const other = createFixture(t, {
            document: original,
        });

        assert.deepEqual(other.engine.getShape(id).data, {
            count: 3,
        });
    },
);

test(
    "text API updates reflow the document without clipping new lines",
    function (t) {
        const f = createFixture(t);
        const id = f.engine.addShape({
            type: "text",
            text: "One line",
            width: 300,
        });

        assert.equal(f.engine.getShape(id).height, 30);
        f.engine.setShape(id, {
            text: "First\nSecond\nThird",
        });
        assert.equal(f.engine.getShape(id).height, 90);
        f.engine.setShape(id, {
            style: {
                fontSize: 48,
            },
        });
        assert.equal(f.engine.getShape(id).height, 180);
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(id).height, 90);
    },
);

test(
    "noncontiguous selected shapes move one z-order step while retaining their order",
    function (t) {
        const f = createFixture(t);
        const ids = Array.from(
            {
                length: 5,
            },
            function (_, index) {
                return (addRectangle(f, {
                    x: index * 100,
                }));
            },
        );

        f.engine.setSelection([ids[0], ids[2]]);
        f.engine.setSelectionOrder("forward");
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [ids[1], ids[0], ids[3], ids[2], ids[4]]);
        f.engine.setSelectionOrder("backward");
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), ids);
    },
);
