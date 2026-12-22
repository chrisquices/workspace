import { setConfigPath, getConfigPath } from "../../shared/tests/config-path.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "./helpers.ts";

function createViewport(fixture) {
    const viewport = new EventTarget();

    viewport.ownerDocument = fixture.document;
    viewport.getBoundingClientRect = function () {
        return {
            left: 0,
            top: 0,
            width: 600,
            height: 400,
        };
    };
    return viewport;
}

test(
    "reactive view config owns its input and follows view actions",
    function (t) {
        const pan = {
            x: 30,
            y: 40,
        };
        const f = createFixture(t, {
            viewport: {
                zoom: {
                    value: 2,
                },
                pan: {
                    offset: pan,
                },
                rotation: {
                    value: 450,
                },
                flip: {
                    horizontal: {
                        enabled: true,
                    },
                },
            },
        });

        assert.equal(f.engine.config.viewport.zoom.value, 2);
        assert.equal(f.engine.config.viewport.rotation.value, 90);
        assert.equal(f.engine.getState().flipX, true);

        pan.x = 500;

        assert.equal(f.engine.config.viewport.pan.offset.x, 30);

        f.engine.config.viewport.pan.offset.x = 100;

        assert.equal(f.engine.getState().offsetX, 100);
        assert.equal(f.engine.getState().offsetY, 40);
        f.engine.zoomIn();
        assert.equal(f.engine.config.viewport.zoom.value, 2.5);
        f.engine.rotateClockwise();
        assert.equal(f.engine.config.viewport.rotation.value, 180);
        f.engine.toggleFlipHorizontal();
        assert.equal(f.engine.config.viewport.flip.horizontal.enabled, false);

        f.engine.config.viewport.fit = "cover";

        assert.equal(f.engine.getState().scale, f.engine.getState().fillScale);
    },
);
test(
    "invalid config writes preserve view, history and notifications",
    function (t) {
        const f = createFixture(t);
        const before = f.engine.getState();
        const beforePan = {
            ...f.engine.config.viewport.pan.offset,
        };

        for (const [key, value] of [
            ["document.width", 0],
            ["document.height", Infinity],
            ["document.background", null],
            ["viewport.zoom.value", NaN],
            [
                "viewport.pan.offset",
                {
                    x: Infinity,
                    y: 0,
                },
            ],
            ["viewport.rotation.value", Infinity],
            ["viewport.fit", "stretch"],
            ["viewport.zoom.min", 0],
            ["viewport.zoom.max", 0],
            ["viewport.zoom.step", 1],
            ["viewport.rotation.step", 0],
            ["viewport.pan.bounds", "outside"],
            ["viewport.zoom.wheel.enabled", 1],
            ["events.onChange", true],
            ["events.onError", true],
            ["src", null],
            [
                "viewport.element",
                createViewport({
                    document: new EventTarget(),
                }),
            ],
        ]) {
            assert.throws(function () { setConfigPath(f.engine.config, key, value); }, TypeError);
        }

        assert.throws(function () { f.engine.config.viewport.pan.offset.y = NaN; }, TypeError);
        assert.deepEqual({
            ...f.engine.config.viewport.pan.offset,
        }, beforePan);
        assert.deepEqual(f.engine.getState(), before);
        assert.equal(f.events.length, 0);
    },
);
test(
    "an explicit startup view survives the first image load with configured or intrinsic dimensions",
    function (t) {
        for (const dimensions of [
            {},
            {
                document: {
                    width: undefined,
                    height: undefined,
                },
            },
        ]) {
            const f = createFixture(t, {
                ...dimensions,
                viewport: {
                    zoom: {
                        value: 2,
                    },
                    pan: {
                        offset: {
                            x: 30,
                            y: 40,
                        },
                    },
                },
            }, {
                image: {
                    complete: false,
                    naturalWidth: 0,
                    naturalHeight: 0,
                },
            });

            assert.equal(f.engine.config.viewport.zoom.value, 2);
            Object.assign(f.image, {
                complete: true,
                naturalWidth: 1000,
                naturalHeight: 800,
            });
            f.dispatch(f.image, "load");
            assert.equal(f.engine.config.viewport.zoom.value, 2);
            assert.deepEqual({
                ...f.engine.config.viewport.pan.offset,
            }, {
                x: 30,
                y: 40,
            });
            assert.equal(f.engine.getState().canvasWidth, 1000);
            assert.equal(f.engine.getState().canvasHeight, 800);
        }
    },
);
test(
    "live limits clamp manual navigation and flags gate native input",
    function (t) {
        const f = createFixture(t);

        f.engine.config.viewport.zoom.value = 4;
        f.engine.config.viewport.zoom.max = 1;

        assert.equal(f.engine.config.viewport.zoom.value, 1);

        f.engine.config.viewport.zoom.value = 0.1;
        f.engine.config.viewport.zoom.min = 0.5;

        assert.equal(f.engine.config.viewport.zoom.value, 0.5);

        f.engine.config.viewport.zoom.wheel.enabled = false;

        f.dispatch(f.viewport, "wheel", {
            deltaY: -100,
            clientX: 100,
            clientY: 100,
        });
        assert.equal(f.engine.config.viewport.zoom.value, 0.5);

        f.engine.config.shortcuts.enabled = false;

        f.dispatch(f.viewport, "keydown", {
            key: "+",
        });
        assert.equal(f.engine.config.viewport.zoom.value, 0.5);

        f.engine.config.shortcuts.enabled = true;

        f.dispatch(f.viewport, "keydown", {
            key: "+",
        });
        assert.equal(f.engine.config.viewport.zoom.value, 0.625);
    },
);
test(
    "viewport changes detach old listeners and recover when observing fails",
    function (t) {
        const f = createFixture(t);
        const next = createViewport(f);
        const observed = [];
        const disconnected = [];

        f.document.defaultView.ResizeObserver = function () {
            let target;

            return {
                observe(value) {
                    target = value;

                    if (value.invalid) {
                        throw new Error("Cannot observe viewport");
                    }

                    observed.push(value);
                },

                disconnect() { disconnected.push(target); },
            };
        };
        f.engine.config.viewport.element = next;

        assert.equal(f.engine.getState().viewportWidth, 600);

        const zoom = f.engine.config.viewport.zoom.value;

        f.dispatch(f.viewport, "keydown", {
            key: "+",
        });
        assert.equal(f.engine.config.viewport.zoom.value, zoom);
        f.dispatch(next, "keydown", {
            key: "+",
        });
        assert.ok(f.engine.config.viewport.zoom.value > zoom);

        const invalid = createViewport(f);

        invalid.invalid = true;

        assert.throws(function () { f.engine.config.viewport.element = invalid; }, /Cannot observe/);
        assert.equal(f.engine.config.viewport.element, next);
        assert.ok(disconnected.includes(invalid));
        assert.equal(observed.at(-1), next);
        f.engine.destroy();
        assert.equal(disconnected.at(-1), next);
    },
);
test(
    "source and viewport updates wait for gestures while independent settings apply",
    function (t) {
        const f = createFixture(t);
        const next = createViewport(f);

        f.dispatchPointer("pointerdown", 1, 100, 100);

        f.engine.config.src = "asset:first";
        f.engine.config.src = "asset:latest";
        f.engine.config.viewport.element = next;
        f.engine.config.viewport.rotation.step = 45;

        assert.equal(f.image.src, "asset:image");
        assert.equal(f.engine.getState().viewportWidth, 900);
        assert.equal(f.engine.config.viewport.rotation.step, 45);
        assert.equal(f.engine.config.src, "asset:latest");
        f.dispatchPointer("pointerup", 1, 100, 100);
        assert.equal(f.image.src, "asset:latest");
        assert.equal(f.engine.getState().viewportWidth, 600);
    },
);
test(
    "disabling a gesture releases captures and applies its pending source",
    function (t) {
        const f = createFixture(t);
        const released = [];

        f.viewport.setPointerCapture = function () { };
        f.viewport.releasePointerCapture = function (id) { released.push(id); };

        f.dispatchPointer("pointerdown", 7, 100, 100);

        f.engine.config.src = "asset:next";
        f.engine.config.viewport.pan.dragPan.enabled = false;

        assert.deepEqual(released, [7]);
        assert.equal(f.image.src, "asset:next");
    },
);
test(
    "an unchanged disabled flag does not interrupt another active gesture",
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

        f.dispatchPointer("pointerdown", 1, 100, 100);
        f.dispatchPointer("pointerdown", 2, 200, 100);

        f.engine.config.src = "asset:next";
        f.engine.config.viewport.pan.dragPan.enabled = false;

        assert.equal(f.image.src, "asset:image");
        f.dispatchPointer("pointerup", 1, 100, 100);
        assert.equal(f.image.src, "asset:image");
        f.dispatchPointer("pointerup", 2, 200, 100);
        assert.equal(f.image.src, "asset:next");
    },
);

for (const action of ["commitTransaction", "cancelTransaction"]) {
    test(
        "source writes wait for " + action + " while document edits remain transactional",
        function (t) {
            const f = createFixture(t);

            f.engine.beginTransaction();

            f.engine.config.document.background = "white";

            assert.equal(f.engine.getState().canvasBackground, "white");

            f.engine.config.src = "asset:first";
            f.engine.config.src = "asset:latest";

            assert.equal(f.image.src, "asset:image");
            f.engine[action]();
            assert.equal(f.image.src, "asset:latest");
            assert.equal(f.engine.config.document.background, action === "commitTransaction" ? "white" : "transparent");

            if (action === "commitTransaction") {
                f.engine.undo();
                assert.equal(f.engine.config.document.background, "transparent");
            }
        },
    );
}

test(
    "an unloaded document accepts a dimension pair in either assignment order",
    function (t) {
        for (const order of [
            ["document.width", "document.height"],
            ["document.height", "document.width"],
        ]) {
            const f = createFixture(t, {
                document: {
                    width: undefined,
                    height: undefined,
                },
            }, {
                image: {
                    complete: false,
                    naturalWidth: 0,
                    naturalHeight: 0,
                    src: "",
                },
            });

            setConfigPath(f.engine.config, order[0], 100);
            setConfigPath(f.engine.config, order[0], 200);
            assert.equal(f.engine.getState().canvasWidth, 0);
            assert.equal(f.engine.getState().canvasHeight, 0);
            setConfigPath(f.engine.config, order[1], 300);
            assert.equal(getConfigPath(f.engine.config, order[0]), 200);
            assert.equal(getConfigPath(f.engine.config, order[1]), 300);
            assert.equal(f.events.length, 1);
            assert.equal(f.engine.undo(), true);
            assert.equal(f.engine.config.document.width, 0);
            assert.equal(f.engine.config.document.height, 0);
        }
    },
);
test(
    "callbacks can be replaced or removed without restarting the engine",
    function (t) {
        const f = createFixture(t, {
            events: {
                onChange: undefined,
            },
        });
        const changes = [];
        const failures = [];

        f.engine.config.events.onChange = function (state) { changes.push(state.offsetX); };
        f.engine.config.events.onError = function (error) { failures.push(error.id); };
        f.engine.config.viewport.pan.offset.x = 10;

        assert.deepEqual(changes, [10]);
        f.dispatch(f.image, "error");
        assert.deepEqual(failures, ["image-load-failed"]);

        f.engine.config.events.onChange = undefined;
        f.engine.config.events.onError = undefined;
        f.engine.config.viewport.pan.offset.x = 20;

        assert.deepEqual(changes, [10, 10]);

        f.engine.config.src = "";

        assert.equal(f.engine.config.src, "");
        assert.equal(f.engine.getState().loading, false);
    },
);
test(
    "viewport replacement stays protected until a fullscreen request and exit finish",
    async function (t) {
        const f = createFixture(t);
        const next = createViewport(f);
        let resolve;

        f.viewport.requestFullscreen = function () { return new Promise(function (done) { resolve = done; }); };
        const request = f.engine.enterFullscreen();

        f.engine.config.viewport.element = next;

        assert.equal(f.engine.getState().viewportWidth, 900);

        f.document.fullscreenElement = f.viewport;

        f.dispatch(f.document, "fullscreenchange");
        resolve();
        assert.equal(await request, true);
        assert.equal(f.engine.getState().viewportWidth, 900);
        assert.equal(await f.engine.exitFullscreen(), true);
        assert.equal(f.engine.getState().viewportWidth, 600);
    },
);
test(
    "a rejected fullscreen request releases the pending viewport",
    async function (t) {
        const f = createFixture(t);
        let reject;

        f.viewport.requestFullscreen = function () { return new Promise(function (_resolve, fail) { reject = fail; }); };
        const request = f.engine.enterFullscreen();
        const next = createViewport(f);

        f.engine.config.viewport.element = next;

        reject(new Error("Fullscreen denied"));
        assert.equal(await request, false);
        assert.equal(f.engine.config.viewport.element, next);
        assert.equal(f.engine.getState().viewportWidth, 600);
    },
);
test(
    "destroy discards protected writes and makes later config assignments inert",
    function (t) {
        const f = createFixture(t);

        f.dispatchPointer("pointerdown", 1, 100, 100);

        f.engine.config.src = "asset:pending";

        f.engine.destroy();

        const before = f.engine.getState();

        f.engine.config.src = "asset:later";
        f.engine.config.viewport.zoom.value = 4;

        f.dispatchPointer("pointerup", 1, 100, 100);
        assert.equal(f.image.src, "asset:image");
        assert.deepEqual(f.engine.getState(), before);
    },
);

test(
    "fullscreen protection leaves independent settings live and queued viewports preserve subsequent view changes",
    async function (t) {
        const f = createFixture(t);
        const next = createViewport(f);

        f.viewport.requestFullscreen = async function () { f.document.fullscreenElement = f.viewport; };

        assert.equal(await f.engine.enterFullscreen(), true);

        f.engine.config.viewport.element = next;
        f.engine.config.viewport.zoom.value = 2;
        f.engine.config.viewport.pan.offset = {
            x: 40,
            y: 50,
        };

        assert.equal(f.engine.getState().scale, 2);
        assert.equal(f.engine.getState().offsetX, 40);
        assert.equal(f.engine.getState().viewportWidth, 900);

        f.document.fullscreenElement = null;

        f.dispatch(f.document, "fullscreenchange");
        assert.equal(f.engine.getState().viewportWidth, 600);
        assert.equal(f.engine.getState().scale, 2);
        assert.equal(f.engine.getState().offsetX, 40);
        assert.equal(f.engine.getState().offsetY, 50);
    },
);

test(
    "a queued viewport replacement preserves pan movement made by the active gesture",
    function (t) {
        const f = createFixture(t, {
            viewport: {
                zoom: {
                    value: 2,
                },
            },
        });

        f.dispatchPointer("pointerdown", 1, 100, 100);

        f.engine.config.viewport.element = createViewport(f);

        f.dispatchPointer("pointermove", 1, 140, 150);

        const moved = f.engine.getState();

        f.dispatchPointer("pointerup", 1, 140, 150);
        assert.equal(f.engine.getState().offsetX, moved.offsetX);
        assert.equal(f.engine.getState().offsetY, moved.offsetY);
        assert.equal(f.engine.getState().scale, moved.scale);
    },
);
