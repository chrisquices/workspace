import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, addRectangle, validatePoint } from "./helpers.ts";

test(
    "camera transforms invert at negative coordinates and zoom keeps its anchor fixed",
    function (t) {
        const f = createFixture(t);

        f.engine.config.viewport.camera = {
            x: 25,
            y: -10,
            zoom: 2,
        };

        validatePoint(f.engine.getViewportPointFromCanvas(-10, 20), {
            x: 5,
            y: 30,
        });
        validatePoint(f.engine.getCanvasPointFromViewport(5, 30), {
            x: -10,
            y: 20,
        });
        validatePoint(f.engine.getCanvasPointFromClient(15, 50), {
            x: -10,
            y: 20,
        });

        const anchor = f.engine.getCanvasPointFromViewport(120, 80);

        f.engine.zoomToPoint(4, 120, 80);
        validatePoint(f.engine.getCanvasPointFromViewport(120, 80), anchor);
        assert.equal(f.engine.isUndoAvailable(), false);
    },
);

test(
    "rotated shape coordinates and hit tests use its local geometry",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f, {
            width: 100,
            height: 50,
            rotation: 90,
        });

        validatePoint(f.engine.getCanvasPointFromShape(id, 0, 0), {
            x: 175,
            y: 75,
        });
        validatePoint(f.engine.getShapePointFromCanvas(id, 175, 75), {
            x: 0,
            y: 0,
        });
        assert.deepEqual(f.engine.getShapeBounds(id), {
            x: 125,
            y: 75,
            width: 50,
            height: 100,
        });
        assert.equal(f.engine.getShapeAtPoint(150, 100), id);
        assert.equal(f.engine.getShapeAtPoint(105, 120, 0), null);
    },
);

test(
    "hollow shapes, ellipses and strokes are hit by painted geometry instead of bounding boxes",
    function (t) {
        const f = createFixture(t, {
            shapes: {
                lock: {
                    icon: {
                        enabled: false,
                    },
                },
                label: {
                    enabled: false,
                },
                groupLabel: {
                    enabled: false,
                },
            },
        });
        const rectangle = addRectangle(f, {
            style: {
                fill: "transparent",
            },
        });

        assert.equal(f.engine.getShapeAtPoint(150, 140, 0), null);
        assert.equal(f.engine.getShapeAtPoint(100, 140, 0), rectangle);

        const ellipse = f.engine.addShape({
            type: "ellipse",
            x: 300,
            y: 100,
            width: 100,
            height: 100,
            style: {
                fill: "blue",
            },
        });

        assert.equal(f.engine.getShapeAtPoint(350, 150), ellipse);
        assert.equal(f.engine.getShapeAtPoint(300, 100, 0), null);

        const line = f.engine.addShape({
            type: "line",
            x: 450,
            y: 100,
            width: 100,
            height: 100,
        });

        assert.equal(f.engine.getShapeAtPoint(500, 150), line);
        assert.equal(f.engine.getShapeAtPoint(450, 190), null);
        assert.deepEqual(f.engine.getShapesInBounds({
            x: 448,
            y: 188,
            width: 8,
            height: 8,
        }), []);
    },
);

test(
    "pressure drawing creates one undo entry and captures the final pointer location",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
        });

        f.pointer("pointerdown", 100, 100, {
            pointerType: "pen",
            pressure: 0.2,
        });
        f.pointer("pointermove", 120, 110, {
            pointerType: "pen",
            pressure: 0.8,
        });
        f.pointer("pointerup", 160, 140, {
            pointerType: "pen",
            pressure: 0.6,
        });

        const state = f.engine.getState();

        assert.equal(state.shapes.length, 1);
        assert.equal(state.shapes[0].type, "draw");
        assert.equal(state.shapes[0].points.length, 3);
        assert.deepEqual(state.shapes[0].points.at(-1), {
            x: 60,
            y: 40,
            pressure: 0.6,
        });
        assert.equal(state.undoCount, 1);
        f.engine.applyUndo();
        assert.equal(f.engine.getState().shapes.length, 0);
        f.engine.applyRedo();
        assert.deepEqual(f.engine.getState().shapes, state.shapes);
    },
);

test(
    "strokes expand in every direction and pointer cancellation leaves no document or history",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
        });

        f.pointer("pointerdown", 100, 100);
        f.pointer("pointermove", 50, 80);

        const shape = f.engine.getState().shapes[0];

        assert.equal(shape.x, 50);
        assert.equal(shape.y, 80);
        assert.deepEqual(shape.points[0], {
            x: 50,
            y: 20,
            pressure: 0.5,
        });
        f.pointer("pointercancel", 50, 80);
        assert.equal(f.engine.getState().shapes.length, 0);
        assert.equal(f.engine.isUndoAvailable(), false);
        assert.equal(f.engine.getState().interaction, "idle");
    },
);

test(
    "shape tools create constrained geometry and remain active",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "rectangle",
            },
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });

        f.pointer("pointerdown", 200, 200);
        f.pointer("pointerup", 100, 160, {
            shiftKey: true,
        });

        const shape = f.engine.getState().shapes[0];

        assert.deepEqual({
            x: shape.x,
            y: shape.y,
            width: shape.width,
            height: shape.height,
        }, {
            x: 100,
            y: 100,
            width: 100,
            height: 100,
        });
        assert.equal(f.engine.getState().tool, "rectangle");
        assert.equal(f.engine.getState().undoCount, 1);
    },
);

test(
    "marquee selection intersects thin paths and supports additive selection",
    function (t) {
        const f = createFixture(t);
        const a = addRectangle(f), b = addRectangle(f, {
            x: 300,
        });

        f.pointer("pointerdown", 50, 50);
        f.pointer("pointerup", 220, 220);
        assert.deepEqual(f.engine.getState().selectedIds, [a]);
        f.pointer("pointerdown", 270, 70, {
            shiftKey: true,
        });
        f.pointer("pointerup", 420, 210, {
            shiftKey: true,
        });
        assert.deepEqual(f.engine.getState().selectedIds, [a, b]);
        assert.equal(f.engine.getState().undoCount, 2);
    },
);

test(
    "selection dragging is atomic and escape restores its initial position",
    function (t) {
        const f = createFixture(t, {
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });
        const id = addRectangle(f);

        f.engine.clearHistory();
        f.pointer("pointerdown", 150, 140);
        f.pointer("pointermove", 200, 180);
        assert.equal(f.engine.getShape(id).x, 150);
        f.key("keydown", "Escape");
        assert.equal(f.engine.getShape(id).x, 100);
        assert.equal(f.engine.isUndoAvailable(), false);
        f.pointer("pointerdown", 150, 140);
        f.pointer("pointermove", 170, 160);
        f.pointer("pointerup", 200, 180);
        assert.equal(f.engine.getShape(id).x, 150);
        assert.equal(f.engine.getState().undoCount, 1);
    },
);

test(
    "resize handles keep the opposite corner fixed for rotated objects",
    function (t) {
        const f = createFixture(t, {
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });
        const id = addRectangle(f, {
            rotation: 90,
            width: 100,
            height: 80,
        });

        f.engine.setSelection([id]);

        const anchor = f.engine.getCanvasPointFromShape(id, 0, 0);
        const handle = f.engine.getCanvasPointFromShape(id, 100, 80);

        f.pointer("pointerdown", handle.x, handle.y);
        f.pointer("pointerup", handle.x - 40, handle.y + 50);
        assert.equal(f.engine.getShape(id).width, 150);
        assert.equal(f.engine.getShape(id).height, 120);
        validatePoint(f.engine.getCanvasPointFromShape(id, 0, 0), anchor);
    },
);

test(
    "centered resizing and crossing handles produce finite positive dimensions",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        f.engine.setSelection([id]);
        f.pointer("pointerdown", 200, 180);
        f.pointer("pointerup", 250, 220, {
            altKey: true,
        });
        assert.deepEqual({
            x: f.engine.getShape(id).x,
            y: f.engine.getShape(id).y,
            width: f.engine.getShape(id).width,
            height: f.engine.getShape(id).height,
        }, {
            x: 50,
            y: 60,
            width: 200,
            height: 160,
        });
        f.pointer("pointerdown", 50, 60);
        f.pointer("pointerup", 300, 260);
        assert.ok(f.engine.getShape(id).width > 0);
        assert.ok(f.engine.getShape(id).height > 0);

        const other = createFixture(t);

        other.engine.config.document = f.engine.getSerializedDocument();

        assert.deepEqual(other.engine.getSerializedDocument(), f.engine.getSerializedDocument());
    },
);

test(
    "rotation handle rotates selection around its center and snaps with shift",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        f.engine.setSelection([id]);
        f.pointer("pointerdown", 150, 72);
        f.pointer("pointerup", 218, 140, {
            shiftKey: true,
        });
        assert.equal(f.engine.getShape(id).rotation, 90);
        validatePoint({
            x: f.engine.getShape(id).x,
            y: f.engine.getShape(id).y,
        }, {
            x: 100,
            y: 100,
        });
    },
);

test(
    "eraser sweeps remove objects between input samples and preserve locked shapes",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "eraser",
            },
        });
        const erased = addRectangle(f), locked = addRectangle(f, {
            x: 250,
            locked: true,
        });

        f.engine.clearHistory();
        f.pointer("pointerdown", 50, 140);
        f.pointer("pointerup", 450, 140);
        assert.equal(f.engine.getShape(erased), null);
        assert.notEqual(f.engine.getShape(locked), null);
        assert.equal(f.engine.getState().undoCount, 1);
        f.engine.applyUndo();
        assert.notEqual(f.engine.getShape(erased), null);
    },
);

test(
    "wheel navigation normalizes deltas and preserves the zoom anchor",
    function (t) {
        const f = createFixture(t);

        f.dispatch(f.canvas, "wheel", {
            deltaX: 2,
            deltaY: 3,
            deltaMode: 1,
            clientX: 110,
            clientY: 120,
        });
        assert.deepEqual(f.engine.getState().camera, {
            x: -32,
            y: -48,
            zoom: 1,
        });

        const anchor = f.engine.getCanvasPointFromViewport(100, 100);
        const event = f.dispatch(f.canvas, "wheel", {
            deltaX: 0,
            deltaY: -100,
            deltaMode: 0,
            clientX: 110,
            clientY: 120,
            ctrlKey: true,
        });

        assert.equal(event.defaultPrevented, true);
        validatePoint(f.engine.getCanvasPointFromViewport(100, 100), anchor);
        assert.ok(f.engine.getState().camera.zoom > 1);
    },
);

test(
    "two-finger navigation cancels accidental drawing and anchors its moving midpoint",
    function (t) {
        const f = createFixture(t, {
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
        assert.equal(f.engine.getState().shapes.length, 0);
        assert.equal(f.engine.getState().interaction, "pinching");
        f.pointer("pointermove", 300, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        assert.equal(f.engine.getState().camera.zoom, 2);
        validatePoint(f.engine.getCanvasPointFromViewport(200, 100), {
            x: 150,
            y: 100,
        });
        f.pointer("pointerup", 300, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        f.pointer("pointerup", 100, 100, {
            pointerId: 1,
            pointerType: "touch",
        });
        assert.equal(f.engine.getState().interaction, "idle");
        assert.equal(f.engine.isUndoAvailable(), false);
    },
);

test(
    "keyboard nudges repeat within one history step and shortcuts ignore editable targets",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        f.engine.setSelection([id]);
        f.engine.clearHistory();
        f.key("keydown", "ArrowRight");
        f.key("keydown", "ArrowRight", {
            repeat: true,
            shiftKey: true,
        });
        f.key("keyup", "ArrowRight");
        assert.equal(f.engine.getShape(id).x, 111);
        assert.equal(f.engine.getState().undoCount, 1);
        f.key("keydown", "z", {
            ctrlKey: true,
        });
        assert.equal(f.engine.getShape(id).x, 100);
        f.key("keydown", "Delete", {
            composedPath: function () {
                return ([
                    {
                        tagName: "INPUT",
                    },
                    f.canvas,
                ]);
            },
        });
        assert.notEqual(f.engine.getShape(id), null);
    },
);

test(
    "bracket shortcuts step layers and shifted brace keys send selections to either end",
    function (t) {
        const f = createFixture(t);
        const ids = [addRectangle(f), addRectangle(f), addRectangle(f), addRectangle(f)];

        f.engine.setSelection([ids[1]]);
        f.engine.clearHistory();

        f.key("keydown", "]");
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [ids[0], ids[2], ids[1], ids[3]]);
        f.key("keydown", "[");
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), ids);

        assert.equal(f.key("keydown", "{", {
            shiftKey: true,
        }).defaultPrevented, true);
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [ids[1], ids[0], ids[2], ids[3]]);
        assert.equal(f.key("keydown", "}", {
            shiftKey: true,
        }).defaultPrevented, true);
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [ids[0], ids[2], ids[3], ids[1]]);

        f.engine.applyUndo();
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [ids[1], ids[0], ids[2], ids[3]]);
        f.engine.applyRedo();
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [ids[0], ids[2], ids[3], ids[1]]);
    },
);

test(
    "native text editing grows wrapped text and commits creation as one undo step",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "text",
            },
        });

        f.pointer("pointerdown", 100, 100);
        f.pointer("pointerup", 100, 100);

        const id = f.engine.getState().editingId;

        assert.ok(id);

        const editor = f.editors[0];

        editor.value = "Hello\nclassroom";

        f.dispatch(editor, "input");
        assert.equal(f.engine.getShape(id).text, "Hello\nclassroom");
        assert.ok(f.engine.getShape(id).height >= 60);
        assert.equal(f.engine.applyTextChanges(), true);
        assert.equal(f.engine.getState().undoCount, 1);
        assert.equal(f.engine.getState().editingId, null);
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(id), null);
    },
);

test(
    "cancelling text restores content and empty new text creates no history",
    function (t) {
        const f = createFixture(t);
        const id = f.engine.addShape({
            type: "text",
            text: "Before",
        });

        f.engine.startTextEditing(id);

        f.editors[0].value = "After";

        f.dispatch(f.editors[0], "input");
        f.engine.resetTextEditing();
        assert.equal(f.engine.getShape(id).text, "Before");
        f.engine.clearHistory();

        f.engine.config.tools.activeTool = "text";

        f.pointer("pointerdown", 300, 200);
        f.pointer("pointerup", 300, 200);
        f.engine.applyTextChanges();
        assert.equal(f.engine.getState().shapes.length, 1);
        assert.equal(f.engine.isUndoAvailable(), false);
    },
);

test(
    "rotated text editors stay clipped to the canvas while the camera changes",
    function (t) {
        const f = createFixture(t);
        const id = f.engine.addShape({
            type: "note",
            x: 700,
            y: 500,
            width: 200,
            height: 100,
            rotation: 90,
            text: "Edge",
        });

        f.engine.startTextEditing(id);

        const editor = f.editors[0];

        assert.ok(editor.style.clipPath?.startsWith("polygon("));
        assert.deepEqual(Array.from(editor.style.clipPath.matchAll(/(-?[\d.e+-]+)px/g), function (match) { return (Math.round(Number(match[1]))); }), [-450, 850, -450, 50, 150, 50, 150, 850]);

        f.engine.config.viewport.camera = {
            x: -1400,
            y: -1000,
            zoom: 2,
        };

        assert.deepEqual(Array.from(editor.style.clipPath.matchAll(/(-?[\d.e+-]+)px/g), function (match) { return (Math.round(Number(match[1]))); }), [100, 300, 100, -500, 700, -500, 700, 300]);
        assert.equal(f.engine.getState().editingId, id);
        assert.equal(f.engine.getShape(id).text, "Edge");
    },
);

test(
    "text editors follow ancestor clipping axes and disappear when the canvas scrolls out of view",
    function (t) {
        const f = createFixture(t);
        const outer = {
            parentElement: null,
            clientLeft: 5,
            clientTop: 0,
            clientWidth: 480,
            clientHeight: 1000,

            getBoundingClientRect: function () {
                return (({
                    left: 50,
                    top: 0,
                    width: 500,
                    height: 1000,
                }));
            },

            computedStyle: {
                overflowX: "hidden",
                overflowY: "visible",
            },
        };

        f.canvas.parentElement = {
            parentElement: outer,
            clientLeft: 2,
            clientTop: 3,
            clientWidth: 990,
            clientHeight: 290,

            getBoundingClientRect: function () {
                return (({
                    left: 0,
                    top: 100,
                    width: 1000,
                    height: 300,
                }));
            },

            computedStyle: {
                overflowX: "visible",
                overflowY: "auto",
            },
        };
        f.window.getComputedStyle = function (element) {
            assert.equal(this, f.window);

            return element.computedStyle;
        };
        const id = f.engine.addShape({
            type: "text",
            x: 0,
            y: 0,
            width: 200,
            height: 100,
            text: "Clipped",
        });

        f.engine.startTextEditing(id);

        const editor = f.editors[0];

        assert.equal(editor.style.clipPath, "polygon(45px 83px, 525px 83px, 525px 373px, 45px 373px)");

        f.rect.top = -80;

        f.dispatch(f.window, "scroll");

        assert.equal(editor.style.clipPath, "polygon(45px 183px, 525px 183px, 525px 473px, 45px 473px)");

        f.rect.top = -700;

        f.dispatch(f.window, "scroll");

        assert.equal(editor.style.clipPath, "inset(100%)");
        assert.equal(f.engine.getState().editingId, id);

        f.rect.top = 20;

        f.dispatch(f.window, "scroll");
        assert.equal(editor.style.clipPath, "polygon(45px 83px, 525px 83px, 525px 373px, 45px 373px)");
        f.engine.destroy();
        assert.equal(editor.removed, true);
    },
);

test(
    "grid and alignment snapping publish guides without modifier bypass",
    function (t) {
        const f = createFixture(t);
        const source = addRectangle(f), target = addRectangle(f, {
            x: 300,
            y: 250,
        });

        f.pointer("pointerdown", 150, 140);
        f.pointer("pointermove", 247, 180);
        assert.equal(f.engine.getShape(source).x, 200);
        assert.ok(f.engine
            .getState().snapLines
            .some(function (line) { return (line.axis === "x" && line.value === 300); }),
        );
        f.pointer("pointerup", 247, 180, {
            altKey: true,
        });
        assert.equal(f.engine.getShape(source).x, 200);
        assert.deepEqual(f.engine.getState().snapLines, []);

        f.engine.config.grid.enabled = true;
        f.engine.config.tools.activeTool = "rectangle";

        f.pointer("pointerdown", 503, 403);
        f.pointer("pointerup", 557, 457);

        const created = f.engine
            .getState().shapes
            .at(-1);

        assert.deepEqual({
            x: created.x,
            y: created.y,
            width: created.width,
            height: created.height,
        }, {
            x: 500,
            y: 400,
            width: 60,
            height: 60,
        });
        assert.notEqual(f.engine.getShape(target), null);
    },
);

test(
    "pen input rejects palm touches and its eraser button works from the selection tool",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
        });

        f.pointer("pointerdown", 100, 100, {
            pointerType: "pen",
        });
        f.pointer("pointerdown", 300, 300, {
            pointerType: "touch",
            pointerId: 2,
        });
        assert.equal(f.engine.getState().interaction, "drawing");
        f.pointer("pointerup", 200, 100, {
            pointerType: "pen",
        });
        assert.equal(f.engine.getState().shapes.length, 1);

        f.engine.config.tools.activeTool = "select";

        f.pointer("pointerdown", 150, 100, {
            pointerType: "pen",
            button: 5,
        });
        f.pointer("pointerup", 150, 100, {
            pointerType: "pen",
            button: 5,
        });
        assert.equal(f.engine.getState().shapes.length, 0);
    },
);

test(
    "feature gates disable navigation and keyboard input without consuming browser events",
    function (t) {
        const f = createFixture(t, {
            viewport: {
                zoom: {
                    enabled: false,
                    pinch: {
                        enabled: false,
                    },
                },
                pan: {
                    dragPan: {
                        enabled: false,
                    },
                },
            },
            shortcuts: {
                enabled: false,
            },
        });
        const wheel = f.dispatch(f.canvas, "wheel", {
            deltaX: 0,
            deltaY: 100,
            deltaMode: 0,
            clientX: 50,
            clientY: 50,
            ctrlKey: true,
        });

        assert.equal(wheel.defaultPrevented, false);
        f.key("keydown", "b");
        assert.equal(f.engine.getState().tool, "select");

        f.engine.config.tools.activeTool = "hand";

        f.pointer("pointerdown", 100, 100);
        f.pointer("pointerup", 200, 200);
        assert.deepEqual(f.engine.getState().camera, {
            x: 0,
            y: 0,
            zoom: 1,
        });
    },
);

test(
    "drawing budgets stop at configured shape and point limits without stranding transactions",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
            limits: {
                maxShapes: 1,
                maxPointsPerShape: 3,
            },
        });

        f.pointer("pointerdown", 10, 10);

        for (const x of [20, 30, 40, 50]) f.pointer("pointermove", x, 10);

        f.pointer("pointerup", 60, 10);
        assert.equal(f.engine.getState().shapes[0].points.length, 3);
        f.pointer("pointerdown", 300, 300);
        assert.equal(f.errors.at(-1).id, "shape-limit");
        assert.equal(f.engine.getState().inTransaction, false);
        assert.equal(f.engine.getState().shapes.length, 1);
    },
);

test(
    "a coalesced pen event retains its intermediate samples",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
        });

        f.pointer("pointerdown", 10, 10, {
            pointerType: "pen",
        });
        f.pointer("pointermove", 60, 30, {
            pointerType: "pen",

            getCoalescedEvents: function () {
                return ([
                    {
                        clientX: 30,
                        clientY: 35,
                        pointerType: "pen",
                        pressure: 0.2,
                    },
                    {
                        clientX: 50,
                        clientY: 40,
                        pointerType: "pen",
                        pressure: 0.8,
                    },
                ]);
            },
        });
        f.pointer("pointerup", 60, 30, {
            pointerType: "pen",
        });

        const points = f.engine.getState().shapes[0].points;

        assert.equal(points.length, 4);
        assert.equal(points[1].pressure, 0.2);
        assert.equal(points[2].pressure, 0.8);
    },
);

test(
    "arrow drawing binds endpoints and dragging the arrow away detaches its targets",
    function (t) {
        const f = createFixture(t, {
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });
        const a = addRectangle(f), b = addRectangle(f, {
            x: 400,
        });

        f.engine.config.tools.activeTool = "arrow";

        f.pointer("pointerdown", 150, 140);
        f.pointer("pointerup", 150, 140);
        f.pointer("pointerdown", 450, 140);
        f.pointer("pointerup", 450, 140);

        const arrow = f.engine
            .getState().shapes
            .at(-1);

        assert.equal(arrow.bindings.start.shapeId, a);
        assert.equal(arrow.bindings.end.shapeId, b);

        f.engine.config.tools.activeTool = "select";

        f.engine.clearSelection();
        f.pointer("pointerdown", 290, 140);
        f.pointer("pointerup", 310, 180);
        assert.deepEqual(f.engine.getShape(arrow.id).bindings, {
            start: null,
            end: null,
        });
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(arrow.id).bindings.end.shapeId, b);
    },
);

test(
    "zoom-to-fit and selection fitting center document bounds with configured limits",
    function (t) {
        const f = createFixture(t, {
            viewport: {
                zoom: {
                    max: 4,
                },
            },
        });
        const a = addRectangle(f, {
            x: -100,
            y: -100,
            width: 200,
            height: 100,
        });

        assert.equal(f.engine.zoomToFit(50), true);
        assert.equal(f.engine.getState().camera.zoom, 3.5);
        validatePoint(f.engine.getViewportPointFromCanvas(0, -50), {
            x: 400,
            y: 300,
        });
        f.engine.setSelection([a]);
        f.engine.zoomToSelection(0);
        assert.equal(f.engine.getState().camera.zoom, 4);
        f.engine.zoomIn();
        assert.equal(f.engine.getState().camera.zoom, 4);
        f.engine.zoomOut();
        assert.equal(f.engine.getState().camera.zoom, 3.2);
        f.engine.reset();
        assert.deepEqual(f.engine.getState().camera, {
            x: 0,
            y: 0,
            zoom: 1,
        });
    },
);

test(
    "middle-button and space panning move the viewport without moving shapes",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        f.pointer("pointerdown", 150, 140, {
            button: 1,
        });
        f.pointer("pointerup", 250, 240, {
            button: 1,
        });
        assert.deepEqual(f.engine.getState().camera, {
            x: 100,
            y: 100,
            zoom: 1,
        });
        f.key("keydown", " ");
        f.pointer("pointerdown", 100, 100);
        f.pointer("pointerup", 120, 130);
        f.key("keyup", " ");
        assert.deepEqual(f.engine.getState().camera, {
            x: 120,
            y: 130,
            zoom: 1,
        });
        assert.equal(f.engine.getShape(id).x, 100);
        assert.equal(f.engine.getState().undoCount, 1);
    },
);

test(
    "resizing a selection keeps its relative arrangement and can preserve its aspect ratio",
    function (t) {
        const f = createFixture(t);
        const a = addRectangle(f, {
                x: 100,
                y: 100,
                width: 100,
                height: 100,
            }), b = addRectangle(f, {
                x: 300,
                y: 100,
                width: 100,
                height: 100,
            });

        f.engine.setSelection([a, b]);
        f.pointer("pointerdown", 400, 200);
        f.pointer("pointerup", 700, 250, {
            shiftKey: true,
        });
        assert.equal(f.engine.getShape(a).width, 200);
        assert.equal(f.engine.getShape(a).height, 200);
        assert.equal(f.engine.getShape(b).x, 500);
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(b).x, 300);
    },
);

test(
    "double-click and native text shortcuts respect composition and cancellation",
    function (t) {
        const f = createFixture(t);
        const id = f.engine.addShape({
            type: "text",
            x: 100,
            y: 100,
            text: "Original",
        });

        f.dispatch(f.canvas, "dblclick", {
            clientX: 120,
            clientY: 130,
        });
        assert.equal(f.engine.getState().editingId, id);

        const editor = f.editors[0];

        editor.value = "Edited";

        f.dispatch(editor, "input");
        f.dispatch(editor, "keydown", {
            key: "Escape",
            isComposing: true,
        });
        assert.equal(f.engine.getState().editingId, id);
        f.dispatch(editor, "keydown", {
            key: "Escape",
        });
        assert.equal(f.engine.getShape(id).text, "Original");
        f.engine.startTextEditing(id);

        editor.value = "Committed";

        f.dispatch(editor, "keydown", {
            key: "Enter",
            ctrlKey: true,
        });
        assert.equal(f.engine.getState().editingId, null);
        assert.equal(f.engine.getShape(id).text, "Committed");
    },
);

test(
    "line endpoints resize independently and a selected vertical line can drag by its midpoint",
    function (t) {
        const f = createFixture(t, {
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });
        const id = f.engine.addShape({
            type: "line",
            x: 100,
            y: 100,
            width: 0.01,
            height: 200,
            points: [
                {
                    x: 0,
                    y: 0,
                },
                {
                    x: 0,
                    y: 200,
                },
            ],
        });

        f.engine.setSelection([id]);
        f.pointer("pointerdown", 100, 200);
        f.pointer("pointerup", 150, 220);
        assert.equal(f.engine.getShape(id).x, 150);
        assert.equal(f.engine.getShape(id).y, 120);
        assert.equal(f.engine.getShape(id).height, 200);
        f.pointer("pointerdown", 150, 320);
        f.pointer("pointerup", 250, 220);

        const shape = f.engine.getShape(id);

        validatePoint(f.engine.getCanvasPointFromShape(id, shape.points[0].x, shape.points[0].y), {
            x: 150,
            y: 120,
        });
        validatePoint(f.engine.getCanvasPointFromShape(id, shape.points[1].x, shape.points[1].y), {
            x: 250,
            y: 220,
        });
    },
);

test(
    "an arrow endpoint can reconnect to a target while preserving its opposite endpoint",
    function (t) {
        const f = createFixture(t);
        const target = addRectangle(f, {
            x: 400,
        });
        const id = f.engine.addShape({
            type: "arrow",
            x: 100,
            y: 100,
            width: 100,
            height: 100,
        });

        f.engine.setSelection([id]);
        f.pointer("pointerdown", 200, 200);
        f.pointer("pointerup", 450, 140);

        const shape = f.engine.getShape(id);

        assert.equal(shape.bindings.end.shapeId, target);
        validatePoint(f.engine.getCanvasPointFromShape(id, shape.points[0].x, shape.points[0].y), {
            x: 100,
            y: 100,
        });
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(id).bindings.end, null);
    },
);

test(
    "eraser and marquee follow the painted freehand curve instead of its control points",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "eraser",
            },
        });
        const id = f.engine.addShape({
            type: "draw",
            width: 200,
            height: 100,
            points: [
                {
                    x: 0,
                    y: 0,
                },
                {
                    x: 100,
                    y: 100,
                },
                {
                    x: 200,
                    y: 0,
                },
            ],
        });

        f.engine.clearHistory();

        f.pointer("pointerdown", 100, 100);
        f.pointer("pointerup", 100, 100);

        assert.notEqual(f.engine.getShape(id), null);
        assert.equal(f.engine.isUndoAvailable(), false);
        assert.deepEqual(f.engine.getShapesInBounds({
            x: 98,
            y: 98,
            width: 4,
            height: 4,
        }), []);
        assert.deepEqual(f.engine.getShapesInBounds({
            x: 48,
            y: 48,
            width: 4,
            height: 4,
        }), [id]);
        f.pointer("pointerdown", 40, 40);
        f.pointer("pointerup", 60, 60);
        assert.equal(f.engine.getShape(id), null);
        assert.equal(f.engine.getState().undoCount, 1);
        f.engine.applyUndo();
        assert.notEqual(f.engine.getShape(id), null);
    },
);

test(
    "marquee includes the pressure edge of a freehand dot without extending to square corners",
    function (t) {
        const f = createFixture(t);
        const id = f.engine.addShape({
            type: "draw",
            x: 100,
            y: 100,
            points: [
                {
                    x: 0,
                    y: 0,
                    pressure: 1,
                },
            ],
            style: {
                strokeWidth: 20,
            },
        });

        assert.deepEqual(f.engine.getShapesInBounds({
            x: 116,
            y: 98,
            width: 2,
            height: 4,
        }), [id]);
        assert.deepEqual(f.engine.getShapesInBounds({
            x: 118,
            y: 118,
            width: 2,
            height: 2,
        }), []);
    },
);

test(
    "pressure hit testing follows the tapered paint instead of the largest adjacent radius",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "eraser",
            },
            viewport: {
                camera: {
                    zoom: 16,
                },
            },
        });
        const id = f.engine.addShape({
            type: "draw",
            x: 10,
            y: 10,
            width: 100,
            height: 1,
            points: [
                {
                    x: 0,
                    y: 0,
                    pressure: 0,
                },
                {
                    x: 100,
                    y: 0,
                    pressure: 1,
                },
            ],
            style: {
                strokeWidth: 20,
            },
        });

        assert.equal(f.engine.getShapeAtPoint(20, 25, 0), null);
        assert.equal(f.engine.getShapeAtPoint(100, 25, 0), id);
        assert.deepEqual(f.engine.getShapesInBounds({
            x: 19,
            y: 24,
            width: 2,
            height: 2,
        }), []);
        f.pointer("pointerdown", 18 * 16, 25 * 16);
        f.pointer("pointerup", 22 * 16, 25 * 16);
        assert.notEqual(f.engine.getShape(id), null);
    },
);

test(
    "marquee and swept erasing include the filled arrowhead beyond its shaft",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "eraser",
            },
        });
        const id = f.engine.addShape({
            type: "arrow",
            x: 100,
            y: 100,
            width: 200,
            height: 1,
            points: [
                {
                    x: 0,
                    y: 0,
                },
                {
                    x: 200,
                    y: 0,
                },
            ],
            style: {
                strokeWidth: 20,
            },
        });

        assert.deepEqual(f.engine.getShapesInBounds({
            x: 266,
            y: 116,
            width: 2,
            height: 2,
        }), [id]);
        f.pointer("pointerdown", 200, 125);
        f.pointer("pointerup", 340, 125);
        assert.equal(f.engine.getShape(id), null);
        f.engine.applyUndo();
        assert.notEqual(f.engine.getShape(id), null);
    },
);

test(
    "pinch zoom does not enable a one-finger pan when dragging the camera is disabled",
    function (t) {
        const f = createFixture(t, {
            viewport: {
                pan: {
                    dragPan: {
                        enabled: false,
                    },
                },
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
        f.pointer("pointermove", 300, 100, {
            pointerId: 2,
            pointerType: "touch",
        });

        const camera = f.engine.getState().camera;

        f.pointer("pointerup", 300, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        f.pointer("pointermove", 150, 150, {
            pointerId: 1,
            pointerType: "touch",
        });
        f.pointer("pointerup", 150, 150, {
            pointerId: 1,
            pointerType: "touch",
        });
        assert.deepEqual(f.engine.getState().camera, camera);
        assert.equal(f.engine.getState().interaction, "idle");
    },
);

test(
    "holding Alt bypasses arrow attachments while grid snapping remains enabled",
    function (t) {
        const f = createFixture(t, {
            grid: {
                enabled: true,
                size: 20,
            },
        });

        addRectangle(f);
        addRectangle(f, {
            x: 400,
        });

        f.engine.config.tools.activeTool = "arrow";

        f.pointer("pointerdown", 151, 141, {
            altKey: true,
        });
        f.pointer("pointerup", 151, 141, {
            altKey: true,
        });
        f.pointer("pointerdown", 451, 141, {
            altKey: true,
        });
        f.pointer("pointerup", 451, 141, {
            altKey: true,
        });

        const arrow = f.engine
            .getState().shapes
            .at(-1);

        assert.deepEqual(arrow.bindings, {
            start: null,
            end: null,
        });
        validatePoint(f.engine.getCanvasPointFromShape(arrow.id, arrow.points[0].x, arrow.points[0].y), {
            x: 160,
            y: 140,
        });
        validatePoint(f.engine.getCanvasPointFromShape(arrow.id, arrow.points[1].x, arrow.points[1].y), {
            x: 460,
            y: 140,
        });
    },
);

for (const action of ["applyTransaction", "resetTransaction"]) {
    test(
        `keyboard nudges resume as one transaction after a public ${action}`,
        function (t) {
            const f = createFixture(t);
            const id = addRectangle(f);

            f.engine.setSelection([id]);
            f.engine.clearHistory();
            f.key("keydown", "ArrowRight");
            f.engine[action]();

            const x = f.engine.getShape(id).x;
            const history = f.engine.getState().undoCount;

            f.key("keydown", "ArrowRight", {
                repeat: true,
            });
            f.key("keydown", "ArrowRight", {
                repeat: true,
            });
            f.key("keyup", "ArrowRight");
            assert.equal(f.engine.getState().undoCount, history + 1);
            assert.equal(f.engine.getShape(id).x, x + 2);
            f.engine.applyUndo();
            assert.equal(f.engine.getShape(id).x, x);
        },
    );
}

test(
    "drawing beyond coordinate limits reports an error without leaving a gesture or changing the document",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "rectangle",
            },
            viewport: {
                camera: {
                    x: -1e15,
                },
            },
        });

        f.pointer("pointerdown", 100, 100);
        f.pointer("pointerup", 200, 200);
        assert.equal(f.engine.getState().interaction, "idle");
        assert.equal(f.engine.getState().inTransaction, false);
        assert.equal(f.engine.getState().shapes.length, 0);
        assert.equal(f.errors.at(-1).id, "geometry-limit");
        f.engine.reset();
        f.pointer("pointerdown", 100, 100);
        f.pointer("pointerup", 200, 200);
        assert.equal(f.engine.getState().shapes.length, 1);
    },
);

test(
    "camera controls and wheel gestures stay usable at the supported pan limits",
    function (t) {
        const f = createFixture(t, {
            viewport: {
                camera: {
                    x: 1e15,
                    y: -1e15,
                },
            },
        });

        assert.equal(f.engine.zoomIn(), true);
        assert.deepEqual(f.engine.getState().camera, {
            x: 1e15,
            y: -1e15,
            zoom: 1.25,
        });
        f.dispatch(f.canvas, "wheel", {
            deltaX: -100,
            deltaY: 100,
            deltaMode: 0,
            clientX: 110,
            clientY: 120,
        });
        assert.deepEqual(f.engine.getState().camera, {
            x: 1e15,
            y: -1e15,
            zoom: 1.25,
        });

        f.engine.config.tools.activeTool = "hand";

        f.pointer("pointerdown", 100, 100);
        f.pointer("pointerup", 200, 0);
        assert.deepEqual(f.engine.getState().camera, {
            x: 1e15,
            y: -1e15,
            zoom: 1.25,
        });
        f.engine.reset();
        assert.deepEqual(f.engine.getState().camera, {
            x: 0,
            y: 0,
            zoom: 1,
        });
    },
);

test(
    "resizing a triangle through its opposite edge reflects its painted orientation",
    function (t) {
        const f = createFixture(t, {
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });
        const id = f.engine.addShape({
            type: "triangle",
            x: 100,
            y: 100,
            width: 100,
            height: 80,
            style: {
                fill: "red",
                strokeWidth: 0,
            },
        });

        f.engine.setSelection([id]);
        f.pointer("pointerdown", 150, 180);
        f.pointer("pointerup", 150, 20);
        assert.equal(f.engine.getShapeAtPoint(105, 25, 0), id);
        assert.equal(f.engine.getShapeAtPoint(105, 95, 0), null);
        f.engine.applyUndo();
        assert.equal(f.engine.getShapeAtPoint(105, 175, 0), id);
    },
);

test(
    "marquee and tangent eraser sweeps follow an ellipse between polygon sample angles",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "eraser",
            },
        });
        const id = f.engine.addShape({
            type: "ellipse",
            x: -5000,
            y: -5000,
            width: 10000,
            height: 10000,
            style: {
                strokeWidth: 2,
            },
        });
        const angle = Math.PI / 48, x = 5000 * Math.cos(angle), y = 5000 * Math.sin(angle);

        assert.deepEqual(f.engine.getShapesInBounds({
            x: x - 0.5,
            y: y - 0.5,
            width: 1,
            height: 1,
        }), [id]);

        const dx = -Math.sin(angle) * 400, dy = Math.cos(angle) * 400;

        f.pointer("pointerdown", x - dx, y - dy);
        assert.notEqual(f.engine.getShape(id), null);
        f.pointer("pointerup", x + dx, y + dy);
        assert.equal(f.engine.getShape(id), null);
    },
);

test(
    "coalesced pen batches rebase in every direction and enforce the point limit atomically",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "draw",
            },
            limits: {
                maxPointsPerShape: 4,
            },
        });

        f.pointer("pointerdown", 100, 100, {
            pointerType: "pen",
        });
        f.pointer("pointermove", 150, 50, {
            pointerType: "pen",

            getCoalescedEvents: function () {
                return ([
                    {
                        clientX: 60,
                        clientY: 120,
                        pressure: 0.2,
                        pointerType: "pen",
                    },
                    {
                        clientX: 60,
                        clientY: 170,
                        pressure: 0.8,
                        pointerType: "pen",
                    },
                    {
                        clientX: 110,
                        clientY: 70,
                        pressure: 0.5,
                        pointerType: "pen",
                    },
                ]);
            },
        });
        f.pointer("pointerup", 150, 50, {
            pointerType: "pen",
        });

        const shape = f.engine.getState().shapes[0];

        assert.deepEqual({
            x: shape.x,
            y: shape.y,
            width: shape.width,
            height: shape.height,
        }, {
            x: 50,
            y: 50,
            width: 50,
            height: 100,
        });
        assert.deepEqual(shape.points, [
            {
                x: 50,
                y: 50,
                pressure: 0.5,
            },
            {
                x: 0,
                y: 50,
                pressure: 0.2,
            },
            {
                x: 0,
                y: 100,
                pressure: 0.8,
            },
            {
                x: 50,
                y: 0,
                pressure: 0.5,
            },
        ]);
        assert.equal(f.engine.getState().undoCount, 1);

        const other = createFixture(t);

        other.engine.config.document = f.engine.getSerializedDocument();

        assert.deepEqual(other.engine.getSerializedDocument(), f.engine.getSerializedDocument());
    },
);

test(
    "arrow bindings follow constrained endpoints and a first click creates only a draft",
    function (t) {
        const f = createFixture(t, {
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });
        const target = addRectangle(f, {
            x: 190,
            y: 40,
            width: 20,
            height: 20,
        });

        f.engine.config.tools.activeTool = "arrow";

        f.pointer("pointerdown", 100, 0);
        f.pointer("pointerup", 100, 0);
        f.pointer("pointerdown", 200, 50, {
            shiftKey: true,
        });
        f.pointer("pointerup", 200, 50, {
            shiftKey: true,
        });

        const constrained = f.engine
            .getState().shapes
            .at(-1);

        assert.equal(constrained.bindings.end, null);
        validatePoint(f.engine.getCanvasPointFromShape(constrained.id, constrained.points[1].x, constrained.points[1].y), {
            x: 100 + Math.sqrt(6250),
            y: Math.sqrt(6250),
        });
        f.pointer("pointerdown", 200, 50);
        f.pointer("pointerup", 200, 50);
        assert.equal(f.engine.getState().shapes.length, 2);
        assert.equal(f.engine.getState().arrowDraft.bindings.start.shapeId, target);
        f.pointer("pointerdown", 350, 150);
        f.pointer("pointerup", 350, 150);

        const clicked = f.engine
            .getState().shapes
            .at(-1);

        assert.equal(clicked.bindings.start.shapeId, target);
        assert.equal(clicked.bindings.end, null);
        assert.equal(clicked.width, 150);
        assert.equal(clicked.height, 100);
    },
);

test(
    "overlapping arrow keys share one history transaction until every direction is released",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);

        f.engine.setSelection([id]);
        f.engine.clearHistory();
        f.key("keydown", "ArrowRight");
        f.key("keydown", "ArrowDown");
        f.key("keyup", "ArrowDown");
        f.key("keydown", "ArrowRight", {
            repeat: true,
        });
        f.key("keyup", "ArrowRight");
        assert.equal(f.engine.getState().undoCount, 1);
        assert.equal(f.engine.getShape(id).x, 102);
        assert.equal(f.engine.getShape(id).y, 101);
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(id).x, 100);
        assert.equal(f.engine.getShape(id).y, 100);
    },
);

test(
    "transparent CSS fills and strokes do not intercept painted shapes below them",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "eraser",
            },
            shapes: {
                lock: {
                    icon: {
                        enabled: false,
                    },
                },
                label: {
                    enabled: false,
                },
            },
        });
        const below = addRectangle(f);
        const outline = addRectangle(f, {
            style: {
                fill: "rgba(0, 0, 0, 0)",
            },
        });

        assert.equal(f.engine.getShapeAtPoint(150, 140, 0), below);
        assert.equal(f.engine.getShapeAtPoint(100, 140, 0), outline);
        f.engine.setShape(outline, {
            style: {
                stroke: "#ff000000",
            },
        });
        assert.deepEqual(f.engine.getShapesInBounds({
            x: 90,
            y: 90,
            width: 120,
            height: 100,
        }), [below]);
        f.pointer("pointerdown", 50, 140);
        f.pointer("pointerup", 250, 140);
        assert.equal(f.engine.getShape(below), null);
        assert.notEqual(f.engine.getShape(outline), null);
    },
);

test(
    "arrows without a shaft remain selectable and erasable only at their painted head",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "eraser",
            },
        });
        const id = f.engine.addShape({
            type: "arrow",
            x: 100,
            y: 100,
            width: 100,
            height: 1,
            points: [
                {
                    x: 0,
                    y: 0,
                },
                {
                    x: 100,
                    y: 0,
                },
            ],
            style: {
                strokeWidth: 0,
            },
        });

        assert.equal(f.engine.getShapeAtPoint(150, 100, 0), null);
        assert.deepEqual(f.engine.getShapesInBounds({
            x: 140,
            y: 95,
            width: 10,
            height: 10,
        }), []);
        f.pointer("pointerdown", 140, 80);
        f.pointer("pointerup", 140, 120);
        assert.notEqual(f.engine.getShape(id), null);
        f.pointer("pointerdown", 197, 80);
        f.pointer("pointerup", 197, 120);
        assert.equal(f.engine.getShape(id), null);
    },
);

test(
    "built-in resize gestures preserve serializable geometry and exact undo-redo across reflections",
    function (t) {
        const f = createFixture(t, {
                alignment: {
                    snapping: {
                        enabled: false,
                    },
                },
                events: {
                    onChange: function () {},
                },
            }), loaded = createFixture(t, {
                events: {
                    onChange: function () {},
                },
            });

        for (const type of ["rectangle", "ellipse", "diamond", "triangle", "draw", "line", "arrow", "text", "note"]) {
            for (const rotation of [0, 37, 90, 210]) {
                for (const modifiers of [
                    {},
                    {
                        shiftKey: true,
                    },
                    {
                        altKey: true,
                    },
                ]) {
                    f.engine.clear();

                    const path = ["draw", "line", "arrow"].includes(type);
                    const id = f.engine.addShape({
                        type: type,
                        x: -50.7,
                        y: 87.3,
                        width: 60.3,
                        height: 40.9,
                        rotation: rotation,
                        text: "Resize",
                        points: path
                            ? [
                                    {
                                        x: 0,
                                        y: 0,
                                        pressure: 0.2,
                                    },
                                    {
                                        x: 60.3,
                                        y: 40.9,
                                        pressure: 0.8,
                                    },
                                ]
                            : [],
                    });

                    f.engine.setSelection([id]);
                    f.engine.clearHistory();

                    const before = f.engine.getSerializedDocument();
                    const handleY = ["line", "arrow"].includes(type) ? 40.9 : 20.45;
                    const start = f.engine.getCanvasPointFromShape(id, 60.3, handleY), end = f.engine.getCanvasPointFromShape(id, -25.7, handleY + 7.3);

                    f.pointer("pointerdown", start.x, start.y);
                    f.pointer("pointerup", end.x, end.y, modifiers);

                    const after = f.engine.getSerializedDocument();

                    loaded.engine.config.document = after;

                    assert.deepEqual(loaded.engine.getSerializedDocument(), after, `${type} ${rotation} round trip`);
                    assert.equal(f.engine.applyUndo(), true, `${type} ${rotation} undo`);
                    assert.deepEqual(f.engine.getSerializedDocument(), before);
                    assert.equal(f.engine.applyRedo(), true);
                    assert.deepEqual(f.engine.getSerializedDocument(), after);
                }
            }
        }

        assert.deepEqual(f.errors, []);
    },
);

test(
    "disabled drag panning leaves clicks unconsumed and still permits hand-tool pinch zoom",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "hand",
            },
            viewport: {
                pan: {
                    dragPan: {
                        enabled: false,
                    },
                },
            },
        });
        const down = f.pointer("pointerdown", 100, 100);

        assert.equal(down.defaultPrevented, false);
        f.pointer("pointerup", 200, 200);
        f.pointer("pointerdown", 100, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        f.pointer("pointerdown", 200, 100, {
            pointerId: 3,
            pointerType: "touch",
        });
        assert.equal(f.engine.getState().interaction, "pinching");
        f.pointer("pointermove", 300, 100, {
            pointerId: 3,
            pointerType: "touch",
        });
        assert.equal(f.engine.getState().camera.zoom, 2);
        f.pointer("pointerup", 300, 100, {
            pointerId: 3,
            pointerType: "touch",
        });
        f.pointer("pointerup", 100, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        f.engine.reset();

        f.engine.config.tools.activeTool = "draw";

        f.key("keydown", " ");
        f.pointer("pointerdown", 100, 100);
        f.pointer("pointerup", 200, 200);
        f.key("keyup", " ");
        assert.equal(f.engine.getState().shapes.length, 0);
    },
);

test(
    "rotated elongated ellipses distinguish tangent eraser hits from nearby misses",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: "eraser",
            },
            viewport: {
                camera: {
                    zoom: 16,
                },
            },
        });

        for (const [width, height, rotation] of [
            [2000, 20, 37],
            [20, 2000, 90],
            [1000, 700, 123],
        ]) {
            f.engine.clear();

            const id = f.engine.addShape({
                type: "ellipse",
                width: width,
                height: height,
                rotation: rotation,
            });
            const angle = Math.PI / 13, rx = width / 2, ry = height / 2;
            const x = rx + rx * Math.cos(angle), y = ry + ry * Math.sin(angle);
            const normalLength = Math.hypot(Math.cos(angle) / rx, Math.sin(angle) / ry);
            const nx = Math.cos(angle) / rx / normalLength, ny = Math.sin(angle) / ry / normalLength;
            const length = Math.max(width, height) * 2;

            for (const gap of [2, 0.5]) {
                const start = f.engine.getCanvasPointFromShape(id, x + nx * gap - ny * length, y + ny * gap + nx * length);
                const end = f.engine.getCanvasPointFromShape(id, x + nx * gap + ny * length, y + ny * gap - nx * length);

                f.pointer("pointerdown", start.x * 16, start.y * 16);
                f.pointer("pointerup", end.x * 16, end.y * 16);
                assert.equal(f.engine.getShape(id) === null, gap === 0.5, `${width} × ${height}, gap ${gap}`);
            }
        }
    },
);

for (const edge of [
    {
        name: "east",
        start: [200, 140],
        end: [175, 140],
        anchor: [0, 0.5],
    },
    {
        name: "west",
        start: [100, 140],
        end: [125, 140],
        anchor: [1, 0.5],
    },
    {
        name: "north",
        start: [150, 100],
        end: [150, 120],
        anchor: [0.5, 1],
    },
    {
        name: "south",
        start: [150, 180],
        end: [150, 160],
        anchor: [0.5, 0],
    },
]) {
    test(
        `Shift resizing inward from the ${edge.name} edge preserves the ratio and opposite midpoint`,
        function (t) {
            const f = createFixture(t, {
                alignment: {
                    snapping: {
                        enabled: false,
                    },
                },
            });
            const id = addRectangle(f);

            f.engine.setSelection([id]);

            const anchor = f.engine.getCanvasPointFromShape(id, edge.anchor[0] * 100, edge.anchor[1] * 80);

            f.pointer("pointerdown", ...edge.start);
            f.pointer("pointerup", ...edge.end, {
                shiftKey: true,
            });

            const shape = f.engine.getShape(id);

            assert.equal(shape.width, 75);
            assert.equal(shape.height, 60);
            validatePoint(f.engine.getCanvasPointFromShape(id, edge.anchor[0] * shape.width, edge.anchor[1] * shape.height), anchor);
        },
    );
}

test(
    "Shift and Alt shrink a rotated shape proportionally around its center",
    function (t) {
        const f = createFixture(t, {
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });
        const id = addRectangle(f, {
            rotation: 90,
        });

        f.engine.setSelection([id]);

        const center = f.engine.getCanvasPointFromShape(id, 50, 40);
        const handle = f.engine.getCanvasPointFromShape(id, 100, 40);

        f.pointer("pointerdown", handle.x, handle.y);
        f.pointer("pointerup", handle.x, handle.y - 12.5, {
            shiftKey: true,
            altKey: true,
        });

        const shape = f.engine.getShape(id);

        assert.equal(shape.width, 75);
        assert.equal(shape.height, 60);
        validatePoint(f.engine.getCanvasPointFromShape(id, 37.5, 30), center);
    },
);

for (const reflection of [
    {
        name: "horizontal",
        start: [600, 200],
        end: [-600, 200],
        sign: [-1, 1],
    },
    {
        name: "vertical",
        start: [300, 400],
        end: [300, -400],
        sign: [1, -1],
    },
    {
        name: "both axes",
        start: [600, 400],
        end: [-600, -400],
        sign: [-1, -1],
    },
]) {
    test(
        `selection reflection across ${reflection.name} keeps rotated arrow endpoints and history`,
        function (t) {
            const f = createFixture(t, {
                alignment: {
                    snapping: {
                        enabled: false,
                    },
                },
            });
            const arrow = f.engine.addShape({
                type: "arrow",
                x: 100,
                y: 100,
                width: 100,
                height: 50,
                rotation: 90,
            });
            const other = addRectangle(f, {
                x: 0,
                y: 0,
                width: 600,
                height: 400,
            });

            f.engine.setSelection([arrow, other]);
            f.engine.clearHistory();

            const before = f.engine.getSerializedDocument();

            f.pointer("pointerdown", ...reflection.start);
            f.pointer("pointerup", ...reflection.end);

            const shape = f.engine.getShape(arrow);

            validatePoint(f.engine.getCanvasPointFromShape(arrow, shape.points[0].x, shape.points[0].y), {
                x: 175 * reflection.sign[0],
                y: 75 * reflection.sign[1],
            });
            validatePoint(f.engine.getCanvasPointFromShape(arrow, shape.points[1].x, shape.points[1].y), {
                x: 125 * reflection.sign[0],
                y: 175 * reflection.sign[1],
            });
            assert.equal(f.engine.getState().undoCount, 1);
            f.engine.applyUndo();
            assert.deepEqual(f.engine.getSerializedDocument(), before);
        },
    );
}

test(
    "reflection preserves the tip of an arrow rotated between the cardinal axes",
    function (t) {
        const f = createFixture(t, {
            alignment: {
                snapping: {
                    enabled: false,
                },
            },
        });
        const arrow = f.engine.addShape({
            type: "arrow",
            x: 100,
            y: 100,
            width: 100,
            height: 50,
            rotation: 45,
        });
        const other = addRectangle(f, {
            x: 0,
            y: 0,
            width: 600,
            height: 400,
        });

        f.engine.setSelection([arrow, other]);

        f.pointer("pointerdown", 600, 200);
        f.pointer("pointerup", -600, 200);

        const shape = f.engine.getShape(arrow);

        validatePoint(f.engine.getCanvasPointFromShape(arrow, shape.points[1].x, shape.points[1].y), {
            x: -167.6776695296637,
            y: 178.03300858899107,
        });
        assert.equal(shape.rotation, 315);
    },
);

for (const movement of [
    {
        axis: "x",
        end: [183, 144],
        locked: "y",
        expected: 103,
    },
    {
        axis: "y",
        end: [154, 173],
        locked: "x",
        expected: 103,
    },
]) {
    test(
        `Shift dragging on ${movement.axis} prevents grid and shape snaps on the locked axis`,
        function (t) {
            const f = createFixture(t, {
                grid: {
                    enabled: true,
                },
            });
            const id = addRectangle(f, {
                x: 103,
                y: 103,
            });

            addRectangle(f, {
                x: 407,
                y: 107,
            });
            f.engine.clearHistory();

            f.pointer("pointerdown", 153, 143);
            f.pointer("pointermove", ...movement.end, {
                shiftKey: true,
            });

            assert.equal(f.engine.getShape(id)[movement.locked], movement.expected);
            assert.ok(f.engine
                .getState().snapLines
                .every(function (line) { return (line.axis === movement.axis); }),
            );
            f.pointer("pointerup", ...movement.end, {
                shiftKey: true,
            });
            assert.equal(f.engine.getState().undoCount, 1);
            f.engine.applyUndo();
            validatePoint(f.engine.getShape(id), {
                x: 103,
                y: 103,
            });
        },
    );
}

test(
    "keyboard nudges detach external arrow bindings and undo restores the connection",
    function (t) {
        const f = createFixture(t);
        const a = addRectangle(f), b = addRectangle(f, {
            x: 400,
        });
        const bindings = {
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
        };
        const id = f.engine.addShape({
            type: "arrow",
            bindings: bindings,
        });

        f.engine.setSelection([id]);
        f.engine.clearHistory();

        f.key("keydown", "ArrowRight");
        f.key("keydown", "ArrowRight", {
            repeat: true,
        });
        f.key("keyup", "ArrowRight");

        assert.equal(f.engine.getShape(id).x, 152);
        assert.deepEqual(f.engine.getShape(id).bindings, {
            start: null,
            end: null,
        });
        assert.equal(f.engine.getState().undoCount, 1);
        f.engine.applyUndo();
        assert.equal(f.engine.getShape(id).x, 150);
        assert.deepEqual(f.engine.getShape(id).bindings, bindings);
        f.engine.applyRedo();
        assert.equal(f.engine.getShape(id).x, 152);
    },
);

test(
    "keyboard movement preserves arrow bindings to targets inside the selection",
    function (t) {
        const f = createFixture(t);
        const target = addRectangle(f);
        const binding = {
            shapeId: target,
            anchorX: 0.5,
            anchorY: 0.5,
        };
        const id = f.engine.addShape({
            type: "arrow",
            bindings: {
                start: binding,
                end: null,
            },
        });

        f.engine.setSelection([id, target]);

        const before = f.engine.getShape(id);

        f.key("keydown", "ArrowDown", {
            shiftKey: true,
        });
        f.key("keyup", "ArrowDown");

        assert.equal(f.engine.getShape(target).y, 110);
        assert.equal(f.engine.getShape(id).y, before.y + 10);
        assert.deepEqual(f.engine.getShape(id).bindings.start, binding);
    },
);

test(
    "hollow elongated ellipses use the actual outline distance and viewport tolerance",
    function (t) {
        const f = createFixture(t, {
            shapes: {
                lock: {
                    icon: {
                        enabled: false,
                    },
                },
                label: {
                    enabled: false,
                },
                groupLabel: {
                    enabled: false,
                },
            },
        });
        const id = f.engine.addShape({
            type: "ellipse",
            width: 1000,
            height: 200,
            style: {
                fill: "transparent",
                strokeWidth: 2,
            },
        });

        assert.equal(f.engine.getShapeAtPoint(996, 100, 0), null);
        assert.equal(f.engine.getShapeAtPoint(999.5, 100, 0), id);
        assert.equal(f.engine.getShapeAtPoint(500, 100, 0), null);
        assert.equal(f.engine.getShapeAtPoint(900, 100, 50), null);
        assert.equal(f.engine.getShapeAtPoint(900, 100, 58), id);

        f.engine.config.viewport.camera = {
            zoom: 0.5,
        };

        assert.equal(f.engine.getShapeAtPoint(995.2, 100, 2), id);

        f.engine.config.viewport.camera = {
            zoom: 2,
        };

        assert.equal(f.engine.getShapeAtPoint(995.2, 100, 2), null);
        f.engine.setShape(id, {
            style: {
                fill: "red",
            },
        });
        assert.equal(f.engine.getShapeAtPoint(500, 100, 0), id);
    },
);

for (const ellipse of [
    {
        name: "wide",
        width: 1000,
        height: 200,
        rotation: 0,
    },
    {
        name: "tall and rotated",
        width: 200,
        height: 1000,
        rotation: 35,
    },
]) {
    test(
        `outline distance is accurate off the axes of a ${ellipse.name} ellipse`,
        function (t) {
            const f = createFixture(t);
            const id = f.engine.addShape({
                type: "ellipse",
                width: ellipse.width,
                height: ellipse.height,
                rotation: ellipse.rotation,
                style: {
                    fill: "transparent",
                    strokeWidth: 2,
                },
            });
            const x = ellipse.width / 2 + ellipse.width / (2 * Math.SQRT2), y = ellipse.height / 2 + ellipse.height / (2 * Math.SQRT2);
            const length = Math.hypot(1 / ellipse.width, 1 / ellipse.height);
            const nx = 1 / ellipse.width / length, ny = 1 / ellipse.height / length;

            for (const offset of [-3, 3]) {
                const point = f.engine.getCanvasPointFromShape(id, x + nx * offset, y + ny * offset);

                assert.equal(f.engine.getShapeAtPoint(point.x, point.y, 1), null);
            }

            const near = f.engine.getCanvasPointFromShape(id, x + nx / 2, y + ny / 2);

            assert.equal(f.engine.getShapeAtPoint(near.x, near.y, 0), id);
        },
    );
}

test(
    "wheel modes and zoom gates separate user navigation from programmatic camera changes",
    function (t) {
        const f = createFixture(t, {
            viewport: {
                wheel: {
                    mode: "none",
                },
            },
        });

        function wheel(values = {}) {
            return f.dispatch(f.canvas, "wheel", {
                deltaX: 12,
                deltaY: 20,
                deltaMode: 0,
                clientX: 110,
                clientY: 120,
                ctrlKey: false,
                metaKey: false,
                ...values,
            });
        }

        assert.equal(wheel({
            ctrlKey: true,
        }).defaultPrevented, false);
        assert.deepEqual(f.engine.getState().camera, {
            x: 0,
            y: 0,
            zoom: 1,
        });

        f.engine.config.viewport = {
            wheel: {
                mode: "zoom",
            },
            zoom: {
                enabled: false,
            },
        };

        assert.equal(wheel().defaultPrevented, false);
        assert.equal(f.key("keydown", "+").defaultPrevented, false);
        f.engine.zoomIn();
        assert.equal(f.engine.getState().camera.zoom, 1.25);

        f.engine.config.viewport = {
            camera: {
                x: 0,
                y: 0,
                zoom: 1,
            },
            wheel: {
                mode: "pan",
            },
            pan: {
                dragPan: {
                    enabled: false,
                },
            },
        };

        assert.equal(wheel().defaultPrevented, true);
        assert.deepEqual(f.engine.getState().camera, {
            x: -12,
            y: -20,
            zoom: 1,
        });

        f.engine.config.viewport.pan.enabled = false;

        assert.equal(wheel().defaultPrevented, false);

        f.engine.config.viewport.camera.x = 99;

        assert.equal(f.engine.getState().camera.x, 99);

        f.engine.config.viewport = {
            wheel: {
                mode: "zoom",
            },
            zoom: {
                enabled: true,
                pinch: {
                    enabled: false,
                },
            },
        };

        assert.equal(wheel({
            ctrlKey: true,
        }).defaultPrevented, false);
        assert.equal(wheel().defaultPrevented, true);
    },
);

test(
    "zoom and pan gates govern pinch movement and cancel gestures when disabled",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: null,
            },
            viewport: {
                pan: {
                    enabled: false,
                },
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
        f.pointer("pointermove", 110, 100, {
            pointerId: 1,
            pointerType: "touch",
        });
        f.pointer("pointermove", 210, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        assert.deepEqual(f.engine.getState().camera, {
            x: 0,
            y: 0,
            zoom: 1,
        });
        f.pointer("pointermove", 310, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        assert.equal(f.engine.getState().camera.zoom, 2);

        f.engine.config.viewport.zoom.enabled = false;

        assert.equal(f.engine.getState().interaction, "idle");
        f.pointer("pointerup", 110, 100, {
            pointerId: 1,
            pointerType: "touch",
        });
        f.pointer("pointerup", 310, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        f.pointer("pointerdown", 100, 100, {
            pointerId: 1,
            pointerType: "touch",
        });
        f.pointer("pointerdown", 200, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        assert.equal(f.engine.getState().interaction, "idle");

        f.engine.config.viewport = {
            pan: {
                enabled: true,
            },
            zoom: {
                enabled: true,
            },
        };
        f.engine.config.tools.activeTool = "hand";

        f.pointer("pointerdown", 100, 100);
        f.pointer("pointermove", 200, 200);
        assert.equal(f.engine.getState().interaction, "panning");

        f.engine.config.viewport.pan.dragPan.enabled = false;

        assert.equal(f.engine.getState().interaction, "idle");
    },
);

test(
    "grid snapping and alignment snapping independently control drag placement and guides",
    function (t) {
        for (const [gridEnabled, gridSnapping, alignment, expectedX, guides] of [
            [true, true, false, 200, false],
            [true, false, false, 197, false],
            [false, true, false, 197, false],
            [false, false, true, 200, true],
            [true, true, true, 200, true],
        ]) {
            const f = createFixture(t, {
                grid: {
                    enabled: gridEnabled,
                    size: 20,
                    snapping: {
                        enabled: gridSnapping,
                    },
                },
                alignment: {
                    snapping: {
                        enabled: alignment,
                    },
                },
            });
            const source = addRectangle(f);

            addRectangle(f, {
                x: 300,
                y: 250,
            });
            f.pointer("pointerdown", 120, 120);
            f.pointer("pointermove", 217, 160);
            assert.equal(f.engine.getShape(source).x, expectedX);
            assert.equal(f.engine.getState().snapLines.length > 0, guides);

            f.engine.config.alignment.snapping.enabled = false;

            assert.deepEqual(f.engine.getState().snapLines, []);
        }
    },
);

test(
    "nested double-click overrides replace native behavior and omission restores it",
    function (t) {
        const f = createFixture(t);
        const id = addRectangle(f);
        const calls = [];

        f.engine.config.events.onLabelDoubleClick = function (value) { return (calls.push(value)); };
        const click = {
            clientX: 170,
            clientY: 160,
            button: 0,
        };

        f.dispatch(f.canvas, "dblclick", click);
        assert.deepEqual(calls, [id]);
        assert.notEqual(f.editors[1].style.display, "block");

        f.engine.config.events = {
            onLabelDoubleClick: undefined,
        };

        f.dispatch(f.canvas, "dblclick", click);
        assert.equal(f.editors[1].style.display, "block");
        f.engine.resetInteraction();

        f.engine.config.readOnly = true;
        f.engine.config.events.onLabelDoubleClick = function (value) { return (calls.push(value)); };

        f.dispatch(f.canvas, "dblclick", click);
        assert.deepEqual(calls, [id, id]);
        assert.notEqual(f.editors[1].style.display, "block");
    },
);

test(
    "disabling panning midway through pinch keeps the current camera anchor",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: null,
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
        f.pointer("pointermove", 120, 100, {
            pointerId: 1,
            pointerType: "touch",
        });
        f.pointer("pointermove", 220, 100, {
            pointerId: 2,
            pointerType: "touch",
        });

        const before = f.engine.getState().camera;

        assert.equal(before.x, 20);

        f.engine.config.viewport.pan.enabled = false;

        f.pointer("pointermove", 130, 100, {
            pointerId: 1,
            pointerType: "touch",
        });
        f.pointer("pointermove", 230, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        assert.deepEqual(f.engine.getState().camera, before);
        f.pointer("pointermove", 330, 100, {
            pointerId: 2,
            pointerType: "touch",
        });
        assert.equal(f.engine.getState().camera.zoom, 2);
    },
);

test(
    "no active tool prevents native cut and paste while document APIs remain available",
    function (t) {
        const f = createFixture(t, {
            tools: {
                activeTool: null,
            },
        });
        const id = addRectangle(f);

        f.engine.setSelection([id]);

        const serialized = JSON.stringify(f.engine.getClipboard());
        const clipboardData = {
            getData: function () { return (serialized); },

            setData() {},
        };

        assert.equal(f.dispatch(f.canvas, "cut", {
            clipboardData: clipboardData,
        }).defaultPrevented, false);
        assert.equal(f.dispatch(f.canvas, "paste", {
            clipboardData: clipboardData,
        }).defaultPrevented, false);
        assert.deepEqual(f.engine
            .getState().shapes
            .map(function (shape) { return (shape.id); }), [id]);
        assert.equal(f.engine.addClipboardShapes(serialized).length, 1);

        f.engine.config.tools.activeTool = "select";

        assert.equal(f.dispatch(f.canvas, "paste", {
            clipboardData: clipboardData,
        }).defaultPrevented, true);
        assert.equal(f.engine.getState().shapes.length, 3);
    },
);
