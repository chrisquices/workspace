import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createReactiveConfig} from 'workspace-packages/ui-engines/shared/reactive-config';

test('config views keep literal and nested paths independent without serialization', function (t) {
    const stringify = t.mock.method(JSON, 'stringify', () => assert.fail('config views must not serialize paths'));
    const values = {'a.b': {value: 1}, a: {b: {value: 2}, '': {value: 3}}, 'a:1:b': {value: 4}};
    const controller = createReactiveConfig({values, validate() {}, notify() {}, cleanups: []});
    const literal = controller.config['a.b'];
    const nested = controller.config.a.b;
    const empty = controller.config.a[''];
    const delimited = controller.config['a:1:b'];

    literal.value = 10;
    nested.value = 20;
    empty.value = 30;
    delimited.value = 40;

    assert.notEqual(literal, nested);
    assert.equal(controller.config['a.b'], literal);
    assert.equal(controller.config.a.b, nested);
    assert.deepEqual(values, {'a.b': {value: 10}, a: {b: {value: 20}, '': {value: 30}}, 'a:1:b': {value: 40}});
    assert.equal(stringify.mock.callCount(), 0);
});

test('config snapshots preserve provider receivers and opaque data through nested writes and array additions', function () {
    const data = {value: 1};
    data.self = data;
    const original = {id: 'first', data, read() {return this.id;}};
    const values = {sources: []};
    const controller = createReactiveConfig({
        values,
        validate() {},
        snapshot(value, path) {
            return path.length === 2 && path[0] === 'sources' && value && typeof value === 'object'
                ? {...value, read: value.read.bind(value)} : value;
        },
        isOpaque(_value, path) {return path.length === 3 && path[0] === 'sources' && path[2] === 'data';},
        notify() {},
        cleanups: [],
    });
    controller.config.sources = [original];
    original.id = 'external';
    assert.equal(controller.config.sources[0].id, 'first');
    assert.equal(controller.config.sources[0].read(), 'external');
    assert.equal(controller.config.sources[0].data, data);
    controller.config.sources[0].id = 'owned';
    assert.equal(original.id, 'external');
    assert.equal(controller.config.sources[0].data, data);
    const second = {id: 'second', data, read() {return this.id;}};
    controller.config.sources.push(second);
    second.id = 'changed';
    assert.equal(controller.config.sources[1].read(), 'changed');
    assert.equal(controller.config.sources[1].data, data);
});

test('ordinary settings update their store immediately and notify only when changed', function () {
    const values = {enabled: false, limits: {min: 0, max: 10}};
    let notifications = 0;
    const controller = createReactiveConfig({
        values,
        validate() {},
        notify() {notifications++; controller.sync();},
        cleanups: [],
    });
    const limits = controller.config.limits;
    controller.config.enabled = true;
    controller.config.enabled = true;
    const next = {min: 2, max: 20};
    controller.config.limits = next;
    next.min = 99;
    assert.equal(values.enabled, true);
    assert.equal(limits.min, 2);
    assert.equal(notifications, 2);
    values.limits = {min: 3, max: 30};
    controller.sync();
    assert.equal(limits.max, 30);
});

test('derived settings stay enumerable and custom handlers own their side effects', function () {
    const values = {step: 1};
    let document = {items: [1]};
    let notifications = 0;
    const controller = createReactiveConfig<{step: number; document: {items: number[]}}>({
        values,
        validate() {},
        read: {document() {return document;}},
        apply: {
            document(value) {document = value; notifications++; controller.sync();},
        },
        notify() {notifications++; controller.sync();},
        cleanups: [],
    });
    const items = controller.config.document.items;
    assert.deepEqual(Object.keys(controller.config), ['step', 'document']);
    assert.equal('document' in controller.config, true);
    assert.equal(Object.getOwnPropertyDescriptor(controller.config, 'document')?.enumerable, true);
    items.push(2);
    assert.deepEqual(document, {items: [1, 2]});
    assert.equal(notifications, 1);
    document = {items: [3]};
    controller.sync();
    assert.equal(items[0], 3);
    assert.throws(() => { controller.config.unknown = true; }, /Unknown/);
    assert.throws(() => { delete controller.config.document; }, /cannot be deleted/);
});

test('inherited object methods cannot act as configuration readers or update handlers', function () {
    const values = {toString: 'initial'};
    const controller = createReactiveConfig({
        values,
        validate() {},
        read: {},
        apply: {},
        notify() {},
        cleanups: [],
    });
    assert.equal(controller.config.toString, 'initial');
    controller.config.toString = 'updated';
    assert.equal(values.toString, 'updated');
});

test('blocked settings retain their latest values and nested pending edits merge', function () {
    const values = {document: {items: [1], x: 0, y: 0}, mode: 'select', zoom: 1};
    let busy = true;
    const applied = [];
    const controller = createReactiveConfig({
        values,
        validate() {},
        blocked: {document() {return busy;}, mode() {return busy;}},
        notify() {applied.push({...values, document: structuredClone(values.document)}); controller.sync();},
        cleanups: [],
    });
    const document = controller.config.document;
    document.x = 10;
    document.y = 20;
    document.items.push(2);
    controller.config.mode = 'draw';
    controller.config.mode = 'hand';
    controller.config.zoom = 2;
    assert.deepEqual(values.document, {items: [1], x: 0, y: 0});
    assert.equal(values.mode, 'select');
    assert.equal(values.zoom, 2);
    assert.deepEqual({...document, items: [...document.items]}, {items: [1, 2], x: 10, y: 20});
    assert.equal(applied.length, 1);
    busy = false;
    controller.sync();
    assert.deepEqual(values.document, {items: [1, 2], x: 10, y: 20});
    assert.equal(values.mode, 'hand');
    assert.equal(applied.length, 3);
});

test('invalid pending writes preserve valid requests and deferred constraints are rechecked', function () {
    const values = {first: 0, second: 0};
    let busy = true;
    let maximum = 10;
    const failures = [];
    const controller = createReactiveConfig({
        values,
        validate(update) {
            if (typeof update.value !== 'number' || update.value > maximum) throw new TypeError('invalid');
        },
        blocked: {first() {return busy;}, second() {return busy;}},
        notify() {controller.sync();},
        reportFailure(update, error) {failures.push({key: update.key, message: error.message});},
        cleanups: [],
    });
    controller.config.first = 8;
    assert.throws(() => { controller.config.first = 'invalid'; }, /invalid/);
    assert.equal(controller.config.first, 8);
    controller.config.second = 2;
    maximum = 5;
    busy = false;
    controller.sync();
    assert.equal(controller.config.first, 0);
    assert.equal(controller.config.second, 2);
    assert.deepEqual(failures, [{key: 'first', message: 'invalid'}]);
});

test('validation can normalize a value and a false result leaves applied data unchanged', function () {
    const values = {size: 1};
    const controller = createReactiveConfig({
        values,
        validate(update) {
            if (update.value === 'skip') return false;
            update.value = Number(update.value);
        },
        notify() {},
        cleanups: [],
    });
    controller.config.size = '2';
    controller.config.size = 'skip';
    assert.equal(values.size, 2);
});

test('a new busy boundary during delivery keeps other blocked settings pending', function () {
    const values = {first: 0, second: 0};
    let busy = true;
    const controller = createReactiveConfig({
        values,
        validate() {},
        blocked: {first() {return busy;}, second() {return busy;}},
        notify() {
            if (values.first === 1 && values.second === 0) busy = true;
            controller.sync();
        },
        cleanups: [],
    });
    controller.config.first = 1;
    controller.config.second = 2;
    busy = false;
    controller.sync();
    assert.equal(values.first, 1);
    assert.equal(values.second, 0);
    busy = false;
    controller.sync();
    assert.equal(values.second, 2);
});

test('newer writes during validation supersede an older request for the same property', function () {
    const values = {mode: 'select'};
    const controller = createReactiveConfig({
        values,
        validate(update) {
            if (update.value === 'draw') controller.config.mode = 'hand';
        },
        notify() {controller.sync();},
        cleanups: [],
    });
    controller.config.mode = 'draw';
    assert.equal(values.mode, 'hand');
});

test('engine-side changes invalidate stale array and getter writes', function () {
    const values = {items: [2, 1], point: {x: 0, y: 0}};
    const controller = createReactiveConfig({
        values,
        validate() {},
        notify() {controller.sync();},
        cleanups: [],
    });
    assert.throws(() => controller.config.items.sort(function () {
        values.items = [3, 4];
        controller.sync();
        return 0;
    }), /changed during/);
    assert.deepEqual(values.items, [3, 4]);
    assert.throws(() => {
        controller.config.point = {get x() {values.point.y = 40; controller.sync(); return 100;}, y: 0};
    }, /changed during/);
    assert.deepEqual(values.point, {x: 0, y: 40});
});

test('the global guard ignores writes and cleanup discards pending updates permanently', function () {
    const values = {mode: 'select', zoom: 1};
    const cleanups = [];
    let allowed = true;
    let busy = true;
    let notifications = 0;
    const controller = createReactiveConfig({
        values,
        validate() {},
        canApply() {return allowed;},
        blocked: {mode() {return busy;}},
        notify() {notifications++; controller.sync();},
        cleanups,
    });
    allowed = false;
    controller.config.zoom = 2;
    assert.equal(values.zoom, 1);
    allowed = true;
    controller.config.mode = 'draw';
    for (const cleanup of cleanups) cleanup();
    busy = false;
    controller.sync();
    controller.config.zoom = 3;
    assert.equal(values.mode, 'select');
    assert.equal(controller.config.mode, 'select');
    assert.equal(notifications, 0);
});
