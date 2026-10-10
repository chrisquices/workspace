export type Point = {
    x: number;
    y: number;
};
export type Matrix = [
    number,
    number,
    number,
    number,
    number,
    number
];
export type Blend = GlobalCompositeOperation;
export interface VectorData {
    kind: 'rectangle' | 'ellipse' | 'line' | 'polygon' | 'path';
    points: Point[];
    fill: string;
    stroke: string;
    strokeWidth: number;
    closed: boolean;
}
export interface TextData {
    text: string;
    x: number;
    y: number;
    size: number;
    family: string;
    color: string;
    bold: boolean;
    italic: boolean;
    align: CanvasTextAlign;
    leading: number;
}
export interface Effects {
    shadow: boolean;
    shadowColor: string;
    shadowBlur: number;
    shadowX: number;
    shadowY: number;
    stroke: number;
    strokeColor: string;
    overlay: string;
}
export interface Layer {
    id: string;
    name: string;
    kind: 'raster' | 'text' | 'shape' | 'group';
    visible: boolean;
    locked: boolean;
    opacity: number;
    blend: Blend;
    matrix: Matrix;
    surface: HTMLCanvasElement;
    mask: HTMLCanvasElement | null;
    maskEnabled: boolean;
    clipping: boolean;
    effects: Effects;
    text?: TextData;
    vector?: VectorData;
    children: Layer[];
    expanded: boolean;
}
export interface Guide {
    axis: 'x' | 'y';
    position: number;
}
export interface DocumentState {
    width: number;
    height: number;
    name: string;
    layers: Layer[];
    activeId: string;
    selection: HTMLCanvasElement | null;
    guides: Guide[];
    version: string;
}
export interface EditorDocument extends DocumentState {
    id: string;
    savedVersion: string;
    history: {
        label: string;
        state: DocumentState;
    }[];
    historyIndex: number;
    warnings: string[];
}
export const blendModes: {
    label: string;
    value: Blend;
}[] = [
        { label: 'Normal', value: 'source-over' }, { label: 'Darken', value: 'darken' },
        { label: 'Multiply', value: 'multiply' }, { label: 'Color Burn', value: 'color-burn' },
        { label: 'Lighten', value: 'lighten' }, { label: 'Screen', value: 'screen' },
        { label: 'Color Dodge', value: 'color-dodge' }, { label: 'Linear Dodge (Add)', value: 'lighter' },
        { label: 'Overlay', value: 'overlay' }, { label: 'Soft Light', value: 'soft-light' },
        { label: 'Hard Light', value: 'hard-light' }, { label: 'Difference', value: 'difference' },
        { label: 'Exclusion', value: 'exclusion' }, { label: 'Hue', value: 'hue' },
        { label: 'Saturation', value: 'saturation' }, { label: 'Color', value: 'color' }, { label: 'Luminosity', value: 'luminosity' },
    ];
export const identity = (): Matrix => [1, 0, 0, 1, 0, 0];
export const uid = () => crypto.randomUUID();
export function dimensions(width: number, height: number) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 16384 || height > 16384 || width * height > 16777216) {
        throw new Error('Use whole-pixel dimensions from 1 to 16384, with at most 16 megapixels.');
    }
}
export function canvas(width: number, height: number, color?: string): HTMLCanvasElement {
    dimensions(width, height);
    const result = document.createElement('canvas');
    result.width = width;
    result.height = height;

    if (color && color !== 'transparent') {
        const context = ctx(result);
        context.fillStyle = color;
        context.fillRect(0, 0, width, height);
    }

    return result;
}
export function ctx(surface: HTMLCanvasElement) {
    const context = surface.getContext('2d', { willReadFrequently: true });

    if (!context) {
        throw new Error('A Canvas 2D context is required.');
    }

    return context;
}
export function copyCanvas(source: HTMLCanvasElement) {
    const result = canvas(source.width, source.height);
    ctx(result).drawImage(source, 0, 0);

    return result;
}
export function createLayer(width: number, height: number, name = 'Layer 1', color?: string): Layer {
    return {
        id: uid(), name, kind: 'raster', visible: true, locked: false, opacity: 1, blend: 'source-over', matrix: identity(),
        surface: canvas(width, height, color), mask: null, maskEnabled: true, clipping: false, children: [], expanded: true,
        effects: { shadow: false, shadowColor: '#000000', shadowBlur: 8, shadowX: 6, shadowY: 6, stroke: 0, strokeColor: '#000000', overlay: '' },
    };
}
function cloneLayer(layer: Layer): Layer {
    return {
        ...layer, matrix: [...layer.matrix], effects: { ...layer.effects }, text: layer.text ? { ...layer.text } : undefined,
        vector: layer.vector ? { ...layer.vector, points: layer.vector.points.map(point => ({ ...point })) } : undefined,
        children: layer.children.map(cloneLayer)
    };
}
export function snapshot(doc: DocumentState): DocumentState {
    return {
        width: doc.width, height: doc.height, name: doc.name, activeId: doc.activeId, version: doc.version,
        layers: doc.layers.map(cloneLayer), selection: doc.selection, guides: doc.guides.map(guide => ({ ...guide }))
    };
}
export function createDocument(name: string, width: number, height: number, background = '#ffffff'): EditorDocument {
    dimensions(width, height);
    const layer = createLayer(width, height, background === 'transparent' ? 'Layer 1' : 'Background', background);
    const doc: EditorDocument = {
        id: uid(), name: name.trim() || 'Untitled', width, height, layers: [layer], activeId: layer.id,
        selection: null, guides: [], version: uid(), savedVersion: '', history: [], historyIndex: 0, warnings: []
    };
    doc.history.push({ label: 'New', state: snapshot(doc) });

    return doc;
}
export function getLayer(doc: DocumentState, id = doc.activeId): Layer | undefined {
    for (const layer of doc.layers) {
        if (layer.id === id) {
            return layer;
        }

        const found = getLayer({ ...doc, layers: layer.children }, id);

        if (found) {
            return found;
        }
    }
}
export function getContainer(doc: DocumentState, id: string): Layer[] | undefined {
    if (doc.layers.some(layer => layer.id === id)) {
        return doc.layers;
    }

    for (const layer of doc.layers) {
        const result = getContainer({ ...doc, layers: layer.children }, id);

        if (result) {
            return result;
        }
    }
}
export function flatten(layers: Layer[], depth = 0): {
    layer: Layer;
    depth: number;
}[] {
    return layers.slice().reverse().flatMap(layer => [{ layer, depth }, ...(layer.kind === 'group' && layer.expanded ? flatten(layer.children, depth + 1) : [])]);
}
export function editable(doc: EditorDocument, allowGroup = false): Layer {
    const layer = getLayer(doc);

    if (!layer) {
        throw new Error('Select a layer first.');
    }
    if (layer.locked) {
        throw new Error('Unlock the layer before editing.');
    }
    if (layer.kind === 'group' && !allowGroup) {
        throw new Error('Select a layer inside the group.');
    }

    return layer;
}
export function checkpoint(doc: EditorDocument, label: string) {
    doc.version = uid();
    doc.history.splice(doc.historyIndex + 1);
    doc.history.push({ label, state: snapshot(doc) });

    while (doc.history.length > 40) {
        doc.history.shift();
    }

    // Immutable bitmap references are shared by snapshots; only newly edited pixels consume space.
    while (doc.history.length > 2 && historyBytes(doc) > 256 * 1024 * 1024) {
        doc.history.shift();
    }

    doc.historyIndex = doc.history.length - 1;
}
function historyBytes(doc: EditorDocument) {
    const surfaces = new Set<HTMLCanvasElement>();
    const visit = (layers: Layer[]) => {
        for (const layer of layers) {
            surfaces.add(layer.surface);

            if (layer.mask) {
                surfaces.add(layer.mask);
            }

            visit(layer.children);
        }
    };

    for (const entry of doc.history) {
        visit(entry.state.layers);

        if (entry.state.selection) {
            surfaces.add(entry.state.selection);
        }
    }

    return [...surfaces].reduce((sum, surface) => sum + surface.width * surface.height * 4, 0);
}
export function transact(doc: EditorDocument, label: string, operation: () => void) {
    const before = snapshot(doc);

    try {
        operation();
        checkpoint(doc, label);
    } catch (error) {
        Object.assign(doc, before);

        throw error;
    }
}
export function restoreHistory(doc: EditorDocument, index: number) {
    if (index < 0 || index >= doc.history.length) {
        return;
    }

    Object.assign(doc, snapshot(doc.history[index].state));
    doc.historyIndex = index;
}
function countLayers(layers: Layer[]): number {
    return layers.reduce((total, layer) => total + 1 + countLayers(layer.children), 0);
}
export function addLayer(doc: EditorDocument, layer: Layer) {
    if (countLayers(doc.layers) >= 128) {
        throw new Error('The local editor supports up to 128 layers.');
    }

    const active = getLayer(doc);
    const container = active?.kind === 'group' ? active.children : getContainer(doc, doc.activeId) || doc.layers;
    const index = container.findIndex(item => item.id === doc.activeId);
    container.splice(index < 0 ? container.length : index + 1, 0, layer);
    doc.activeId = layer.id;
}
export function removeLayer(doc: EditorDocument) {
    const layer = getLayer(doc);

    if (!layer || layer.locked) {
        throw new Error('Select an unlocked layer.');
    }

    const container = getContainer(doc, layer.id)!;
    container.splice(container.indexOf(layer), 1);
    doc.activeId = container.at(-1)?.id || doc.layers.at(-1)?.id || '';
}
export function duplicateLayer(doc: EditorDocument) {
    const layer = getLayer(doc);

    if (!layer) {
        return;
    }

    const duplicate = cloneLayer(layer);
    const renew = (item: Layer) => {
        item.id = uid();
        item.children.forEach(renew);
    };
    renew(duplicate);
    duplicate.name += ' copy';
    duplicate.locked = false;
    addLayer(doc, duplicate);
}
export function moveLayer(doc: EditorDocument, sourceId: string, targetId: string, inside = false) {
    const source = getLayer(doc, sourceId);
    const target = getLayer(doc, targetId);

    if (!source || !target || source.id === target.id || source.locked) {
        return;
    }
    if (getLayer({ ...doc, layers: source.children }, target.id)) {
        throw new Error('A group cannot contain itself.');
    }

    const origin = getContainer(doc, sourceId)!;
    const destination = inside && target.kind === 'group' ? target.children : getContainer(doc, targetId)!;
    origin.splice(origin.indexOf(source), 1);
    destination.splice(inside && target.kind === 'group' ? destination.length : destination.indexOf(target) + 1, 0, source);
}
export function multiply(a: Matrix, b: Matrix): Matrix {
    return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
}
export function content(layer: Layer, width: number, height: number): HTMLCanvasElement {
    if (layer.kind === 'group') {
        return compositeLayers(layer.children, width, height);
    }
    if (layer.kind === 'raster') {
        return layer.surface;
    }

    const result = canvas(layer.surface.width, layer.surface.height);
    const context = ctx(result);

    if (layer.text) {
        const t = layer.text;
        context.font = `${t.italic ? 'italic ' : ''}${t.bold ? 'bold ' : ''}${t.size}px "${t.family.replaceAll('"', '')}"`;
        context.fillStyle = t.color;
        context.textAlign = t.align;
        context.textBaseline = 'top';
        t.text.split('\n').forEach((line, index) => context.fillText(line, t.x, t.y + index * t.size * t.leading));
    }
    if (layer.vector) {
        const v = layer.vector;
        const [a, b = a] = v.points;

        if (!a) {
            return result;
        }

        context.beginPath();

        if (v.kind === 'rectangle') {
            context.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        } else if (v.kind === 'ellipse') {
            context.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(0.1, Math.abs(b.x - a.x) / 2), Math.max(0.1, Math.abs(b.y - a.y) / 2), 0, 0, Math.PI * 2);
        } else {
            context.moveTo(a.x, a.y);
            v.points.slice(1).forEach(point => context.lineTo(point.x, point.y));
        }
        if (v.closed) {
            context.closePath();
        }
        if (v.fill !== 'transparent' && v.kind !== 'line') {
            context.fillStyle = v.fill;
            context.fill();
        }
        if (v.strokeWidth) {
            context.strokeStyle = v.stroke;
            context.lineWidth = v.strokeWidth;
            context.stroke();
        }
    }

    return result;
}
export function layerPixels(layer: Layer, width: number, height: number, withEffects = true): HTMLCanvasElement {
    const result = canvas(width, height);
    const context = ctx(result);
    context.setTransform(...layer.matrix);
    context.drawImage(content(layer, width, height), 0, 0);
    context.resetTransform();

    if (layer.mask && layer.maskEnabled) {
        context.globalCompositeOperation = 'destination-in';
        context.drawImage(layer.mask, 0, 0);
        context.globalCompositeOperation = 'source-over';
    }
    if (!withEffects) {
        return result;
    }

    const e = layer.effects;

    if (e.overlay) {
        context.globalCompositeOperation = 'source-atop';
        context.fillStyle = e.overlay;
        context.fillRect(0, 0, width, height);
        context.globalCompositeOperation = 'source-over';
    }
    if (e.shadow || e.stroke) {
        const styled = canvas(width, height);
        const c = ctx(styled);

        if (e.shadow) {
            const shadow = copyCanvas(result);
            const shadowContext = ctx(shadow);
            shadowContext.globalCompositeOperation = 'source-in';
            shadowContext.fillStyle = e.shadowColor;
            shadowContext.fillRect(0, 0, width, height);
            c.filter = `blur(${e.shadowBlur}px)`;
            c.drawImage(shadow, e.shadowX, e.shadowY);
            c.filter = 'none';
        }
        if (e.stroke > 0) {
            const outline = canvas(width, height);
            const o = ctx(outline);

            for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 16) {
                o.drawImage(result, Math.cos(angle) * e.stroke, Math.sin(angle) * e.stroke);
            }

            o.globalCompositeOperation = 'source-in';
            o.fillStyle = e.strokeColor;
            o.fillRect(0, 0, width, height);
            c.drawImage(outline, 0, 0);
        }

        c.drawImage(result, 0, 0);

        return styled;
    }

    return result;
}
export function compositeLayers(layers: Layer[], width: number, height: number) {
    const result = canvas(width, height);
    const context = ctx(result);
    let base: HTMLCanvasElement | null = null;

    for (const layer of layers) {
        if (!layer.visible) {
            if (!layer.clipping) {
                base = null;
            }

            continue;
        }

        const surface = layerPixels(layer, width, height);

        if (layer.clipping) {
            const c = ctx(surface);

            if (base) {
                c.globalCompositeOperation = 'destination-in';
                c.drawImage(base, 0, 0);
            } else {
                c.clearRect(0, 0, width, height);
            }
        } else {
            base = surface;
        }

        context.globalAlpha = layer.opacity;
        context.globalCompositeOperation = layer.blend;
        context.drawImage(surface, 0, 0);
    }

    return result;
}
export function composite(doc: DocumentState) {
    return compositeLayers(doc.layers, doc.width, doc.height);
}
export function rasterize(doc: EditorDocument, layer: Layer) {
    layer.surface = layerPixels(layer, doc.width, doc.height, false);
    layer.kind = 'raster';
    layer.matrix = identity();
    layer.text = undefined;
    layer.vector = undefined;
    layer.children = [];
    layer.mask = null;
}
export function replacePixels(doc: DocumentState, layer: Layer, next: HTMLCanvasElement) {
    if (doc.selection) {
        const prior = layerPixels({ ...layer, mask: null }, doc.width, doc.height, false);
        const before = ctx(prior).getImageData(0, 0, doc.width, doc.height);
        const after = ctx(next).getImageData(0, 0, doc.width, doc.height);
        const mask = ctx(doc.selection).getImageData(0, 0, doc.width, doc.height).data;

        for (let i = 0; i < before.data.length; i += 4) {
            const amount = mask[i + 3] / 255;
            const beforeAlpha = before.data[i + 3] / 255;
            const afterAlpha = after.data[i + 3] / 255;
            const alpha = beforeAlpha * (1 - amount) + afterAlpha * amount;

            for (let channel = 0; channel < 3; channel++) {
                after.data[i + channel] = alpha ? (before.data[i + channel] * beforeAlpha * (1 - amount) + after.data[i + channel] * afterAlpha * amount) / alpha : 0;
            }

            after.data[i + 3] = alpha * 255;
        }

        ctx(next).putImageData(after, 0, 0);
    }

    layer.surface = next;
    layer.kind = 'raster';
    layer.matrix = identity();
    layer.text = undefined;
    layer.vector = undefined;
    layer.children = [];
}
export function resize(doc: EditorDocument, width: number, height: number, resample: boolean, offsetX = 0, offsetY = 0) {
    dimensions(width, height);
    const scale: Matrix = resample ? [width / doc.width, 0, 0, height / doc.height, 0, 0] : [1, 0, 0, 1, offsetX, offsetY];
    const visit = (layers: Layer[]) => {
        for (const layer of layers) {
            if (layer.kind === 'group') {
                const inverse: Matrix = [1 / scale[0], 0, 0, 1 / scale[3], -scale[4] / scale[0], -scale[5] / scale[3]];
                layer.matrix = multiply(scale, multiply(layer.matrix, inverse));
                visit(layer.children);
            } else {
                layer.matrix = multiply(scale, layer.matrix);
            }
            if (layer.mask) {
                const mask = canvas(width, height);
                const c = ctx(mask);
                c.setTransform(...scale);
                c.drawImage(layer.mask, 0, 0);
                layer.mask = mask;
            }
        }
    };
    visit(doc.layers);
    doc.guides = doc.guides.map(guide => ({ ...guide, position: guide.position * (resample ? (guide.axis === 'x' ? scale[0] : scale[3]) : 1) + (guide.axis === 'x' ? offsetX : offsetY) }));
    doc.width = width;
    doc.height = height;
    doc.selection = null;
}
