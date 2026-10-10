import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {File as NodeFile} from 'node:buffer';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {canvas, ctx, createDocument, composite} from '../src/model';
import {brushFilter, filterPixels, liquify, paint, retouch} from '../src/pixels';
import {importFile, pngBuffer, exportPsd, importPsd, exportProject, importProject} from '../src/formats';

let source: HTMLCanvasElement;
let originalHash: number;
const previews: {label: string; image: HTMLCanvasElement}[] = [];
const photoPath = process.env.PHOTOPEA_QA_IMAGE;
function fingerprint(image: HTMLCanvasElement) {
    const pixels = ctx(image).getImageData(0, 0, image.width, image.height).data;
    let hash = 2166136261;

    for (const value of pixels) {
        hash = Math.imul(hash ^ value, 16777619);
    }

    return hash >>> 0;
}
function preview(label: string, image: HTMLCanvasElement) {
    if (!photoPath) {
        return;
    }

    const thumbnail = canvas(192, 288);
    ctx(thumbnail).drawImage(image, 0, 0, 192, 288);
    previews.push({label, image: thumbnail});
}
beforeAll(async () => {
    if (photoPath) {
        const bytes = readFileSync(photoPath);
        const file = new NodeFile([bytes], 'reference.png', {type: 'image/png'});
        source = (await importFile(file as unknown as File)).layers[0].surface;
    } else {
        source = canvas(160, 120);
        const context = ctx(source);
        const gradient = context.createLinearGradient(0, 0, 160, 120);
        gradient.addColorStop(0, '#eb345b');
        gradient.addColorStop(0.5, '#31c9a3');
        gradient.addColorStop(1, '#274bcc');
        context.fillStyle = gradient;
        context.fillRect(0, 0, 160, 120);
        context.fillStyle = '#e9d295';
        context.fillRect(50, 30, 30, 40);
    }

    originalHash = fingerprint(source);
    preview('Original', source);
}, 30000);
afterAll(() => {
    if (!photoPath || !previews.length) {
        return;
    }

    const output = canvas(4 * 208, Math.ceil(previews.length / 4) * 328, '#292929');
    const context = ctx(output);
    context.font = '13px Arial';
    context.fillStyle = '#ffffff';
    previews.forEach((entry, index) => {
        const x = index % 4 * 208 + 8, y = Math.floor(index / 4) * 328;
        context.fillText(entry.label, x, y + 20);
        context.drawImage(entry.image, x, y + 28);
    });
    mkdirSync('qa-artifacts', {recursive: true});
    writeFileSync('qa-artifacts/raster-tools-contact-sheet.png', new Uint8Array(pngBuffer(output)));
});

const filters: [string, Record<string, number>][] = [
    ['brightness', {brightness: 20, contrast: 15}], ['levels', {black: 15, white: 230, gamma: 1.3}],
    ['curves', {mid: 170}], ['exposure', {exposure: 0.75}],
    ['hue-saturation', {hue: 30, saturation: 35, lightness: 5}], ['color-balance', {red: 25, green: -10, blue: 15}],
    ['desaturate', {}], ['invert', {}], ['posterize', {levels: 4}], ['threshold', {threshold: 115}],
    ['gaussian-blur', {radius: 8}], ['sharpen', {}], ['pixelate', {size: 16}], ['emboss', {}], ['edges', {}],
];
describe('complete raster tool matrix', () => {
    it('round-trips the loaded raster through PSD and PEA without pixel loss', () => {
        const document = createDocument('Photo format QA', source.width, source.height, 'transparent');
        document.layers[0].surface = source;
        document.guides = [{axis: 'x', position: Math.floor(source.width / 2)}];
        const psd = importPsd(exportPsd(document), 'PSD round trip');
        const project = importProject(exportProject(document));
        expect(fingerprint(composite(psd))).toBe(originalHash);
        expect(fingerprint(composite(project))).toBe(originalHash);
        expect(project.guides).toEqual(document.guides);
        expect(fingerprint(source)).toBe(originalHash);
    }, 30000);
    it.each(filters)('%s changes rendered pixels without modifying its source', (name, parameters) => {
        const result = filterPixels(source, name, parameters);
        expect([result.width, result.height]).toEqual([source.width, source.height]);
        expect(fingerprint(result)).not.toBe(originalHash);
        expect(fingerprint(source)).toBe(originalHash);
        preview(name, result);
    }, 30000);
    it.each(['blur', 'sharpen', 'smudge', 'dodge', 'burn', 'sponge'])('%s brush changes its stroke area and preserves untouched corners', name => {
        const points = [{x: source.width * 0.55, y: source.height * 0.4}, {x: source.width * 0.65, y: source.height * 0.45}];
        const result = brushFilter(source, points, source.width * 0.18, 0.8, name, 0.7);
        expect(fingerprint(result)).not.toBe(originalHash);
        expect([...ctx(result).getImageData(0, 0, 4, 4).data]).toEqual([...ctx(source).getImageData(0, 0, 4, 4).data]);
        expect(fingerprint(source)).toBe(originalHash);
        preview(`${name} brush`, result);
    }, 30000);
    it.each(['clone', 'heal'] as const)('%s retouching changes the destination and keeps the source immutable', type => {
        const result = retouch(source, {type, points: [{x: source.width * 0.6, y: source.height * 0.35}, {x: source.width * 0.65, y: source.height * 0.4}], sourceX: source.width * 0.25, sourceY: source.height * 0.25, size: source.width * 0.15, hardness: 0.7, opacity: 0.8});
        expect(fingerprint(result)).not.toBe(originalHash);
        expect(fingerprint(source)).toBe(originalHash);
        preview(type, result);
    }, 30000);
    it.each(['push', 'bloat', 'shrink', 'twirl'] as const)('liquify %s deforms pixels and honors zero opacity', mode => {
        const points = [{x: source.width * 0.5, y: source.height * 0.35}, {x: source.width * 0.58, y: source.height * 0.4}];
        const result = liquify(source, points, source.width * 0.3, mode, 0.8, 0.7);
        expect(fingerprint(result)).not.toBe(originalHash);
        expect(fingerprint(liquify(source, points, source.width * 0.3, mode, 0, 0.7))).toBe(originalHash);
        expect(fingerprint(source)).toBe(originalHash);
        preview(`Liquify ${mode}`, result);
    }, 30000);
    it('supports pencil, brush, fill and gradient with zero-opacity source preservation', () => {
        const points = [{x: source.width * 0.4, y: source.height * 0.4}, {x: source.width * 0.6, y: source.height * 0.5}];

        for (const operation of [
            {type: 'pencil' as const, points, size: 20, color: '#00ff00', opacity: 1},
            {type: 'brush' as const, points, size: 30, hardness: 0.5, color: '#00ff00', opacity: 0.8},
            {type: 'fill' as const, x: 10, y: 10, tolerance: 0.1, color: '#00ff00', opacity: 0.8},
            {type: 'gradient' as const, startX: 0, startY: 0, endX: source.width, endY: source.height, startColor: '#00ff00', endColor: '#0000ff', opacity: 0.8},
        ]) {
            expect(fingerprint(paint(source, operation))).not.toBe(originalHash);
            expect(fingerprint(paint(source, {...operation, opacity: 0}))).toBe(originalHash);
        }
    }, 30000);
});
