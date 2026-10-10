import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { readPsd } from 'ag-psd';
import { loadImage } from '@napi-rs/canvas';
import UPNG from 'upng-js';
import { addLayer, canvas, composite, createDocument, createLayer, ctx } from '../src/model';
import { exportImage, exportProject, exportPsd, importProject, importPsd, pngBuffer } from '../src/formats';
function pixels(source: HTMLCanvasElement) {
    return [...ctx(source).getImageData(0, 0, source.width, source.height).data];
}
describe('local file formats', () => {
    it.each([false, true])('round-trips a separately transformed mask through PEA and PSD with a transformed parent: %s', transformedParent => {
        const doc = createDocument('Mask coordinates', 32, 24, 'transparent');
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = transformedParent ? [2, 0, 0, 2, 0, 0] : [1, 0, 0, 1, 0, 0];
        const layer = createLayer(32, 24, 'Masked artwork', '#ff0000');
        layer.mask = canvas(32, 24);
        ctx(layer.mask).fillRect(8, 8, 8, 8);
        layer.maskMatrix = transformedParent ? [0.5, 0, 0, 0.5, 0, 0] : [1, 0, 0, 1, 2, 0];
        group.children.push(layer);
        doc.layers = [group];
        const expected = pixels(composite(doc));

        const native = importProject(exportProject(doc));
        const psd = importPsd(exportPsd(doc), 'PSD');

        expect(native.layers[0].children[0].maskMatrix).toEqual(layer.maskMatrix);
        expect(pixels(composite(native))).toEqual(expected);
        expect(pixels(composite(psd))).toEqual(expected);
        expect([...ctx(composite(native)).getImageData(12, 12, 1, 1).data]).toEqual([255, 0, 0, 255]);
        expect(ctx(composite(native)).getImageData(4, 4, 1, 1).data[3]).toBe(0);
    });
    it.each(['png', 'jpeg', 'webp'] as const)('exports decodable resized %s images with expected alpha behavior', async format => {
        const document = createDocument('Export matrix', 32, 24, 'transparent');
        const context = ctx(document.layers[0].surface);
        context.fillStyle = '#ff0000';
        context.fillRect(0, 0, 16, 24);
        const blob = await exportImage(document, format, 64, 48, 0.9);
        const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as ArrayBuffer);
            reader.onerror = () => reject(reader.error);
            reader.readAsArrayBuffer(blob);
        });
        const decoded = await loadImage(Buffer.from(buffer));
        expect([decoded.width, decoded.height]).toEqual([64, 48]);
        expect(blob.type).toBe(`image/${format}`);
        const result = canvas(64, 48);
        ctx(result).drawImage(decoded as unknown as CanvasImageSource, 0, 0);
        const red = [...ctx(result).getImageData(8, 8, 1, 1).data];
        expect(red[0]).toBeGreaterThan(245);
        expect(red[1]).toBeLessThan(10);
        expect(red[3]).toBe(255);
        const background = [...ctx(result).getImageData(56, 8, 1, 1).data];
        expect(background).toEqual(format === 'jpeg' ? [255, 255, 255, 255] : [0, 0, 0, 0]);
    });
    it('round-trips layered PSD with groups, opacity, visibility and raster masks', () => {
        const doc = createDocument('Layered fixture', 12, 10, '#ffffff');
        const group = createLayer(12, 10, 'Folder');
        group.kind = 'group';
        const layer = createLayer(12, 10, 'Red', '#ff0000');
        layer.opacity = 0.5;
        layer.mask = canvas(12, 10, '#ffffff');
        ctx(layer.mask).clearRect(6, 0, 6, 10);
        group.children.push(layer);
        addLayer(doc, group);
        const hidden = createLayer(12, 10, 'Hidden', '#0000ff');
        hidden.visible = false;
        addLayer(doc, hidden);
        const encoded = exportPsd(doc);
        expect(new TextDecoder().decode(encoded.slice(0, 4))).toBe('8BPS');
        const loaded = importPsd(encoded, 'Reloaded');
        expect(loaded.layers[1].children[0].name).toBe('Red');
        expect(loaded.layers[1].children[0].mask).not.toBeNull();
        expect(pixels(composite(loaded))).toEqual(pixels(composite(doc)));
        const independent = readPsd(encoded);
        expect(independent.width).toBe(12);
        expect(independent.children?.length).toBe(2);
    });
    it('round-trips editable native text and vector paths with guides and effects', () => {
        const doc = createDocument('Native fixture', 32, 24, 'transparent');
        const shape = createLayer(32, 24, 'Rectangle');
        shape.kind = 'shape';
        shape.vector = { kind: 'rectangle', points: [{ x: 2, y: 2 }, { x: 16, y: 20 }], fill: '#ff0000', stroke: '#000000', strokeWidth: 1, closed: true };
        addLayer(doc, shape);
        const text = createLayer(32, 24, 'Type');
        text.kind = 'text';
        text.text = { text: 'Hi', x: 3, y: 3, size: 10, family: 'Arial', color: '#ffffff', bold: true, italic: false, align: 'left', leading: 1.2 };
        addLayer(doc, text);
        doc.guides.push({ axis: 'x', position: 12 });
        const loaded = importProject(exportProject(doc));
        expect(loaded.layers[1].vector).toEqual(shape.vector);
        expect(loaded.layers[2].text).toEqual(text.text);
        expect(loaded.guides).toEqual(doc.guides);
        expect(pixels(composite(loaded))).toEqual(pixels(composite(doc)));
    });
    it('encodes transparent PNGs using the Photopea UPNG codec', () => {
        const source = canvas(4, 4);
        const c = ctx(source);
        c.fillStyle = '#00ff00';
        c.fillRect(0, 0, 2, 4);
        const decoded = UPNG.decode(pngBuffer(source));
        expect(decoded.width).toBe(4);
        const rgba = new Uint8Array(UPNG.toRGBA8(decoded)[0]);
        expect([...rgba.slice(0, 4)]).toEqual([0, 255, 0, 255]);
        expect(rgba[15]).toBe(0);
    });
    it('rejects damaged PSD and native files without accepting remote bitmap references', () => {
        expect(() => importPsd(new ArrayBuffer(2), 'bad')).toThrow('truncated');
        expect(() => importProject('{"format":"other"}')).toThrow('Unsupported');
        const doc = createDocument('Unsafe', 1, 1);
        const data = JSON.parse(exportProject(doc));
        data.layers[0].surface = 'https://invalid.example/image.png';
        expect(() => importProject(JSON.stringify(data))).toThrow('embedded PNG');
        data.width = 100000;
        expect(() => importProject(JSON.stringify(data))).toThrow('whole-pixel');
    });
});

describe('representative local fixtures', () => {
    it('reads an independently constructed, uncompressed two-pixel PSD', () => {
        const data = new Uint8Array(readFileSync('tests/fixtures/uncompressed-rgb.psd')).buffer;
        const doc = importPsd(data, 'Uncompressed');
        expect(pixels(composite(doc))).toEqual([255, 0, 0, 255, 0, 255, 0, 255]);
    });
    it('matches a masked layered PSD against its separately composited PNG reference', () => {
        const data = new Uint8Array(readFileSync('tests/fixtures/layered-rgb.psd')).buffer;
        const reference = UPNG.decode(new Uint8Array(readFileSync('tests/fixtures/layered-rgb.png')).buffer);
        const expected = new Uint8Array(UPNG.toRGBA8(reference)[0]);
        const doc = importPsd(data, 'Layered');
        const actual = pixels(composite(doc));
        expect(doc.layers[1].children[0].mask).not.toBeNull();
        const maximumError = actual.reduce((error, value, index) => Math.max(error, Math.abs(value - expected[index])), 0);
        expect(maximumError).toBeLessThanOrEqual(1);
    });
});
