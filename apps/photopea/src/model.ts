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
    maskMatrix?: Matrix;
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
        ...layer, matrix: [...layer.matrix], maskMatrix: layer.maskMatrix ? [...layer.maskMatrix] : undefined, effects: { ...layer.effects }, text: layer.text ? { ...layer.text } : undefined,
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
export function ancestors(doc: DocumentState, id: string): Layer[] {
    const find = (layers: Layer[], parents: Layer[]): Layer[] | undefined => {
        for (const layer of layers) {
            if (layer.id === id) return parents;

            const result = find(layer.children, [...parents, layer]);

            if (result) return result;
        }
    };

    return find(doc.layers, []) || [];
}
export function parentMatrix(doc: DocumentState, id: string): Matrix {
    return ancestors(doc, id).reduce((matrix, layer) => multiply(matrix, layer.matrix), identity());
}
export function inverseMatrix(matrix: Matrix): Matrix {
    const inverse = new DOMMatrix(matrix).inverse();

    if (![inverse.a, inverse.b, inverse.c, inverse.d, inverse.e, inverse.f].every(Number.isFinite)) {
        throw new Error('The group transform is not invertible. Reset its scale before editing.');
    }

    return [inverse.a, inverse.b, inverse.c, inverse.d, inverse.e, inverse.f];
}
export function transformedSurface(source: HTMLCanvasElement, matrix: Matrix, width = source.width, height = source.height) {
    const result = canvas(width, height);
    const context = ctx(result);
    context.setTransform(...matrix);
    context.drawImage(source, 0, 0);

    return result;
}
export function documentLayerPixels(doc: DocumentState, layer: Layer, withEffects = true) {
    return layerPixels(layer, doc.width, doc.height, withEffects, parentMatrix(doc, layer.id));
}
export function localDelta(doc: DocumentState, layer: Layer, delta: Matrix): Matrix {
    const parent = parentMatrix(doc, layer.id);

    return multiply(inverseMatrix(parent), multiply(delta, parent));
}
export function transformLayer(layer: Layer, delta: Matrix) {
    layer.matrix = multiply(delta, layer.matrix);

    transformMask(layer, delta);
}
export function transformMask(layer: Layer, delta: Matrix) {
    if (!layer.mask) return;
    if (layer.maskMatrix) {
        layer.maskMatrix = multiply(delta, layer.maskMatrix);
    } else {
        layer.mask = transformedSurface(layer.mask, delta);
    }
}
export function layerMaskPixels(layer: Layer, width: number, height: number, parent: Matrix = identity()) {
    return layer.mask ? transformedSurface(layer.mask, multiply(parent, layer.maskMatrix || identity()), width, height) : canvas(width, height);
}
export function hitLayer(doc: DocumentState, point: Point): Layer | undefined {
    if (point.x < 0 || point.y < 0 || point.x >= doc.width || point.y >= doc.height) return;

    const alphaAt = (layer: Layer, parent: Matrix) => ctx(layerPixels(layer, doc.width, doc.height, true, parent)).getImageData(Math.floor(point.x), Math.floor(point.y), 1, 1).data[3];
    const visit = (layers: Layer[], parent: Matrix): Layer | undefined => {
        for (let index = layers.length - 1; index >= 0; index--) {
            const layer = layers[index];

            if (!layer.visible || !layer.opacity || !alphaAt(layer, parent)) continue;
            if (layer.clipping) {
                const base = layers.slice(0, index).reverse().find(item => !item.clipping);

                if (!base?.visible || !alphaAt(base, parent)) continue;
            }
            if (layer.kind === 'group') {
                const child = visit(layer.children, multiply(parent, layer.matrix));

                if (child) return child;
            }

            return layer;
        }
    };

    return visit(doc.layers, identity());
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

    if (countLayers(doc.layers) + countLayers([duplicate]) > 128) {
        throw new Error('The local editor supports up to 128 layers.');
    }

    const container = getContainer(doc, layer.id)!;
    container.splice(container.indexOf(layer) + 1, 0, duplicate);
    doc.activeId = duplicate.id;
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
    const sourceParent = parentMatrix(doc, sourceId);
    const targetParent = inside && target.kind === 'group' ? multiply(parentMatrix(doc, targetId), target.matrix) : parentMatrix(doc, targetId);

    if (origin !== destination) {
        if (source.mask) source.maskMatrix ||= identity();

        transformLayer(source, multiply(inverseMatrix(targetParent), sourceParent));
    }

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
export function layerPixels(layer: Layer, width: number, height: number, withEffects = true, parent: Matrix = identity()): HTMLCanvasElement {
    const matrix = multiply(parent, layer.matrix);
    const result = layer.kind === 'group' ? compositeLayers(layer.children, width, height, matrix) : canvas(width, height);
    const context = ctx(result);
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';

    if (layer.kind !== 'group') {
        context.setTransform(...matrix);
        context.drawImage(content(layer, width, height), 0, 0);
        context.resetTransform();
    }

    if (layer.mask && layer.maskEnabled) {
        const mask = layerMaskPixels(layer, width, height, parent);
        context.globalCompositeOperation = 'destination-in';
        context.drawImage(mask, 0, 0);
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
            c.filter = `blur(${e.shadowBlur * Math.sqrt(Math.abs(parent[0] * parent[3] - parent[1] * parent[2]))}px)`;
            c.drawImage(shadow, parent[0] * e.shadowX + parent[2] * e.shadowY, parent[1] * e.shadowX + parent[3] * e.shadowY);
            c.filter = 'none';
        }
        if (e.stroke > 0) {
            const outline = canvas(width, height);
            const o = ctx(outline);

            for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 16) {
                const x = Math.cos(angle) * e.stroke, y = Math.sin(angle) * e.stroke;
                o.drawImage(result, parent[0] * x + parent[2] * y, parent[1] * x + parent[3] * y);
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
export function compositeLayers(layers: Layer[], width: number, height: number, parent: Matrix = identity()): HTMLCanvasElement {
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

        const surface = layerPixels(layer, width, height, true, parent);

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
    layer.surface = documentLayerPixels(doc, layer, false);
    layer.kind = 'raster';
    layer.matrix = inverseMatrix(parentMatrix(doc, layer.id));
    layer.text = undefined;
    layer.vector = undefined;
    layer.children = [];
    layer.mask = null;
    layer.maskMatrix = undefined;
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
                if (layer.maskMatrix) {
                    layer.maskMatrix = multiply(scale, layer.maskMatrix);
                } else {
                    layer.mask = transformedSurface(layer.mask, scale, width, height);
                }
            }
        }
    };
    visit(doc.layers);
    doc.guides = doc.guides.map(guide => ({ ...guide, position: guide.position * (resample ? (guide.axis === 'x' ? scale[0] : scale[3]) : 1) + (guide.axis === 'x' ? offsetX : offsetY) }));
    doc.width = width;
    doc.height = height;
    doc.selection = null;
}
