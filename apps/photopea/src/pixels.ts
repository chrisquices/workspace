import { createImage } from 'workspace-packages/ui-interactions/image';
import type { ImageEngine, ImageLayerPaintOperation, ImageLayerRetouchOperation } from 'workspace-packages/ui-interactions/image';
import { canvas, copyCanvas, ctx } from './model';
import type { Point } from './model';
export function maskPixels(mask: HTMLCanvasElement) {
    const result = copyCanvas(mask);
    const context = ctx(result);
    const pixels = context.getImageData(0, 0, result.width, result.height);

    for (let i = 0; i < pixels.data.length; i += 4) {
        const alpha = pixels.data[i + 3];
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = alpha;
        pixels.data[i + 3] = 255;
    }

    context.putImageData(pixels, 0, 0);

    return result;
}
export function pixelsMask(source: HTMLCanvasElement) {
    const result = copyCanvas(source);
    const context = ctx(result);
    const pixels = context.getImageData(0, 0, result.width, result.height);

    for (let i = 0; i < pixels.data.length; i += 4) {
        const luminance = 0.2126 * pixels.data[i] + 0.7152 * pixels.data[i + 1] + 0.0722 * pixels.data[i + 2];
        pixels.data[i + 3] = luminance * pixels.data[i + 3] / 255;
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255;
    }

    context.putImageData(pixels, 0, 0);

    return result;
}
export function operate(source: HTMLCanvasElement, operation: (engine: ImageEngine, id: string) => void) {
    const engine = createImage(document.createElement('img'), {
        viewport: document.createElement('div'),
        canvasWidth: source.width, canvasHeight: source.height, wheelZoom: false, dragPan: false, pinchZoom: false, keyboardShortcuts: false
    });

    try {
        const id = engine.addLayer({ source });

        if (!id) {
            throw new Error('The editing layer could not be created.');
        }

        operation(engine, id);
        const result = canvas(source.width, source.height);

        if (!engine.render(result)) {
            throw new Error('The layer could not be rendered.');
        }

        return result;
    } finally {
        engine.destroy();
    }
}
export function paint(source: HTMLCanvasElement, operation: ImageLayerPaintOperation) {
    return operate(source, (engine, id) => {
        engine.createLayerPaint(id);
        engine.addLayerPaintOperation(id, operation);
    });
}
export function erase(source: HTMLCanvasElement, points: Point[], size: number, hardness: number, opacity: number) {
    return operate(source, (engine, id) => {
        engine.createLayerMask(id);
        engine.addLayerMaskOperation(id, { type: 'erase', points, size, hardness, opacity });
    });
}
export function retouch(source: HTMLCanvasElement, operation: ImageLayerRetouchOperation) {
    return operate(source, (engine, id) => {
        engine.createLayerRetouch(id);
        engine.addLayerRetouchOperation(id, operation);
    });
}
export function liquify(source: HTMLCanvasElement, points: Point[], size: number, type: 'push' | 'bloat' | 'shrink' | 'twirl', opacity = 1, hardness = 0.5) {
    return operate(source, (engine, id) => {
        engine.createLayerLiquify(id);
        engine.addLayerLiquifyOperation(id, { type, points, size, strength: 0.4 * opacity, density: hardness, rate: 0.5 });
    });
}
export function selectShape(width: number, height: number, type: string, points: Point[]) {
    const result = canvas(width, height);
    const c = ctx(result);
    const [a, b = a] = points;

    if (!a) {
        return result;
    }

    c.fillStyle = '#ffffff';
    c.beginPath();

    if (type === 'rectangle') {
        c.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    } else if (type === 'ellipse') {
        c.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, Math.PI * 2);
    } else {
        c.moveTo(a.x, a.y);
        points.slice(1).forEach(point => c.lineTo(point.x, point.y));
        c.closePath();
    }

    c.fill();

    return result;
}
export function combineSelection(previous: HTMLCanvasElement | null, next: HTMLCanvasElement, mode: string) {
    if (!previous || mode === 'replace') {
        return next;
    }

    const result = copyCanvas(previous);
    const c = ctx(result);
    c.globalCompositeOperation = mode === 'subtract' ? 'destination-out' : mode === 'intersect' ? 'destination-in' : 'source-over';
    c.drawImage(next, 0, 0);

    return result;
}
export function invertSelection(selection: HTMLCanvasElement | null, width: number, height: number) {
    const result = canvas(width, height, '#ffffff');

    if (selection) {
        const c = ctx(result);
        c.globalCompositeOperation = 'destination-out';
        c.drawImage(selection, 0, 0);
    }

    return result;
}
export function selectionBounds(selection: HTMLCanvasElement, minimumAlpha = 1) {
    const { width, height } = selection;
    const data = ctx(selection).getImageData(0, 0, width, height).data;
    let left = width, top = height, right = -1, bottom = -1;

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (data[(y * width + x) * 4 + 3] >= minimumAlpha) {
                left = Math.min(left, x);
                top = Math.min(top, y);
                right = Math.max(right, x);
                bottom = Math.max(bottom, y);
            }
        }
    }

    return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
export function wand(source: HTMLCanvasElement, x: number, y: number, tolerance: number, contiguous = true) {
    const { width, height } = source;
    const result = canvas(width, height);
    x = Math.floor(x);
    y = Math.floor(y);

    if (x < 0 || y < 0 || x >= width || y >= height) {
        return result;
    }

    const data = ctx(source).getImageData(0, 0, width, height).data;
    const output = ctx(result).createImageData(width, height);
    const seed = (y * width + x) * 4;
    const matches = (index: number) => Math.max(...[0, 1, 2, 3].map(channel => Math.abs(data[index * 4 + channel] - data[seed + channel]))) <= tolerance;
    const mark = (index: number) => {
        output.data.set([255, 255, 255, 255], index * 4);
    };

    if (!contiguous) {
        for (let index = 0; index < width * height; index++) {
            if (matches(index)) {
                mark(index);
            }
        }
    } else {
        const seen = new Uint8Array(width * height);
        const queue = new Int32Array(width * height);
        let head = 0, tail = 1;
        queue[0] = y * width + x;
        seen[queue[0]] = 1;

        while (head < tail) {
            const index = queue[head++];

            if (!matches(index)) {
                continue;
            }

            mark(index);
            const add = (n: number) => {
                if (!seen[n]) {
                    seen[n] = 1;
                    queue[tail++] = n;
                }
            };

            if (index % width > 0) {
                add(index - 1);
            }
            if (index % width < width - 1) {
                add(index + 1);
            }
            if (index >= width) {
                add(index - width);
            }
            if (index < width * (height - 1)) {
                add(index + width);
            }
        }
    }

    ctx(result).putImageData(output, 0, 0);

    return result;
}
export function selectionOutline(selection: HTMLCanvasElement) {
    const { width, height } = selection;
    const data = ctx(selection).getImageData(0, 0, width, height).data;
    const result = canvas(width, height);
    const output = ctx(result).createImageData(width, height);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = y * width + x;

            if (data[i * 4 + 3] < 128) {
                continue;
            }
            if (!x || !y || x === width - 1 || y === height - 1 || [i - 1, i + 1, i - width, i + width].some(n => data[n * 4 + 3] < 128)) {
                const value = (x + y) % 8 < 4 ? 255 : 0;
                output.data.set([value, value, value, 255], i * 4);
            }
        }
    }

    ctx(result).putImageData(output, 0, 0);

    return result;
}
export function blur(source: HTMLCanvasElement, radius: number) {
    const result = canvas(source.width, source.height);
    const c = ctx(result);
    c.filter = `blur(${Math.max(0, radius)}px)`;
    c.drawImage(source, 0, 0);

    return result;
}
export function filterPixels(source: HTMLCanvasElement, filter: string, values: Record<string, number> = {}) {
    if (filter === 'gaussian-blur') {
        return blur(source, values.radius ?? 3);
    }

    const result = copyCanvas(source);
    const c = ctx(result);
    const image = c.getImageData(0, 0, result.width, result.height);
    const d = image.data;

    if (filter === 'sharpen' || filter === 'emboss' || filter === 'edges') {
        const input = d.slice();
        const kernel = filter === 'sharpen' ? [0, -1, 0, -1, 5, -1, 0, -1, 0] : filter === 'emboss' ? [-2, -1, 0, -1, 1, 1, 0, 1, 2] : [-1, -1, -1, -1, 8, -1, -1, -1, -1];

        for (let y = 0; y < result.height; y++) {
            for (let x = 0; x < result.width; x++) {
                for (let channel = 0; channel < 3; channel++) {
                    let value = filter === 'emboss' ? 128 : 0;

                    for (let ky = -1; ky <= 1; ky++) {
                        for (let kx = -1; kx <= 1; kx++) {
                            const sx = Math.max(0, Math.min(result.width - 1, x + kx)), sy = Math.max(0, Math.min(result.height - 1, y + ky));
                            value += input[(sy * result.width + sx) * 4 + channel] * kernel[(ky + 1) * 3 + kx + 1];
                        }
                    }

                    d[(y * result.width + x) * 4 + channel] = value;
                }
            }
        }
    } else if (filter === 'pixelate') {
        const block = Math.max(1, Math.round(values.size ?? 10));

        for (let y = 0; y < result.height; y += block) {
            for (let x = 0; x < result.width; x += block) {
                const index = (y * result.width + x) * 4;
                const color = d.slice(index, index + 4);

                for (let yy = y; yy < Math.min(y + block, result.height); yy++) {
                    for (let xx = x; xx < Math.min(x + block, result.width); xx++) {
                        d.set(color, (yy * result.width + xx) * 4);
                    }
                }
            }
        }
    } else {
        const exposure = 2 ** (values.exposure ?? 0);
        const contrast = (100 + (values.contrast ?? 0)) / 100;
        const brightness = (values.brightness ?? 0) * 2.55;
        const saturation = 1 + (values.saturation ?? 0) / 100;
        const hue = (values.hue ?? 0) * Math.PI / 180;
        const cosine = Math.cos(hue), sine = Math.sin(hue);

        for (let i = 0; i < d.length; i += 4) {
            const gray = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
            const old = [d[i], d[i + 1], d[i + 2]];

            for (let channel = 0; channel < 3; channel++) {
                const value = old[channel];

                if (filter === 'invert') {
                    d[i + channel] = 255 - value;
                } else if (filter === 'desaturate') {
                    d[i + channel] = gray;
                } else if (filter === 'brightness') {
                    d[i + channel] = (value - 128) * contrast + 128 + brightness;
                } else if (filter === 'exposure') {
                    d[i + channel] = value * exposure;
                } else if (filter === 'threshold') {
                    d[i + channel] = gray >= (values.threshold ?? 128) ? 255 : 0;
                } else if (filter === 'posterize') {
                    const levels = Math.max(2, values.levels ?? 4) - 1;
                    d[i + channel] = Math.round(value * levels / 255) * 255 / levels;
                } else if (filter === 'levels') {
                    d[i + channel] = 255 * Math.max(0, Math.min(1, (value - (values.black ?? 0)) / Math.max(1, (values.white ?? 255) - (values.black ?? 0)))) ** (1 / (values.gamma ?? 1));
                } else if (filter === 'curves') {
                    const mid = (values.mid ?? 128) / 255;
                    const x = value / 255;
                    d[i + channel] = 255 * (x < 0.5 ? x * mid * 2 : mid + (x - 0.5) * (1 - mid) * 2);
                } else if (filter === 'color-balance') {
                    d[i + channel] = value + (values[['red', 'green', 'blue'][channel]] ?? 0);
                } else if (filter === 'hue-saturation') {
                    const u = old[2] - gray, v = old[0] - gray;
                    const newU = u * cosine - v * sine, newV = v * cosine + u * sine;
                    const rotated = channel === 0 ? gray + newV : channel === 2 ? gray + newU : (gray - 0.2126 * (gray + newV) - 0.0722 * (gray + newU)) / 0.7152;
                    d[i + channel] = gray + (rotated - gray) * saturation + (values.lightness ?? 0) * 2.55;
                }
            }
        }
    }

    c.putImageData(image, 0, 0);

    return result;
}
export function brushFilter(source: HTMLCanvasElement, points: Point[], size: number, opacity: number, filter: string, hardness = 0.3) {
    let next: HTMLCanvasElement;

    if (filter === 'smudge') {
        next = copyCanvas(source);
        const c = ctx(next);
        points.slice(1).forEach((point, index) => {
            const previous = points[index];
            c.save();
            c.beginPath();
            c.arc(point.x, point.y, size / 2, 0, Math.PI * 2);
            c.clip();
            c.globalAlpha = 1;
            c.drawImage(source, point.x - previous.x, point.y - previous.y);
            c.restore();
        });

    } else {
        next = filterPixels(source, filter === 'blur' ? 'gaussian-blur' : filter === 'dodge' || filter === 'burn' ? 'exposure' : filter === 'sponge' ? 'hue-saturation' : filter, { radius: 3, exposure: filter === 'burn' ? -0.5 : 0.5, saturation: -50 });
    }

    const mask = paint(canvas(source.width, source.height), { type: 'brush', points, size, hardness, opacity, color: '#ffffff' });
    const image = ctx(next).getImageData(0, 0, next.width, next.height);
    const prior = ctx(source).getImageData(0, 0, source.width, source.height).data;
    const alpha = ctx(mask).getImageData(0, 0, mask.width, mask.height).data;

    for (let i = 0; i < image.data.length; i += 4) {
        for (let channel = 0; channel < 4; channel++) {
            image.data[i + channel] = prior[i + channel] + (image.data[i + channel] - prior[i + channel]) * alpha[i + 3] / 255;
        }
    }

    ctx(next).putImageData(image, 0, 0);

    return next;
}
