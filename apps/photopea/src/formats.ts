import { readPsd, writePsd, initializeCanvas } from 'ag-psd';
import type { Layer as PsdLayer, BlendMode } from 'ag-psd';
import UPNG from 'upng-js';
import { canvas, composite, createDocument, createLayer, ctx, dimensions, identity, layerMaskPixels, layerPixels, snapshot, blendModes } from './model';
import type { EditorDocument, Layer, Blend, Matrix, TextData, VectorData, Point } from './model';
initializeCanvas(canvas);
const maximumFileSize = 128 * 1024 * 1024;
export const fileAccept = '.psd,.pea,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg,.avif,.ttf,.otf,.woff,.woff2';
export const psdNotice = 'PSD preserves raster layers, groups, visibility, opacity, supported blend modes and raster masks. Text, vector content, transforms and effects are rasterized on export. Transformed or styled groups are merged on export. Use .pea to retain this editor’s editable text and shapes.';
function pngPixels(buffer: ArrayBuffer) {
    if (buffer.byteLength < 24) {
        throw new Error('Invalid PNG file.');
    }

    const view = new DataView(buffer);
    dimensions(view.getUint32(16), view.getUint32(20));
    const image = UPNG.decode(buffer);
    const result = canvas(image.width, image.height);
    const pixels = ctx(result).createImageData(image.width, image.height);
    pixels.data.set(new Uint8Array(UPNG.toRGBA8(image)[0]));
    ctx(result).putImageData(pixels, 0, 0);

    return result;
}
export function pngBuffer(source: HTMLCanvasElement) {
    const image = ctx(source).getImageData(0, 0, source.width, source.height);

    return UPNG.encode([image.data.buffer as ArrayBuffer], source.width, source.height, 0);
}
function psdBlend(blend: Blend): BlendMode {
    if (blend === 'source-over') {
        return 'normal';
    }
    if (blend === 'lighter') {
        return 'linear dodge';
    }

    return blend.replaceAll('-', ' ') as BlendMode;
}
function localBlend(blend: string): Blend {
    if (blend === 'normal' || blend === 'pass through') {
        return 'source-over';
    }
    if (blend === 'linear dodge') {
        return 'lighter';
    }

    const match = blend.replaceAll(' ', '-') as Blend;

    return blendModes.some(mode => mode.value === match) ? match : 'source-over';
}
export function exportPsd(doc: EditorDocument): ArrayBuffer {
    const convert = (layer: Layer): PsdLayer => {
        const base: PsdLayer = { name: layer.name, opacity: layer.opacity, hidden: !layer.visible, blendMode: psdBlend(layer.blend), clipping: layer.clipping };

        if (layer.kind === 'group' && layer.matrix.every((value, index) => value === identity()[index]) && !layer.effects.shadow && !layer.effects.stroke && !layer.effects.overlay) {
            base.children = layer.children.map(convert);
            base.opened = layer.expanded;
        } else {
            base.canvas = layerPixels({ ...layer, mask: null }, doc.width, doc.height);
            base.left = 0;
            base.top = 0;
        }
        if (layer.mask) {
            const mask = canvas(doc.width, doc.height);
            const pixels = ctx(layerMaskPixels(layer, doc.width, doc.height)).getImageData(0, 0, doc.width, doc.height);

            for (let i = 0; i < pixels.data.length; i += 4) {
                pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = pixels.data[i + 3];
                pixels.data[i + 3] = 255;
            }

            ctx(mask).putImageData(pixels, 0, 0);
            base.mask = { canvas: mask, left: 0, top: 0, right: doc.width, bottom: doc.height, defaultColor: 0, disabled: !layer.maskEnabled };
        }

        return base;
    };

    return writePsd({ width: doc.width, height: doc.height, children: doc.layers.map(convert), canvas: composite(doc) }, { generateThumbnail: false });
}
export function importPsd(buffer: ArrayBuffer, name: string) {
    if (buffer.byteLength < 26) {
        throw new Error('This PSD is truncated.');
    }

    const view = new DataView(buffer);

    if (view.getUint32(0) !== 0x38425053 || view.getUint16(4) !== 1) {
        throw new Error('Only standard PSD files are supported; PSB is not supported.');
    }

    dimensions(view.getUint32(18), view.getUint32(14));

    if (view.getUint16(22) !== 8 || view.getUint16(24) !== 3) {
        throw new Error('Convert this PSD to 8-bit RGB before importing. CMYK, Lab and high bit-depth PSDs are not supported.');
    }

    const psd = readPsd(buffer, { skipThumbnail: true, useImageData: false, throwForMissingFeatures: false, skipLinkedFilesData: true, totalMemoryLimit: 512 * 1024 * 1024 });
    const doc = createDocument(name, psd.width, psd.height, 'transparent');
    let count = 0;
    const warnings = new Set<string>();
    const convert = (source: PsdLayer): Layer => {
        if (++count > 128) {
            throw new Error('This document contains more than 128 layers.');
        }

        const layer = createLayer(psd.width, psd.height, source.name || 'Layer');
        layer.opacity = source.opacity ?? 1;
        layer.visible = !source.hidden;
        layer.blend = localBlend(source.blendMode || 'normal');
        layer.clipping = !!source.clipping;

        if (source.blendMode && psdBlend(layer.blend) !== source.blendMode && source.blendMode !== 'pass through') {
            warnings.add(`Unsupported blend mode “${source.blendMode}” was replaced with Normal.`);
        }
        if (source.children) {
            layer.kind = 'group';
            layer.children = source.children.map(convert);
            layer.expanded = source.opened ?? true;
        } else if (source.canvas) {
            ctx(layer.surface).drawImage(source.canvas, source.left || 0, source.top || 0);
        }
        if (source.text || source.vectorMask || source.placedLayer || source.adjustment) {
            warnings.add('Text, vectors, smart objects and adjustment layers use their stored raster preview. Their original editable parameters are not retained.');
        }
        if (source.effects) {
            warnings.add('Imported PSD layer effects are not recreated; the appearance can differ.');
        }
        if (source.mask?.canvas) {
            const m = source.mask;
            const mask = canvas(psd.width, psd.height, `rgba(255,255,255,${(m.defaultColor ?? 255) / 255})`);
            const pixels = ctx(m.canvas!).getImageData(0, 0, m.canvas!.width, m.canvas!.height);

            for (let i = 0; i < pixels.data.length; i += 4) {
                pixels.data[i + 3] = pixels.data[i];
                pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255;
            }

            ctx(mask).putImageData(pixels, m.left || 0, m.top || 0);
            layer.mask = mask;
            layer.maskEnabled = !m.disabled;
        }

        return layer;
    };
    doc.layers = psd.children?.length ? psd.children.map(convert) : doc.layers;

    if (!psd.children?.length && psd.canvas) {
        doc.layers[0].surface = psd.canvas;
    }

    doc.activeId = doc.layers.at(-1)?.id || '';
    doc.warnings = [...warnings];
    doc.savedVersion = doc.version;
    doc.history = [{ label: 'Open', state: snapshot(doc) }];

    return doc;
}
export function exportProject(doc: EditorDocument): string {
    const convert = (layer: Layer): object => ({ ...layer, surface: layer.surface.toDataURL('image/png'), mask: layer.mask?.toDataURL('image/png') ?? null, children: layer.children.map(convert) });

    return JSON.stringify({ format: 'photopea-local', version: 1, name: doc.name, width: doc.width, height: doc.height, layers: doc.layers.map(convert), guides: doc.guides });
}
function readDataPng(value: unknown): HTMLCanvasElement {
    if (typeof value !== 'string' || !value.startsWith('data:image/png;base64,')) {
        throw new Error('Project bitmaps must be embedded PNG images.');
    }

    const bytes = Uint8Array.from(atob(value.slice(22)), char => char.charCodeAt(0));

    return pngPixels(bytes.buffer);
}
export function importProject(json: string) {
    const data = JSON.parse(json);

    if (data.format !== 'photopea-local' || data.version !== 1 || !Array.isArray(data.layers)) {
        throw new Error('Unsupported or damaged .pea project.');
    }

    dimensions(data.width, data.height);
    const doc = createDocument(String(data.name || 'Untitled'), data.width, data.height, 'transparent');
    let count = 0;
    const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 1000000;
    const convert = (source: Record<string, any>, depth = 0): Layer => {
        if (++count > 128 || depth > 16) {
            throw new Error('Project layer limit exceeded.');
        }
        if (!source || !['raster', 'text', 'shape', 'group'].includes(source.kind)) {
            throw new Error('Invalid project layer.');
        }

        const layer = createLayer(doc.width, doc.height, String(source.name || 'Layer').slice(0, 256));
        layer.kind = source.kind;
        layer.surface = readDataPng(source.surface);
        layer.mask = source.mask ? readDataPng(source.mask) : null;
        layer.visible = source.visible !== false;
        layer.locked = source.locked === true;
        layer.expanded = source.expanded !== false;
        layer.opacity = finite(source.opacity) ? Math.max(0, Math.min(1, source.opacity)) : 1;
        layer.blend = blendModes.some(mode => mode.value === source.blend) ? source.blend : 'source-over';
        layer.matrix = Array.isArray(source.matrix) && source.matrix.length === 6 && source.matrix.every(finite) ? source.matrix as Matrix : identity();
        layer.maskMatrix = Array.isArray(source.maskMatrix) && source.maskMatrix.length === 6 && source.maskMatrix.every(finite) ? source.maskMatrix as Matrix : undefined;
        layer.maskEnabled = source.maskEnabled !== false;
        layer.clipping = source.clipping === true;

        if (source.text) {
            const t = source.text;

            if (typeof t.text !== 'string' || t.text.length > 100000 || ![t.x, t.y, t.size, t.leading].every(finite) || typeof t.family !== 'string' || typeof t.color !== 'string') {
                throw new Error('Invalid text layer.');
            }

            layer.text = { ...t, align: ['left', 'center', 'right'].includes(t.align) ? t.align : 'left' } as TextData;
        }
        if (source.vector) {
            const v = source.vector;

            if (!['rectangle', 'ellipse', 'line', 'polygon', 'path'].includes(v.kind) || !Array.isArray(v.points) || v.points.length > 100000 || !v.points.every((p: Point) => p && finite(p.x) && finite(p.y)) || !finite(v.strokeWidth) || typeof v.fill !== 'string' || typeof v.stroke !== 'string') {
                throw new Error('Invalid vector layer.');
            }

            layer.vector = v as VectorData;
        }
        if (source.effects) {
            for (const key of ['shadowBlur', 'shadowX', 'shadowY', 'stroke'] as const) {
                if (finite(source.effects[key])) {
                    layer.effects[key] = source.effects[key];
                }
            }

            for (const key of ['shadowColor', 'strokeColor', 'overlay'] as const) {
                if (typeof source.effects[key] === 'string') {
                    layer.effects[key] = source.effects[key];
                }
            }

            layer.effects.shadow = source.effects.shadow === true;
        }

        layer.children = Array.isArray(source.children) ? source.children.map(child => convert(child, depth + 1)) : [];

        return layer;
    };
    doc.layers = data.layers.map((layer: Record<string, any>) => convert(layer));
    doc.activeId = doc.layers.at(-1)?.id || '';
    doc.guides = Array.isArray(data.guides) ? data.guides.filter((guide: any) => ['x', 'y'].includes(guide.axis) && finite(guide.position)).slice(0, 1000) : [];
    doc.history = [{ label: 'Open', state: snapshot(doc) }];
    doc.savedVersion = doc.version;

    return doc;
}
export async function importFile(file: File): Promise<EditorDocument> {
    if (file.size > maximumFileSize) {
        throw new Error('Files larger than 128 MB are not supported.');
    }

    const extension = file.name.split('.').at(-1)?.toLowerCase();
    const name = file.name.replace(/\.[^.]+$/, '');

    if (extension === 'pea') {
        return importProject(await file.text());
    }
    if (extension === 'psd') {
        return importPsd(await file.arrayBuffer(), name);
    }

    let surface: HTMLCanvasElement;

    if (extension === 'png') {
        surface = pngPixels(await file.arrayBuffer());
    } else {
        if (extension === 'svg') {
            const source = await file.text();

            if (/<(?:script|foreignObject)\b|\bon\w+\s*=|(?:href|src)\s*=\s*["']\s*(?!#|data:image\/)|url\(\s*["']?\s*(?!#)/i.test(source)) {
                throw new Error('SVG imports must be self-contained, without scripts or external resources.');
            }
        }

        const url = URL.createObjectURL(file);

        try {
            const image = new Image();
            image.src = url;
            await image.decode();
            dimensions(image.naturalWidth, image.naturalHeight);
            surface = canvas(image.naturalWidth, image.naturalHeight);
            ctx(surface).drawImage(image, 0, 0);
        } finally {
            URL.revokeObjectURL(url);
        }
    }

    const doc = createDocument(name, surface.width, surface.height, 'transparent');
    doc.layers[0].surface = surface;
    doc.layers[0].name = 'Background';
    doc.savedVersion = doc.version;
    doc.history = [{ label: 'Open', state: snapshot(doc) }];

    if (extension === 'gif') {
        doc.warnings.push('Animated GIFs open as a single frame.');
    }
    if (extension === 'svg') {
        doc.warnings.push('SVG is rasterized when opened.');
    }

    return doc;
}
export function download(data: BlobPart, filename: string, type = 'application/octet-stream') {
    const url = URL.createObjectURL(new Blob([data], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function exportImage(doc: EditorDocument, format: 'png' | 'jpeg' | 'webp', width: number, height: number, quality: number): Promise<Blob> {
    dimensions(width, height);
    const output = canvas(width, height, format === 'jpeg' ? '#ffffff' : undefined);
    ctx(output).drawImage(composite(doc), 0, 0, width, height);

    if (format === 'png') {
        return new Blob([pngBuffer(output)], { type: 'image/png' });
    }

    return new Promise((resolve, reject) => output.toBlob(blob => blob && blob.type === `image/${format}` ? resolve(blob) : reject(new Error(`This browser cannot encode ${format.toUpperCase()}.`)), `image/${format}`, quality));
}
