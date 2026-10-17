import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createDraggable} from 'workspace-packages/ui-engines/draggable';
import {createHost, createFixture} from './helpers.ts';

test('draggable requires an element with event, geometry and document capabilities', function () {
    for (const element of [undefined, null, false, {}, {addEventListener() {}}, {addEventListener() {}, getBoundingClientRect() {}}]) {
        assert.throws(() => createDraggable({element: element, config: {}}), {name: 'TypeError', message: "createDraggable: 'element' must be a DOM element."});
    }
});

const invalidOptions = {
    onChange: [null, false, 0, '', [], {}],
    onError: [null, false, 0, '', [], {}],
    handle: [false, 1, {}, {addEventListener: true}],
    axis: [null, '', 'z', false, 1],
    bounds: [null, false, 'screen', {}, {top: 0, left: 0, right: 100}, {top: 0, left: 0, right: '100', bottom: 100}],
    threshold: [null, false, '5', -1, NaN, Infinity, -Infinity],
    disabled: [null, 0, 'false', {}],
    resizeEnabled: [null, 0, 'false', {}],
    resizeHandles: [null, false, 'n', {}, ['north'], ['n', 1]],
    minWidth: [null, false, '10', -1, NaN, Infinity],
    minHeight: [null, false, '10', -1, NaN, Infinity],
    maxWidth: [null, false, '10', -1, NaN, -Infinity],
    maxHeight: [null, false, '10', -1, NaN, -Infinity],
    aspectRatio: [false, 'square', 0, -1, NaN, Infinity],
    resizeEdgeSize: [null, false, '12', 0, -1, NaN, Infinity],
};

for (const [name, values] of Object.entries(invalidOptions)) {
    test(`draggable rejects malformed ${name} before setup`, function () {
        for (const value of values) {
            const host = createHost();
            assert.throws(() => createDraggable({element: host.element, config: {[name]: value}}), error => {
                assert.equal(error.name, 'TypeError');
                assert.ok(error.message.startsWith(`${name} must `));
                return true;
            });
            assert.equal(host.element.registrations.length, 0);
            assert.equal(host.handle.registrations.length, 0);
        }
    });
}

test('draggable rejects minimum dimensions exceeding their maximum', function () {
    for (const options of [{minWidth: 21, maxWidth: 20}, {minHeight: 21, maxHeight: 20}]) {
        const host = createHost();
        assert.throws(() => createDraggable({element: host.element, config: options}), /cannot exceed/);
        assert.equal(host.element.registrations.length, 0);
    }
});

test('draggable exposes all defaults and delivers the initial state synchronously', function (t) {
    const f = createFixture(t);
    assert.deepEqual(f.events, [{
        x: 0, y: 0, dragging: false, axis: 'both', disabled: false, canDrag: true,
        boundsMode: 'none', resizable: false, resizing: false, resizeSide: null,
        width: 0, height: 0, canResize: false, cursor: '', transform: 'translate(0px, 0px)',
    }]);
    assert.deepEqual(f.engine.getState(), f.events[0]);
    assert.equal(f.queries.length, 0);
});

test('draggable captures initial dimensions only when resizing is enabled', function (t) {
    const f = createFixture(t, {resizeEnabled: true, disabled: true}, createHost({width: 110.126, height: 75.344}));
    assert.equal(f.events.length, 1);
    assert.equal(f.events[0].width, 110.13);
    assert.equal(f.events[0].height, 75.34);
    assert.equal(f.events[0].canDrag, false);
    assert.equal(f.events[0].canResize, false);
    (f.engine.config.disabled = false);
    assert.equal(f.engine.getState().canResize, true);
});

test('draggable accepts zero limits, no resize handles and undefined optional callbacks', function (t) {
    const host = createHost();
    const engine = createDraggable({element: host.element, config: {
        onChange: undefined, onError: undefined, threshold: 0, resizeEnabled: true,
        resizeHandles: [], minWidth: 0, minHeight: 0, maxWidth: 0, maxHeight: 0,
    }});
    t.after(() => engine.destroy());
    (engine.config.size = {width: 10, height: 20});
    assert.equal(engine.getState().width, 0);
    assert.equal(engine.getState().height, 0);
    host.element.handlePointer('pointerdown', 20, 30);
    assert.equal(engine.getState().resizing, false);
});

test('draggable accepts unlimited maximum dimensions and positive aspect ratios', function (t) {
    for (const aspectRatio of [null, 'auto', 0.5, 2]) {
        const f = createFixture(t, {resizeEnabled: true, aspectRatio, maxWidth: Infinity, maxHeight: Infinity});
        (f.engine.config.size = {width: 10000, height: 20000});
        assert.equal(f.engine.getState().width, 10000);
        assert.equal(f.engine.getState().height, 20000);
    }
});

test('draggable validates config writes without changing state', function (t) {
    const f = createFixture(t, {resizeEnabled: true});
    const initial = f.engine.getState();
    for (const value of [undefined, null, false, '1', NaN, Infinity, -Infinity, {}]) {
        assert.throws(() => (f.engine.config.position = {x: value, y: 1}), /position.*finite/);
        assert.throws(() => (f.engine.config.position = {x: 1, y: value}), /position.*finite/);
        assert.throws(() => (f.engine.config.size = {width: value, height: 1}), /size.*finite/);
        assert.throws(() => (f.engine.config.size = {width: 1, height: value}), /size.*finite/);
    }
    for (const value of [undefined, null, 0, 1, 'false', NaN, Infinity, {}]) {
        assert.throws(() => (f.engine.config.disabled = value), /disabled.*boolean/);
    }
    assert.deepEqual(f.engine.getState(), initial);
    assert.equal(f.events.length, 1);
});

test('draggable initializes owned geometry and supports nested config changes', function (t) {
    const position = {x: 10, y: 20};
    const f = createFixture(t, {position, size: {width: 140, height: 90}, resizeEnabled: true});
    assert.equal(f.events.length, 1);
    assert.deepEqual(f.engine.config.position, position);
    position.x = 999;
    assert.equal(f.engine.getState().x, 10);
    f.engine.config.position.x = 30;
    f.engine.config.size.height = 100;
    assert.equal(f.engine.getState().x, 30);
    assert.equal(f.engine.getState().height, 100);
    const before = f.engine.getState();
    assert.throws(() => {f.engine.config.position.y = Infinity;}, TypeError);
    assert.throws(() => {f.engine.config.minWidth = Infinity;}, TypeError);
    assert.deepEqual(f.engine.getState(), before);
});

test('draggable applies protected writes after a press ends even without a drag', function (t) {
    const f = createFixture(t);
    f.handlePointer('pointerdown');
    f.engine.config.position = {x: 10, y: 20};
    f.engine.config.position = {x: 30, y: 40};
    f.engine.config.handle = f.handle;
    assert.equal(f.engine.getState().x, 0);
    f.handlePointer('pointerup');
    assert.equal(f.engine.getState().x, 30);
    assert.equal(f.engine.getState().y, 40);
    assert.equal(f.element.handlers.size, 0);
    assert.equal(f.handle.handlers.size, 5);
    const stale = f.element.registrations[0].handler;
    stale({clientX: 70, clientY: 70, pointerId: 2});
    assert.equal(f.element.captures.size, 0);
    f.handle.handlePointer('pointerdown');
    f.handle.handlePointer('pointermove', 100, 100);
    assert.equal(f.engine.getState().dragging, true);
});

test('draggable disabled resizing retains a requested size until enabled', function (t) {
    const f = createFixture(t);
    f.engine.config.size = {width: 150, height: 120};
    assert.equal(f.engine.getState().width, 0);
    f.engine.config.resizeEnabled = true;
    assert.equal(f.engine.getState().width, 150);
    assert.equal(f.engine.getState().height, 120);
    f.engine.config.maxWidth = 130;
    assert.equal(f.engine.getState().width, 130);
    const before = f.engine.getState();
    assert.throws(() => {f.engine.config.minWidth = 140;}, /cannot exceed/);
    assert.deepEqual(f.engine.getState(), before);
    f.engine.destroy();
    f.engine.config.position.x = 999;
    assert.deepEqual(f.engine.getState(), before);
});

test('draggable validates subscribers before registering them', function (t) {
    const f = createFixture(t);
    for (const listener of [undefined, null, false, 1, {}, 'listener']) {
        assert.throws(() => f.engine.subscribe(listener), /listener.*function/);
    }
    (f.engine.config.position = {x: 1, y: 2});
    assert.equal(f.events.length, 2);
});
