import { describe, it, expect } from 'vitest';
import { addLayer, canvas, checkpoint, composite, createDocument, createLayer, ctx, getLayer, identity, moveLayer, replacePixels, resize, restoreHistory, transact } from '../src/model';
import { combineSelection, erase, filterPixels, invertSelection, paint, retouch, selectShape, selectionBounds, wand } from '../src/pixels';
function pixel(source: HTMLCanvasElement, x: number, y: number) {
    return [...ctx(source).getImageData(x, y, 1, 1).data];
}
describe('local editing workflow', () => {
    it('paints only within a selection, erases and restores the complete document through history', () => {
        const doc = createDocument('Test', 32, 24, '#ffffff');
        const layer = createLayer(32, 24, 'Paint');
        addLayer(doc, layer);
        checkpoint(doc, 'New layer');
        doc.selection = selectShape(32, 24, 'rectangle', [{ x: 0, y: 0 }, { x: 16, y: 24 }]);
        transact(doc, 'Brush', () => replacePixels(doc, layer, paint(layer.surface, { type: 'brush', color: '#ff0000', opacity: 1, hardness: 1, size: 10, points: [{ x: 8, y: 12 }, { x: 26, y: 12 }] })));
        expect(pixel(composite(doc), 8, 12)).toEqual([255, 0, 0, 255]);
        expect(pixel(composite(doc), 24, 12)).toEqual([255, 255, 255, 255]);
        const surface = getLayer(doc)!.surface;
        transact(doc, 'Erase', () => replacePixels(doc, getLayer(doc)!, erase(surface, [{ x: 8, y: 12 }], 10, 1, 1)));
        expect(pixel(composite(doc), 8, 12)).toEqual([255, 255, 255, 255]);
        restoreHistory(doc, 2);
        expect(pixel(composite(doc), 8, 12)).toEqual([255, 0, 0, 255]);
        restoreHistory(doc, 1);
        expect(pixel(composite(doc), 8, 12)).toEqual([255, 255, 255, 255]);
    });
    it('keeps masks intact when replacing selected layer pixels', () => {
        const doc = createDocument('Mask', 8, 8, 'transparent');
        const layer = doc.layers[0];
        layer.mask = selectShape(8, 8, 'rectangle', [{ x: 0, y: 0 }, { x: 4, y: 8 }]);
        replacePixels(doc, layer, canvas(8, 8, '#ff0000'));
        expect(layer.mask).not.toBeNull();
        expect(pixel(composite(doc), 2, 2)).toEqual([255, 0, 0, 255]);
        expect(pixel(composite(doc), 6, 2)[3]).toBe(0);
    });
    it('blends isolated groups and masks without changing source pixels', () => {
        const doc = createDocument('Groups', 8, 8, '#ffffff');
        const group = createLayer(8, 8, 'Group');
        group.kind = 'group';
        group.opacity = 0.5;
        const red = createLayer(8, 8, 'Red', '#ff0000');
        group.children.push(red);
        addLayer(doc, group);
        const blended = pixel(composite(doc), 3, 3);
        expect(blended[0]).toBe(255);
        expect(blended[1]).toBeGreaterThanOrEqual(126);
        expect(blended[1]).toBeLessThanOrEqual(128);
        expect(blended[2]).toBe(blended[1]);
        expect(blended[3]).toBe(255);
        red.mask = canvas(8, 8);
        expect(pixel(composite(doc), 3, 3)).toEqual([255, 255, 255, 255]);
        expect(pixel(red.surface, 3, 3)).toEqual([255, 0, 0, 255]);
    });
    it('applies a group mask and overlay without reusing the last child opacity', () => {
        const doc = createDocument('Group compositing', 8, 8, 'transparent');
        const group = createLayer(8, 8, 'Group');
        group.kind = 'group';
        group.mask = canvas(8, 8, '#ffffff');
        group.effects.overlay = '#0000ff';
        const child = createLayer(8, 8, 'Child', '#ff0000');
        child.opacity = 0.5;
        group.children.push(child);
        doc.layers = [group];

        const output = pixel(composite(doc), 4, 4);

        expect(output.slice(0, 3)).toEqual([0, 0, 255]);
        expect(output[3]).toBeGreaterThanOrEqual(127);
        expect(output[3]).toBeLessThanOrEqual(128);
    });
    it('uses multiply blending and honors clipping base visibility', () => {
        const doc = createDocument('Blend', 4, 4, '#ff0000');
        const top = createLayer(4, 4, 'Blue', '#0000ff');
        top.blend = 'multiply';
        addLayer(doc, top);
        expect(pixel(composite(doc), 1, 1)).toEqual([0, 0, 0, 255]);
        top.clipping = true;
        doc.layers[0].visible = false;
        expect(pixel(composite(doc), 1, 1)[3]).toBe(0);
    });
    it('creates a fresh history branch after undo and rolls back failed transactions', () => {
        const doc = createDocument('Undo', 8, 8);
        transact(doc, 'Rename', () => {
            doc.layers[0].name = 'A';
        });
        transact(doc, 'Rename', () => {
            doc.layers[0].name = 'B';
        });
        restoreHistory(doc, 1);
        transact(doc, 'Rename', () => {
            doc.layers[0].name = 'C';
        });
        expect(doc.history).toHaveLength(3);
        expect(doc.layers[0].name).toBe('C');
        expect(() => transact(doc, 'Failure', () => {
            doc.layers = [];

            throw new Error('failure');
        })).toThrow('failure');
        expect(doc.layers[0].name).toBe('C');
    });
    it('prevents groups from being moved inside their descendants', () => {
        const doc = createDocument('Groups', 8, 8);
        const group = createLayer(8, 8, 'Outer');
        group.kind = 'group';
        const inner = createLayer(8, 8, 'Inner');
        inner.kind = 'group';
        group.children.push(inner);
        addLayer(doc, group);
        expect(() => moveLayer(doc, group.id, inner.id, true)).toThrow('contain itself');
    });
    it('resizes documents and undoes the size and layer transforms together', () => {
        const doc = createDocument('Size', 4, 4, '#ff0000');
        transact(doc, 'Image Size', () => resize(doc, 8, 6, true));
        expect(composite(doc).width).toBe(8);
        expect(pixel(composite(doc), 6, 3)).toEqual([255, 0, 0, 255]);
        restoreHistory(doc, 0);
        expect(doc.width).toBe(4);
        expect(doc.layers[0].matrix).toEqual(identity());
        expect(() => resize(doc, 0, 8, true)).toThrow('whole-pixel');
    });
    it('clones pixels from the selected source', () => {
        const source = canvas(30, 12);
        const c = ctx(source);
        c.fillStyle = '#ff0000';
        c.fillRect(0, 0, 10, 12);
        const result = retouch(source, { type: 'clone', sourceX: 5, sourceY: 6, points: [{ x: 22, y: 6 }], size: 6, hardness: 1, opacity: 1 });
        expect(pixel(result, 22, 6)).toEqual([255, 0, 0, 255]);
        expect(pixel(source, 22, 6)[3]).toBe(0);
    });
});
describe('selections and filters', () => {
    it('distinguishes contiguous from noncontiguous magic wand selections', () => {
        const image = canvas(5, 1, '#ffffff');
        const c = ctx(image);
        c.fillStyle = '#000000';
        c.fillRect(2, 0, 1, 1);
        expect(selectionBounds(wand(image, 0, 0, 0, true))).toEqual({ x: 0, y: 0, width: 2, height: 1 });
        expect(pixel(wand(image, 0, 0, 0, false), 4, 0)[3]).toBe(255);
        expect(pixel(wand(image, 0, 0, 0, false), 2, 0)[3]).toBe(0);
    });
    it('subtracts and inverts selection masks including holes', () => {
        const full = canvas(8, 8, '#ffffff');
        const cutout = selectShape(8, 8, 'rectangle', [{ x: 2, y: 2 }, { x: 6, y: 6 }]);
        const result = combineSelection(full, cutout, 'subtract');
        expect(pixel(result, 3, 3)[3]).toBe(0);
        expect(pixel(result, 0, 0)[3]).toBe(255);
        expect(pixel(invertSelection(result, 8, 8), 3, 3)[3]).toBe(255);
    });
    it('adjusts RGB channels while preserving alpha and source pixels', () => {
        const image = canvas(2, 2, '#336699');
        expect(pixel(filterPixels(image, 'invert'), 0, 0)).toEqual([204, 153, 102, 255]);
        expect(pixel(image, 0, 0)).toEqual([51, 102, 153, 255]);
        expect(pixel(filterPixels(image, 'threshold', { threshold: 200 }), 0, 0)).toEqual([0, 0, 0, 255]);
        expect(pixel(filterPixels(image, 'levels', { black: 51, white: 153, gamma: 1 }), 0, 0)).toEqual([0, 128, 255, 255]);
    });
});

describe('partial transparency', () => {
    it('preserves saturated color while painting through a half-transparent selection', () => {
        const doc = createDocument('Feather', 2, 2, 'transparent');
        doc.selection = canvas(2, 2, 'rgba(255,255,255,0.5)');
        replacePixels(doc, doc.layers[0], canvas(2, 2, '#ff0000'));
        const output = pixel(composite(doc), 0, 0);
        expect(output.slice(0, 3)).toEqual([255, 0, 0]);
        expect(output[3]).toBeGreaterThanOrEqual(126);
        expect(output[3]).toBeLessThanOrEqual(129);
    });
    it('does not paint the layer twice when a shadow is enabled', () => {
        const doc = createDocument('Shadow', 20, 20, 'transparent');
        const layer = doc.layers[0];
        ctx(layer.surface).fillStyle = 'rgba(255,0,0,0.5)';
        ctx(layer.surface).fillRect(0, 0, 4, 4);
        layer.effects.shadow = true;
        layer.effects.shadowX = 10; layer.effects.shadowY = 10; layer.effects.shadowBlur = 0;
        const output = composite(doc);
        expect(pixel(output, 1, 1)[3]).toBeLessThanOrEqual(129);
        expect(pixel(output, 11, 11)[3]).toBeGreaterThanOrEqual(126);
    });
});
