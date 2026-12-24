import { maxPaintPixels } from "#headless/partigen/paint-plan.js";
import type { PaintPass, PaintPoint, PartigenRaster, PreparedPass } from "#headless/partigen/types.js";

export function getPigmentNoise(index: number, seed: number): number {
    let bits = Math.imul(index ^ seed, 0x45d9f3b);

    bits = Math.imul(bits ^ (bits >>> 16), 0x45d9f3b);
    return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

/** Deposit one grain using the same source-over rounding at home, in flight, and under the brush. */
export function applyGrainColor(target: Uint8ClampedArray, dest: number, colors: Uint8ClampedArray, source: number): void {
    const alpha = colors[source + 3] / 255;

    for (let ch = 0; ch < 3; ch++) {
        target[dest + ch] += (colors[source + ch] - target[dest + ch]) * alpha;
    }
}

/** Recompose just one exposed stack in authored back-to-front order. */
export function applyHomeLayers(bytes: Uint8ClampedArray, packed: Uint32Array, home: number, mask: number, passes: PreparedPass[], paper: number): void {
    packed[home] = paper;
    const offset = home * 4;

    while (mask) {
        const bit = mask & -mask;

        applyGrainColor(bytes, offset, passes[31 - Math.clz32(bit)].pixels, offset);

        mask ^= bit;
    }
}

export function getReferencePlane(input: PartigenRaster, width: number, height: number, paper: number): PartigenRaster {
    if (!Number.isInteger(input.width) || !Number.isInteger(input.height) || input.width < 1 || input.height < 1
        || input.width * input.height > maxPaintPixels || input.pixels.length !== input.width * input.height * 4) {
        throw new TypeError(`Reference must contain a complete RGBA raster of at most ${maxPaintPixels} pixels.`);
    }

    const scale = Math.max(width / input.width, height / input.height);
    const offsetX = (input.width * scale - width) / 2;
    const offsetY = (input.height * scale - height) / 2;
    const pixels = new Uint8ClampedArray(width * height * 4);
    const columns = new Uint32Array(width);
    const fractions = new Float64Array(width);

    for (let x = 0; x < width; x++) {
        const sx = Math.max(0, Math.min(input.width - 1, (x + offsetX + 0.5) / scale - 0.5));

        columns[x] = Math.floor(sx);
        fractions[x] = sx - columns[x];
    }

    for (let y = 0; y < height; y++) {
        const sy = Math.max(0, Math.min(input.height - 1, (y + offsetY + 0.5) / scale - 0.5));
        const row = Math.floor(sy);
        const nextRow = Math.min(input.height - 1, row + 1);
        const fy = sy - row;

        for (let x = 0; x < width; x++) {
            const left = columns[x];
            const right = Math.min(input.width - 1, left + 1);
            const fx = fractions[x];
            const tl = (row * input.width + left) * 4, tr = (row * input.width + right) * 4;
            const bl = (nextRow * input.width + left) * 4, br = (nextRow * input.width + right) * 4;
            const a = (1 - fx) * (1 - fy) * input.pixels[tl + 3] / 255;
            const b = fx * (1 - fy) * input.pixels[tr + 3] / 255;
            const c = (1 - fx) * fy * input.pixels[bl + 3] / 255;
            const d = fx * fy * input.pixels[br + 3] / 255;
            const dst = (y * width + x) * 4;

            for (let channel = 0; channel < 3; channel++) {
                const base = (paper >>> (16 - 8 * channel)) & 255;

                pixels[dst + channel] = input.pixels[tl + channel] * a + input.pixels[tr + channel] * b
                    + input.pixels[bl + channel] * c + input.pixels[br + channel] * d + base * (1 - a - b - c - d);
            }

            pixels[dst + 3] = 255;
        }
    }

    return {
        width: width,
        height: height,
        pixels: pixels,
    };
}

/** Two sliding box filters soften the wash without blurring individual moving grains. */
function getWash(plane: PartigenRaster, radius: number): Uint8ClampedArray<ArrayBuffer> {
    const { width: width, height: height, pixels: pixels } = plane;
    const horizontal = new Uint8ClampedArray(pixels.length);
    const result = new Uint8ClampedArray(pixels.length);
    const span = 2 * radius + 1;

    for (let axis = 0; axis < 2; axis++) {
        const source = axis === 0 ? pixels : horizontal;
        const target = axis === 0 ? horizontal : result;
        const lines = axis === 0 ? height : width;
        const length = axis === 0 ? width : height;
        const step = axis === 0 ? 4 : width * 4;

        for (let line = 0; line < lines; line++) {
            const start = axis === 0 ? line * width * 4 : line * 4;

            for (let ch = 0; ch < 3; ch++) {
                let sum = 0;

                for (let k = -radius; k <= radius; k++) sum += source[start + Math.max(0, Math.min(k, length - 1)) * step + ch];

                for (let k = 0; k < length; k++) {
                    target[start + k * step + ch] = sum / span;
                    sum += source[start + Math.min(length - 1, k + radius + 1) * step + ch]
                        - source[start + Math.max(0, k - radius) * step + ch];
                }
            }
        }
    }

    return result;
}

function getLuma(pixels: Uint8ClampedArray, offset: number): number {
    return pixels[offset] * 0.23 + pixels[offset + 1] * 0.67 + pixels[offset + 2] * 0.1;
}

function getReferencePigment(plane: PartigenRaster, pass: PaintPass, seed: number, paper: number, washCache?: Map<number, Uint8ClampedArray<ArrayBuffer>>): Uint8ClampedArray<ArrayBuffer> {
    const { width: width, height: height, pixels: source } = plane;
    const pixels = new Uint8ClampedArray(source.length);
    const sketch = pass.reference === "sketch";
    const wash = pass.reference === "wash";
    const pigment = pass.reference === "pigment";
    let radius;

    if (wash) {
        radius = Math.max(3, Math.round(width / 70));
    } else if (pigment) {
        radius = 3;
    } else {
        radius = 1;
    }

    const softened = washCache?.get(radius) ?? getWash(plane, radius);

    washCache?.set(radius, softened);

    for (let n = 0; n < width * height; n++) {
        const i = n * 4;
        const grain = getPigmentNoise(n, seed) - 0.5;

        if (sketch) {
            const x = n % width;
            const y = Math.floor(n / width);
            const right = x === width - 1 ? i : i + 4;
            const dx = getLuma(softened, right) - getLuma(softened, x === 0 ? i : i - 4);
            const below = y === height - 1 ? i : i + width * 4;
            const dy = getLuma(softened, below) - getLuma(softened, y === 0 ? i : i - width * 4);
            const edge = Math.max(0, Math.hypot(dx, dy) - 1.8);

            pixels[i] = 79;
            pixels[i + 1] = 75;
            pixels[i + 2] = 68;
            pixels[i + 3] = Math.min(190, edge * (4.8 + grain));
            continue;
        }

        let dilution;

        if (wash) {
            dilution = 0.27;
        } else if (pigment) {
            dilution = 0.1;
        } else {
            dilution = 0.025;
        }

        for (let ch = 0; ch < 3; ch++) {
            const base = (paper >>> (16 - 8 * ch)) & 255;
            const color = pass.reference === "detail" ? 0.85 * source[i + ch] + 0.15 * softened[i + ch] : softened[i + ch];

            pixels[i + ch] = color * (1 - dilution) + base * dilution + grain * (wash ? 1.8 : 3.6);
        }

        pixels[i + 3] = 255;
    }

    return pixels;
}

function getRegionAlpha(x: number, y: number, polygon: PaintPoint[]): number {
    let inside = false;
    let distance = Infinity;

    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [ax, ay] = polygon[j];
        const [bx, by] = polygon[i];
        const dx = bx - ax;
        const dy = by - ay;

        if ((ay > y) !== (by > y) && x < ax + (y - ay) * dx / dy) {
            inside = !inside;
        }

        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));

        distance = Math.min(distance, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2);
    }

    return inside ? Math.min(1, Math.sqrt(distance) / 3.5) : 0;
}

function getPathPigment(document: Document | undefined, pass: PaintPass, width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
    const canvas = document ? document.createElement("canvas") : new OffscreenCanvas(width, height);

    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", {
        willReadFrequently: true,
    }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;

    if (!context) {
        throw new Error(`A 2D canvas is required to rasterize paint paths.`);
    }

    const px = width / 100;
    const py = height / 100;

    for (const path of pass.paths ?? []) {
        context.beginPath();

        for (const cmd of path.commands) {
            if (cmd[0] === "M") {
                context.moveTo(cmd[1] * px, cmd[2] * py);
            } else if (cmd[0] === "L") {
                context.lineTo(cmd[1] * px, cmd[2] * py);
            } else if (cmd[0] === "C") {
                context.bezierCurveTo(cmd[1] * px, cmd[2] * py, cmd[3] * px, cmd[4] * py, cmd[5] * px, cmd[6] * py);
            } else {
                context.closePath();
            }
        }

        context.globalAlpha = path.opacity ?? 1;
        context.filter = path.softness ? `blur(${path.softness * Math.min(px, py)}px)` : "none";

        if (path.fill) {
            if (typeof path.fill === "string") {
                context.fillStyle = path.fill;
            } else {
                const fill = path.fill;
                const gradient = context.createLinearGradient(fill.from[0] * px, fill.from[1] * py, fill.to[0] * px, fill.to[1] * py);

                gradient.addColorStop(0, fill.colors[0]);
                gradient.addColorStop(1, fill.colors[1]);

                context.fillStyle = gradient;
            }

            context.fill();
        }

        if (path.stroke) {
            context.lineWidth = (path.width ?? 0.35) * Math.min(px, py);
            context.lineJoin = "round";
            context.lineCap = "round";
            context.strokeStyle = path.stroke;

            context.stroke();
        }
    }

    return context.getImageData(0, 0, width, height).data;
}

/** Solve the translucent pigment required to reach the requested tone over the existing underpainting. */
function applyDifference(pixels: Uint8ClampedArray, base: Uint8ClampedArray, offset: number): void {
    let delta = 0;
    let required = 0;

    for (let ch = 0; ch < 3; ch++) {
        const old = base[offset + ch], change = pixels[offset + ch] - old;

        delta = Math.max(delta, Math.abs(change));

        if (change > 0) {
            required = Math.max(required, change / (255 - old));
        }

        if (change < 0) {
            required = Math.max(required, -change / old);
        }
    }

    if (delta <= 2) {
        pixels[offset + 3] = 0;
        return;
    }

    // A small but visible grain may carry a stronger tone than the final composite.
    const coverage = Math.ceil(Math.max(required, Math.min(1, delta / 48)) * 255) / 255;

    for (let ch = 0; ch < 3; ch++) {
        pixels[offset + ch] = base[offset + ch] + (pixels[offset + ch] - base[offset + ch]) / coverage;
    }

    pixels[offset + 3] *= coverage;
}

/** Parallel, curved brush strokes alternate direction. The soft fringe interleaves adjacent strokes. */
export function getStrokeBand(x: number, y: number, c: number, s: number, phase: number, noise: number): number {
    const scale = Math.abs(c) + Math.abs(s);
    const across = (-(x - 0.5) * s + (y - 0.5) * c) / scale + 0.5;
    const along = ((x - 0.5) * c + (y - 0.5) * s) / scale;
    const drift = 0.075 * Math.sin(along * 7 + phase) + 0.028 * Math.sin(along * 17 - across * 3 + phase);

    return Math.max(0, Math.min(3, Math.floor((across + drift + (noise - 0.5) * 0.038) * 4)));
}

/** Compile the brush sweep once. Every painted pixel has a deterministic arrival order. */
export function getPreparedPass(pass: PaintPass, width: number, height: number, paper: number, seed: number,
    reference: PartigenRaster | null, document: Document | undefined, undercoat?: Uint8ClampedArray, washCache?: Map<number, Uint8ClampedArray<ArrayBuffer>>): PreparedPass {
    if (pass.reference && !reference) {
        throw new TypeError(`Pass "${pass.label}" needs a reference image.`);
    }

    const pixels = pass.reference ? getReferencePigment(reference!, pass, seed, paper, washCache) : getPathPigment(document, pass, width, height);
    const bins = new Uint16Array(width * height);
    const counts = new Uint32Array(4096);
    const angle = (pass.angle ?? 0) * Math.PI / 180;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const phase = getPigmentNoise(53, seed) * 6;
    let count = 0;
    const changes = pass.coverage === "changes" || (pass.coverage === undefined && (pass.reference === "pigment" || pass.reference === "detail"));

    for (let n = 0; n < bins.length; n++) {
        const x = (n % width + 0.5) / width;
        const y = (Math.floor(n / width) + 0.5) / height;
        const mask = pass.region ? getRegionAlpha(x * 100, y * 100, pass.region) : 1;

        if (undercoat && changes && mask) {
            applyDifference(pixels, undercoat, n * 4);
        }

        pixels[n * 4 + 3] *= mask * (pass.opacity ?? 1);
        if (!pixels[n * 4 + 3]) continue;

        const noise = getPigmentNoise(n, seed);
        const band = getStrokeBand(x, y, c, s, phase, noise);
        const along = ((x - 0.5) * c + (y - 0.5) * s) / (Math.abs(c) + Math.abs(s)) + 0.5;
        const sweep = band % 2 ? 1 - along : along;
        const wave = 0.055 * Math.sin((y * c - x * s) * 19 + phase) + 0.04 * (noise - 0.5);
        const score = (band + Math.max(0, Math.min(0.999, sweep + wave))) / 4;
        const bucket = Math.max(0, Math.min(4095, Math.floor(score * 4096)));

        bins[n] = bucket;
        counts[bucket]++;
        count++;
    }

    let offset = 0;

    for (let i = 0; i < counts.length; i++) {
        const amount = counts[i];

        counts[i] = offset;
        offset += amount;
    }

    const order = new Uint32Array(count);

    for (let n = 0; n < bins.length; n++) {
        if (pixels[n * 4 + 3]) {
            order[counts[bins[n]]++] = n;

            if (undercoat) {
                applyGrainColor(undercoat, n * 4, pixels, n * 4);
            }
        }
    }

    return {
        instruction: pass,
        pixels: pixels,
        order: order,
    };
}
