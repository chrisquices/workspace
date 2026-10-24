import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createFixture} from './helpers.ts';

function createViewport(fixture) {
    const viewport = new EventTarget();
    viewport.ownerDocument = fixture.document;
    viewport.getBoundingClientRect = function () {
        return {left: 0, top: 0, width: 600, height: 400};
    };
    return viewport;
}

test('reactive view config owns its input and follows view actions', function (t) {
    const pan = {x: 30, y: 40};
    const f = createFixture(t, {zoom: 2, pan: pan, rotation: 450, flipHorizontalEnabled: true});
    assert.equal(f.engine.config.zoom, 2);
    assert.equal(f.engine.config.rotation, 90);
    assert.equal(f.engine.getState().flipX, true);
    pan.x = 500;
    assert.equal(f.engine.config.pan.x, 30);
    f.engine.config.pan.x = 100;
    assert.equal(f.engine.getState().offsetX, 100);
    assert.equal(f.engine.getState().offsetY, 40);
    f.engine.zoomIn();
    assert.equal(f.engine.config.zoom, 2.5);
    f.engine.rotateClockwise();
    assert.equal(f.engine.config.rotation, 180);
    f.engine.toggleFlipHorizontal();
    assert.equal(f.engine.config.flipHorizontalEnabled, false);
    f.engine.config.fitMode = 'cover';
    assert.equal(f.engine.getState().scale, f.engine.getState().fillScale);
});

test('invalid config writes preserve view, history and notifications', function (t) {
    const f = createFixture(t);
    const before = f.engine.getState();
    const beforePan = {...f.engine.config.pan};
    for (const [key, value] of [
        ['canvasWidth', 0], ['canvasHeight', Infinity], ['canvasBackgroundColor', null],
        ['zoom', NaN], ['pan', {x: Infinity, y: 0}], ['rotation', Infinity],
        ['fitMode', 'stretch'], ['minZoom', 0], ['maxZoom', 0], ['zoomStep', 1],
        ['rotationStep', 0], ['panBounds', 'outside'], ['wheelZoomEnabled', 1],
        ['onChange', true], ['onError', true], ['src', undefined],
        ['viewport', createViewport({document: new EventTarget()})],
    ]) {
        assert.throws(function () {f.engine.config[key] = value;}, TypeError);
    }
    assert.throws(function () {f.engine.config.pan.y = NaN;}, TypeError);
    assert.deepEqual({...f.engine.config.pan}, beforePan);
    assert.deepEqual(f.engine.getState(), before);
    assert.equal(f.events.length, 0);
});

test('an explicit startup view survives the first image load with configured or intrinsic dimensions', function (t) {
    for (const dimensions of [{}, {canvasWidth: undefined, canvasHeight: undefined}]) {
        const f = createFixture(t, {...dimensions, zoom: 2, pan: {x: 30, y: 40}}, {image: {complete: false, naturalWidth: 0, naturalHeight: 0}});
        assert.equal(f.engine.config.zoom, 2);
        Object.assign(f.image, {complete: true, naturalWidth: 1000, naturalHeight: 800});
        f.dispatch(f.image, 'load');
        assert.equal(f.engine.config.zoom, 2);
        assert.deepEqual({...f.engine.config.pan}, {x: 30, y: 40});
        assert.equal(f.engine.getState().canvasWidth, 1000);
        assert.equal(f.engine.getState().canvasHeight, 800);
    }
});

test('live limits clamp manual navigation and flags gate native input', function (t) {
    const f = createFixture(t);
    f.engine.config.zoom = 4;
    f.engine.config.maxZoom = 1;
    assert.equal(f.engine.config.zoom, 1);
    f.engine.config.zoom = 0.1;
    f.engine.config.minZoom = 0.5;
    assert.equal(f.engine.config.zoom, 0.5);
    f.engine.config.wheelZoomEnabled = false;
    f.dispatch(f.viewport, 'wheel', {deltaY: -100, clientX: 100, clientY: 100});
    assert.equal(f.engine.config.zoom, 0.5);
    f.engine.config.keyboardShortcutsEnabled = false;
    f.dispatch(f.viewport, 'keydown', {key: '+'});
    assert.equal(f.engine.config.zoom, 0.5);
    f.engine.config.keyboardShortcutsEnabled = true;
    f.dispatch(f.viewport, 'keydown', {key: '+'});
    assert.equal(f.engine.config.zoom, 0.625);
});

test('viewport changes detach old listeners and recover when observing fails', function (t) {
    const f = createFixture(t);
    const next = createViewport(f);
    const observed = [];
    const disconnected = [];
    f.document.defaultView.ResizeObserver = function () {
        let target;
        return {
            observe(value) {
                target = value;
                if (value.invalid) throw new Error('Cannot observe viewport');
                observed.push(value);
            },
            disconnect() {disconnected.push(target);},
        };
    };
    f.engine.config.viewport = next;
    assert.equal(f.engine.getState().viewportWidth, 600);
    const zoom = f.engine.config.zoom;
    f.dispatch(f.viewport, 'keydown', {key: '+'});
    assert.equal(f.engine.config.zoom, zoom);
    f.dispatch(next, 'keydown', {key: '+'});
    assert.ok(f.engine.config.zoom > zoom);
    const invalid = createViewport(f);
    invalid.invalid = true;
    assert.throws(function () {f.engine.config.viewport = invalid;}, /Cannot observe/);
    assert.equal(f.engine.config.viewport, next);
    assert.ok(disconnected.includes(invalid));
    assert.equal(observed.at(-1), next);
    f.engine.destroy();
    assert.equal(disconnected.at(-1), next);
});

test('source and viewport updates wait for gestures while independent settings apply', function (t) {
    const f = createFixture(t);
    const next = createViewport(f);
    f.dispatchPointer('pointerdown', 1, 100, 100);
    f.engine.config.src = 'asset:first';
    f.engine.config.src = 'asset:latest';
    f.engine.config.viewport = next;
    f.engine.config.rotationStep = 45;
    assert.equal(f.image.src, 'asset:image');
    assert.equal(f.engine.getState().viewportWidth, 900);
    assert.equal(f.engine.config.rotationStep, 45);
    assert.equal(f.engine.config.src, 'asset:latest');
    f.dispatchPointer('pointerup', 1, 100, 100);
    assert.equal(f.image.src, 'asset:latest');
    assert.equal(f.engine.getState().viewportWidth, 600);
});

test('disabling a gesture releases captures and applies its pending source', function (t) {
    const f = createFixture(t);
    const released = [];
    f.viewport.setPointerCapture = function () {};
    f.viewport.releasePointerCapture = function (id) {released.push(id);};
    f.dispatchPointer('pointerdown', 7, 100, 100);
    f.engine.config.src = 'asset:next';
    f.engine.config.dragPanEnabled = false;
    assert.deepEqual(released, [7]);
    assert.equal(f.image.src, 'asset:next');
});

test('an unchanged disabled flag does not interrupt another active gesture', function (t) {
    const f = createFixture(t, {dragPanEnabled: false});
    f.dispatchPointer('pointerdown', 1, 100, 100);
    f.dispatchPointer('pointerdown', 2, 200, 100);
    f.engine.config.src = 'asset:next';
    f.engine.config.dragPanEnabled = false;
    assert.equal(f.image.src, 'asset:image');
    f.dispatchPointer('pointerup', 1, 100, 100);
    assert.equal(f.image.src, 'asset:image');
    f.dispatchPointer('pointerup', 2, 200, 100);
    assert.equal(f.image.src, 'asset:next');
});

for (const action of ['commitTransaction', 'cancelTransaction']) {
    test('source writes wait for ' + action + ' while document edits remain transactional', function (t) {
        const f = createFixture(t);
        f.engine.beginTransaction();
        f.engine.config.canvasBackgroundColor = 'white';
        assert.equal(f.engine.getState().canvasBackground, 'white');
        f.engine.config.src = 'asset:first';
        f.engine.config.src = 'asset:latest';
        assert.equal(f.image.src, 'asset:image');
        f.engine[action]();
        assert.equal(f.image.src, 'asset:latest');
        assert.equal(f.engine.config.canvasBackgroundColor, action === 'commitTransaction' ? 'white' : 'transparent');
        if (action === 'commitTransaction') {
            f.engine.undo();
            assert.equal(f.engine.config.canvasBackgroundColor, 'transparent');
        }
    });
}

test('an unloaded document accepts a dimension pair in either assignment order', function (t) {
    for (const order of [['canvasWidth', 'canvasHeight'], ['canvasHeight', 'canvasWidth']]) {
        const f = createFixture(t, {canvasWidth: undefined, canvasHeight: undefined}, {image: {complete: false, naturalWidth: 0, naturalHeight: 0, src: ''}});
        f.engine.config[order[0]] = 100;
        f.engine.config[order[0]] = 200;
        assert.equal(f.engine.getState().canvasWidth, 0);
        assert.equal(f.engine.getState().canvasHeight, 0);
        f.engine.config[order[1]] = 300;
        assert.equal(f.engine.config[order[0]], 200);
        assert.equal(f.engine.config[order[1]], 300);
        assert.equal(f.events.length, 1);
        assert.equal(f.engine.undo(), true);
        assert.equal(f.engine.config.canvasWidth, 0);
        assert.equal(f.engine.config.canvasHeight, 0);
    }
});

test('callbacks can be replaced or removed without restarting the engine', function (t) {
    const f = createFixture(t, {onChange: undefined});
    const changes = [];
    const failures = [];
    f.engine.config.onChange = function (state) {changes.push(state.offsetX);};
    f.engine.config.onError = function (error) {failures.push(error.id);};
    f.engine.config.pan.x = 10;
    assert.deepEqual(changes, [10]);
    f.dispatch(f.image, 'error');
    assert.deepEqual(failures, ['image-load-failed']);
    f.engine.config.onChange = undefined;
    f.engine.config.onError = undefined;
    f.engine.config.pan.x = 20;
    assert.deepEqual(changes, [10, 10]);
    f.engine.config.src = '';
    assert.equal(f.engine.config.src, '');
    assert.equal(f.engine.getState().loading, false);
});

test('viewport replacement stays protected until a fullscreen request and exit finish', async function (t) {
    const f = createFixture(t);
    const next = createViewport(f);
    let resolve;
    f.viewport.requestFullscreen = function () {return new Promise(function (done) {resolve = done;});};
    const request = f.engine.enterFullscreen();
    f.engine.config.viewport = next;
    assert.equal(f.engine.getState().viewportWidth, 900);
    f.document.fullscreenElement = f.viewport;
    f.dispatch(f.document, 'fullscreenchange');
    resolve();
    assert.equal(await request, true);
    assert.equal(f.engine.getState().viewportWidth, 900);
    assert.equal(await f.engine.exitFullscreen(), true);
    assert.equal(f.engine.getState().viewportWidth, 600);
});

test('a rejected fullscreen request releases the pending viewport', async function (t) {
    const f = createFixture(t);
    let reject;
    f.viewport.requestFullscreen = function () {return new Promise(function (_resolve, fail) {reject = fail;});};
    const request = f.engine.enterFullscreen();
    const next = createViewport(f);
    f.engine.config.viewport = next;
    reject(new Error('Fullscreen denied'));
    assert.equal(await request, false);
    assert.equal(f.engine.config.viewport, next);
    assert.equal(f.engine.getState().viewportWidth, 600);
});

test('destroy discards protected writes and makes later config assignments inert', function (t) {
    const f = createFixture(t);
    f.dispatchPointer('pointerdown', 1, 100, 100);
    f.engine.config.src = 'asset:pending';
    f.engine.destroy();
    const before = f.engine.getState();
    f.engine.config.src = 'asset:later';
    f.engine.config.zoom = 4;
    f.dispatchPointer('pointerup', 1, 100, 100);
    assert.equal(f.image.src, 'asset:image');
    assert.deepEqual(f.engine.getState(), before);
});
