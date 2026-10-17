import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {createFixture, addRectangle} from './helpers.ts';

const require = createRequire(import.meta.url);
const {createCanvas: createRaster, loadImage} = require('@napi-rs/canvas');

function getPixel(canvas, x, y) {
    return Array.from(canvas.getContext('2d').getImageData(x, y, 1, 1).data);
}

test('rendering paints ordered geometry and high-DPI backing pixels in document coordinates', function (t) {
    const f = createFixture(t, {}, {pixelRatio: 2});
    addRectangle(f);
    f.engine.applyRender();
    assert.equal(f.canvas.width, 1600);
    assert.equal(f.canvas.height, 1200);
    assert.deepEqual(getPixel(f.canvas, 300, 280), [239, 68, 68, 255]);
    assert.deepEqual(getPixel(f.canvas, 10, 10), [255, 255, 255, 255]);
    f.engine.config.camera = {x: 100, y: 0, zoom: 2};
    f.engine.applyRender();
    assert.deepEqual(getPixel(f.canvas, 800, 560), [239, 68, 68, 255]);
});

test('pressure strokes blend once across overlapping samples and remain hittable to their visible edge', function (t) {
    const f = createFixture(t, {backgroundColor: 'transparent'});
    const id = f.engine.addShape({type: 'draw', x: 100, y: 100, width: 100, height: 50, opacity: 0.5, style: {stroke: 'red', strokeWidth: 10}, points: [{x: 0, y: 20, pressure: 1}, {x: 50, y: 20, pressure: 1}, {x: 100, y: 20, pressure: 1}]});
    f.engine.applyRender();
    const pixel = getPixel(f.canvas, 150, 120);
    assert.ok(pixel[3] >= 126 && pixel[3] <= 129);
    assert.equal(f.engine.getShapeAtPoint(150, 128, 0), id);
    assert.equal(f.engine.getShapeAtPoint(150, 140, 0), null);
});

test('spatial culling updates after movement, undo and removal without painting hidden objects', function (t) {
    let calls = 0;
    const f = createFixture(t, {shapeDefinitions: [{type: 'marker', render() { calls++; }}]});
    const id = f.engine.addShape({type: 'marker', x: 10000, y: 10000});
    f.engine.applyRender();
    assert.equal(calls, 0);
    f.engine.setShape(id, {x: 100, y: 100});
    f.engine.applyRender();
    assert.equal(calls, 1);
    f.engine.applyUndo();
    f.engine.applyRender();
    assert.equal(calls, 1);
    f.engine.applyRedo();
    f.engine.setShape(id, {visible: false});
    f.engine.applyRender();
    assert.equal(calls, 1);
    f.engine.removeShapes([id]);
    assert.equal(f.engine.getShapeAtPoint(120, 120), null);
});

test('image export includes shapes but excludes editor overlays and camera transforms', async function (t) {
    const f = createFixture(t);
    const id = addRectangle(f);
    f.engine.setSelection([id]);
    f.engine.config.camera = {x: -500, y: 100, zoom: 4};
    const blob = await f.engine.createImageExport({padding: 0, scale: 2});
    assert.equal(blob.type, 'image/png');
    const image = await loadImage(Buffer.from(await blob.arrayBuffer()));
    assert.equal(image.width, 204);
    assert.equal(image.height, 164);
    const raster = createRaster(204, 164);
    raster.getContext('2d').drawImage(image, 0, 0);
    assert.deepEqual(getPixel(raster, 100, 80), [239, 68, 68, 255]);
    raster.width = 0;
    raster.height = 0;
});

test('export limits and late asynchronous completion return neutral results and release resources', async function (t) {
    const f = createFixture(t);
    addRectangle(f);
    assert.equal(await f.engine.createImageExport({bounds: {x: 0, y: 0, width: 100000, height: 100000}}), null);
    assert.equal(f.errors.at(-1).id, 'export-too-large');
    const createElement = f.document.createElement;
    let settle;
    let output;
    const released = [];
    f.document.createElement = function (name) {
        output = createElement(name);
        output.toBlob = callback => { settle = callback; };
        for (const key of ['width', 'height']) {
            const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(output), key);
            Object.defineProperty(output, key, {get() { return descriptor.get.call(output); }, set(value) { if (value === 0) released.push(key); descriptor.set.call(output, value); }});
        }
        return output;
    };
    const pending = f.engine.createImageExport();
    f.engine.destroy();
    settle(new Blob(['image'], {type: 'image/png'}));
    assert.equal(await pending, null);
    assert.deepEqual(released, ['width', 'height']);
});

test('viewport resize keeps camera coordinates stable and coalesces rendering', function (t) {
    const f = createFixture(t);
    f.engine.config.camera = {x: 11, y: 22, zoom: 3};
    f.resize(1000, 700);
    assert.deepEqual(f.engine.getState().camera, {x: 11, y: 22, zoom: 3});
    assert.equal(f.canvas.width, 1000);
    f.engine.config.gridEnabled = true;
    f.engine.config.backgroundColor = '#eeeeee';
    assert.equal(f.frames.size, 1);
    f.flushFrames();
    assert.equal(f.frames.size, 0);
});

test('every built-in primitive paints real pixels and text remains plain text', function (t) {
    const f = createFixture(t);
    for (const [index, type] of ['rectangle', 'ellipse', 'diamond', 'triangle', 'note'].entries()) {
        f.engine.addShape({type, x: 20 + index * 150, y: 30, width: 100, height: 100, style: {fill: '#22c55e', strokeWidth: 0}});
    }
    f.engine.addShape({type: 'line', x: 20, y: 200, width: 100, height: 0.01, points: [{x: 0, y: 0}, {x: 100, y: 0}], style: {stroke: '#ff0000', strokeWidth: 4}});
    f.engine.addShape({type: 'arrow', x: 170, y: 200, width: 100, height: 0.01, points: [{x: 0, y: 0}, {x: 100, y: 0}], style: {stroke: '#0000ff', strokeWidth: 4}});
    f.engine.addShape({type: 'text', x: 20, y: 250, width: 400, text: 'Canvas classroom\n<plain text>'});
    f.engine.applyRender();
    for (let index = 0; index < 5; index++) assert.deepEqual(getPixel(f.canvas, 70 + index * 150, 80), [34, 197, 94, 255]);
    assert.deepEqual(getPixel(f.canvas, 70, 200), [255, 0, 0, 255]);
    assert.deepEqual(getPixel(f.canvas, 264, 201), [0, 0, 255, 255]);
    const text = f.canvas.getContext('2d').getImageData(20, 250, 400, 60).data;
    assert.ok(Array.from(text).filter((value, index) => index % 4 !== 3 && value < 200).length > 100);
});

test('a large offscreen document only invokes renderers for visible index cells', function (t) {
    let rendered = 0;
    const f = createFixture(t, {shapeDefinitions: [{type: 'tile', render() { rendered++; }}]});
    const shapes = Array.from({length: 1000}, (_, index) => ({type: 'tile', x: 10000 + index * 500, y: 10000, width: 100, height: 100}));
    shapes.push({type: 'tile', x: 100, y: 100, width: 100, height: 100});
    assert.equal(f.engine.addShapes(shapes).length, 1001);
    f.engine.applyRender();
    assert.equal(rendered, 1);
});

test('automatic export bounds handle strokes at document limits and reject oversized spans cleanly', async function (t) {
    const f = createFixture(t);
    addRectangle(f, {x: -1e12});
    assert.notEqual(await f.engine.createImageExport(), null);
    addRectangle(f, {x: 1e12});
    assert.equal(await f.engine.createImageExport(), null);
    assert.equal(f.errors.at(-1).id, 'export-too-large');
});
