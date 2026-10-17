import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createFixture, addRectangle} from './helpers.ts';

test('configuration writes apply immediately and retained nested views follow engine changes', function (t) {
    const f = createFixture(t);
    const camera = f.engine.config.camera;
    f.engine.config.tool = 'draw';
    camera.zoom = 2;
    f.engine.config.style.fill = '#ff0000';
    f.engine.config.gridEnabled = true;
    assert.equal(f.engine.getState().tool, 'draw');
    assert.equal(f.engine.getState().camera.zoom, 2);
    assert.equal(f.engine.getState().style.fill, '#ff0000');
    assert.equal(f.engine.getState().grid, true);
    f.engine.zoomIn();
    assert.equal(camera.zoom, 2.5);
    f.key('keydown', 'v');
    assert.equal(f.engine.config.tool, 'select');
    const background = f.engine.config.backgroundColor;
    f.engine.config.backgroundColor = '#000000';
    f.engine.applyUndo();
    assert.equal(f.engine.config.backgroundColor, background);
});

test('invalid configuration writes preserve the applied values and document', function (t) {
    const f = createFixture(t);
    const camera = {...f.engine.config.camera};
    assert.throws(() => { f.engine.config.camera.zoom = -1; }, /camera.zoom/);
    assert.throws(() => { delete f.engine.config.camera.x; }, /cannot be deleted/);
    assert.throws(() => { f.engine.config.style = {fill: 'black', strokeWidth: -1}; }, /strokeWidth/);
    assert.throws(() => { f.engine.config.minZoom = 20; }, /maxZoom/);
    assert.throws(() => { f.engine.config.gridEnabled = 'yes'; }, /boolean/);
    assert.deepEqual({...f.engine.config.camera}, camera);
    assert.equal(f.engine.config.style.fill, 'transparent');
    assert.equal(f.engine.config.minZoom, 0.05);
    assert.equal(f.engine.config.gridEnabled, false);
    assert.throws(() => { f.engine.config.unknown = true; }, /Unknown/);
    assert.throws(() => { delete f.engine.config.tool; }, /cannot be deleted/);
});

test('nested document array edits commit once, reject malformed changes and own assigned data', function (t) {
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
    shapes.push({...shape, id: shape.id});
    assert.equal(f.errors.at(-1).id, 'invalid-document');
    assert.deepEqual(f.engine.getSerializedDocument(), before);
    shapes.length = 0;
    assert.equal(f.engine.getState().shapes.length, 0);
});

test('configuration callbacks can be replaced and consumer failures stay isolated', function (t) {
    const f = createFixture(t);
    const changes = [], errors = [];
    t.mock.method(console, 'error', () => {});
    f.engine.config.onChange = state => { changes.push(state.tool); throw new Error('consumer'); };
    f.engine.config.onError = error => errors.push(error);
    f.engine.config.tool = 'draw';
    f.engine.config.document = null;
    assert.deepEqual(changes, ['draw']);
    assert.equal(f.events.length, 0);
    assert.equal(errors[0].id, 'invalid-document');
    f.engine.config.onChange = undefined;
    f.engine.config.tool = 'select';
    assert.deepEqual(changes, ['draw']);
});

test('runtime limits clamp zoom, resize the viewport and protect retained history', function (t) {
    const f = createFixture(t);
    f.engine.config.camera.zoom = 4;
    f.engine.config.maxZoom = 2;
    assert.equal(f.engine.config.camera.zoom, 2);
    f.engine.config.minZoom = 2;
    f.engine.config.camera.zoom = 1;
    assert.equal(f.engine.config.camera.zoom, 2);
    f.engine.config.pixelRatio = 2;
    assert.equal(f.engine.getState().viewport.pixelRatio, 2);
    assert.equal(f.canvas.width, 1600);
    const id = addRectangle(f, {text: 'retained text'});
    addRectangle(f);
    f.engine.setShape(id, {x: 200});
    f.engine.config.historyLimit = 1;
    assert.equal(f.engine.getState().undoCount, 1);
    assert.throws(() => { f.engine.config.maxShapes = 1; }, /retained/);
    f.engine.removeShapes([id]);
    assert.throws(() => { f.engine.config.maxTextLength = 2; }, /retained/);
    assert.equal(f.engine.config.maxTextLength, 100000);
});

test('custom definitions can change without invalidating live shapes or retained history', function (t) {
    const f = createFixture(t);
    const definition = {type: 'custom', render() {}};
    f.engine.config.shapeDefinitions.push(definition);
    definition.type = 'mutated outside';
    const id = f.engine.addShape({type: 'custom', data: {valid: true}});
    assert.equal(f.engine.getShape(id).type, 'custom');
    assert.throws(() => f.engine.config.shapeDefinitions.pop(), /requires/);
    assert.throws(() => { f.engine.config.shapeDefinitions[0].validate = () => false; }, /rejects/);
    assert.equal(f.engine.config.shapeDefinitions.length, 1);
    assert.equal(f.engine.config.shapeDefinitions[0].validate, undefined);
    f.engine.config.shapeDefinitions[0].render = function () {};
    assert.equal(f.engine.applyRender(), true);
});

test('a newer tool write during gesture cancellation supersedes the earlier write', function (t) {
    const f = createFixture(t, {tool: 'draw'});
    f.pointer('pointerdown', 20, 20);
    let updated = false;
    f.engine.subscribe(function (state) {
        if (!updated && state.interaction === 'idle') {
            updated = true;
            f.engine.config.tool = 'hand';
        }
    });
    f.engine.config.tool = 'rectangle';
    assert.equal(f.engine.config.tool, 'hand');
    assert.equal(f.engine.getState().interaction, 'idle');
});

test('stale array and getter writes cannot overwrite changes made while preparing an update', function (t) {
    const f = createFixture(t);
    addRectangle(f, {id: 'first'});
    addRectangle(f, {id: 'second', x: 300});
    const shapes = f.engine.config.document.shapes;
    assert.throws(() => shapes.sort(function () {
        f.engine.config.document.shapes[0].x = 250;
        return 0;
    }), /changed during/);
    assert.equal(f.engine.getShape('first').x, 250);
    assert.throws(() => {
        f.engine.config.camera = {get x() { f.engine.config.camera.y = 40; return 100; }};
    }, /changed during/);
    assert.equal(f.engine.config.camera.x, 0);
    assert.equal(f.engine.config.camera.y, 40);
});

test('document updates wait for a gesture while other settings apply immediately and nested writes accumulate', function (t) {
    const source = createFixture(t);
    addRectangle(source, {id: 'replacement'});
    const document = source.engine.getSerializedDocument();
    const f = createFixture(t);
    addRectangle(f, {id: 'original'});
    f.pointer('pointerdown', 150, 140);
    assert.equal(f.engine.getState().interaction, 'dragging');
    f.engine.config.document = document;
    f.engine.config.document.shapes[0].x = 500;
    f.engine.config.document.shapes[0].y = 600;
    f.engine.config.minZoom = 0.1;
    f.engine.config.maxZoom = 8;
    assert.equal(f.engine.config.minZoom, 0.1);
    assert.equal(f.engine.config.maxZoom, 8);
    assert.equal(f.engine.getState().shapes[0].id, 'original');
    assert.equal(f.engine.config.document.shapes[0].id, 'replacement');
    document.shapes[0].x = 999;
    f.pointer('pointerup', 160, 150);
    assert.equal(f.engine.getState().shapes[0].id, 'replacement');
    assert.equal(f.engine.getShape('replacement').x, 500);
    assert.equal(f.engine.getShape('replacement').y, 600);
    assert.equal(f.engine.getState().undoCount, 0);
});

test('pending documents are validated immediately and an invalid write preserves the latest valid request', function (t) {
    const source = createFixture(t);
    addRectangle(source, {id: 'replacement'});
    const document = source.engine.getSerializedDocument();
    const f = createFixture(t);
    addRectangle(f, {id: 'original'});
    f.pointer('pointerdown', 150, 140);
    f.engine.config.document = document;
    f.engine.config.document = {...document, version: 99};
    assert.equal(f.errors.at(-1).id, 'invalid-document');
    assert.equal(f.engine.config.document.shapes[0].id, 'replacement');
    assert.equal(f.engine.getState().shapes[0].id, 'original');
    f.engine.resetInteraction();
    assert.equal(f.engine.getState().shapes[0].id, 'replacement');
});

test('pending document replacement waits for transactions and text editing to finish', function (t) {
    for (const finish of ['applyTransaction', 'resetTransaction', 'applyTextChanges', 'resetTextEditing']) {
        const f = createFixture(t);
        const id = f.engine.addShape({type: 'text', text: 'Original'});
        const document = {...f.engine.getSerializedDocument(), shapes: []};

        if (finish.endsWith('Transaction')) f.engine.startTransaction();
        else f.engine.startTextEditing(id);

        f.engine.config.document = document;
        assert.equal(f.engine.getState().shapes.length, 1);
        f.engine[finish]();
        assert.deepEqual(f.engine.getSerializedDocument(), document);
    }
});

test('pending documents are revalidated when their protection ends', function (t) {
    const source = createFixture(t);
    addRectangle(source, {id: 'first'});
    addRectangle(source, {id: 'second'});
    const f = createFixture(t);
    addRectangle(f, {id: 'original'});
    f.engine.startTransaction();
    f.engine.config.document = source.engine.getSerializedDocument();
    f.engine.config.maxShapes = 1;
    f.engine.applyTransaction();
    assert.equal(f.errors.at(-1).id, 'invalid-document');
    assert.equal(f.engine.getState().shapes[0].id, 'original');
    assert.equal(f.engine.config.document.shapes[0].id, 'original');
});

test('destroy discards a pending document without delivering or applying it', function (t) {
    const f = createFixture(t);
    addRectangle(f);
    f.engine.startTransaction();
    f.engine.config.document = {...f.engine.getSerializedDocument(), shapes: []};
    f.engine.destroy();
    const before = f.engine.getState();
    const events = f.events.length;
    f.engine.applyTransaction();
    assert.deepEqual(f.engine.getState(), before);
    assert.equal(f.engine.config.document.shapes.length, 1);
    assert.equal(f.events.length, events);
});
