import * as tf from '@tensorflow/tfjs';
import {getReferenceSize} from 'workspace-packages/ui-engines/partigen/paint-plan';
import type {PartigenRaster} from 'workspace-packages/ui-engines/partigen';

/** Fill selected pixels by continuing nearby texture patches. Keep known pixels byte-for-byte. */
export function fillReference(source: PartigenRaster, mask?: PartigenRaster): PartigenRaster {
    const {width: w, height: h, pixels: input} = source;

    if (mask && (mask.width !== w || mask.height !== h)) {
        throw new Error('The mask must have the same dimensions as the reference.');
    }

    const pixels = input.slice();
    const count = w * h;
    const donor = new Int32Array(count).fill(-1);
    const queue = new Int32Array(count);
    const missing = new Uint8Array(count);
    let end = 0;
    let holes = 0;

    for (let i = 0; i < count; i++) {
        const p = i * 4;
        const selected = mask ? mask.pixels[p + 3] * (mask.pixels[p] + mask.pixels[p + 1] + mask.pixels[p + 2]) > 255 * 3 * 127 : input[p + 3] < 255;

        if (selected) {
            missing[i] = 1;
            holes++;
        } else if (input[p + 3]) {
            donor[i] = i;
            queue[end++] = i;
        }
    }

    if (!holes) {
        throw new Error('Select an area in the mask or use a reference with transparency.');
    }

    if (!end) {
        throw new Error('Leave some visible, unmasked pixels to sample when filling gaps.');
    }

    const firstMissing = end;

    // Walk from known edges inward. Donor coordinates propagate from already filled neighbours.
    for (let head = 0; head < end; head++) {
        const i = queue[head];
        if (i % w) visit(i - 1, i);
        if (i % w < w - 1) visit(i + 1, i);
        if (i >= w) visit(i - w, i);
        if (i < count - w) visit(i + w, i);
    }

    function visit(next: number, parent: number): void {
        if (donor[next] !== -1) return;
        donor[next] = donor[parent];
        queue[end++] = next;
    }

    const known = new Uint8Array(count);
    for (let i = 0; i < firstMissing; i++) known[queue[i]] = 1;
    const offsets = [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, -2], [2, -2], [-2, 2], [2, 2]];

    for (let index = firstMissing; index < end; index++) {
        const i = queue[index];
        if (!missing[i]) continue;
        const x = i % w, y = Math.floor(i / w);
        let best = donor[i], score = Infinity;

        function consider(sx: number, sy: number): void {
            if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
            const sample = sy * w + sx;
            if (missing[sample] || !input[sample * 4 + 3]) return;
            let error = 0, support = 0;
            for (const [dx, dy] of offsets) {
                const tx = x + dx, ty = y + dy, nx = sx + dx, ny = sy + dy;

                if (tx < 0 || tx >= w || ty < 0 || ty >= h || !known[ty * w + tx]) {
                    continue;
                }

                support++;

                if (nx < 0 || nx >= w || ny < 0 || ny >= h || missing[ny * w + nx] || !input[(ny * w + nx) * 4 + 3]) {
                    error += 200;
                    continue;
                }

                const a = (ty * w + tx) * 4, b = (ny * w + nx) * 4;
                error += Math.abs(pixels[a] - input[b]) + Math.abs(pixels[a + 1] - input[b + 1]) + Math.abs(pixels[a + 2] - input[b + 2]);
            }

            const cost = error / Math.max(1, support) + 0.035 * (Math.abs(x - sx) + Math.abs(y - sy));

            if (cost < score) {
                best = sample;
                score = cost;
            }
        }

        const ax = best % w, ay = Math.floor(best / w);
        consider(ax, ay);
        for (const [dx, dy] of offsets) {
            const nx = x + dx, ny = y + dy;

            if (nx < 0 || nx >= w || ny < 0 || ny >= h || !known[ny * w + nx]) {
                continue;
            }

            const adjacent = donor[ny * w + nx];
            consider(adjacent % w - dx, Math.floor(adjacent / w) - dy);
        }

        for (let k = 0; k < 8; k++) {
            const n = Math.imul(i + 1, 1664525) + Math.imul(k + 1, 1013904223);
            const radius = k < 4 ? 5 : 18;
            consider(ax + Math.round((((n >>> 8) & 255) / 127.5 - 1) * radius), ay + Math.round((((n >>> 19) & 255) / 127.5 - 1) * radius));
        }

        donor[i] = best;
        known[i] = 1;
        for (let ch = 0; ch < 3; ch++) pixels[i * 4 + ch] = input[best * 4 + ch];
        pixels[i * 4 + 3] = 255;
    }

    return {width: w, height: h, pixels: pixels};
}

/** Extend edge colors into transparent texels before inference; alpha is sampled separately. */
function getModelPixels(source: PartigenRaster): Uint8ClampedArray {
    const {width: w, height: h, pixels} = source;
    const count = w * h;
    let empty = 0;
    for (let i = 3; i < pixels.length; i += 4) if (!pixels[i]) empty++;
    if (!empty || empty === count) return pixels;
    const padded = pixels.slice();
    const seen = new Uint8Array(count);
    const queue = new Int32Array(count);
    let end = 0;

    for (let i = 0; i < count; i++) {
        if (pixels[i * 4 + 3]) {
            seen[i] = 1;
            queue[end++] = i;
        }
    }

    function visit(next: number, parent: number): void {
        if (seen[next]) return;
        seen[next] = 1;
        for (let ch = 0; ch < 3; ch++) padded[next * 4 + ch] = padded[parent * 4 + ch];
        queue[end++] = next;
    }

    for (let head = 0; head < end; head++) {
        const i = queue[head];
        if (i % w) visit(i - 1, i);
        if (i % w < w - 1) visit(i + 1, i);
        if (i >= w) visit(i - w, i);
        if (i < count - w) visit(i + w, i);
    }

    return padded;
}

/** ESRGAN Slim x3 uses RGB values in [0,255]. Overlapping tiles supply context at every seam. */
export async function enhanceReference(source: PartigenRaster, model: tf.LayersModel, progress: (fraction: number) => void): Promise<PartigenRaster> {
    const sw = source.width, sh = source.height;
    const modelPixels = getModelPixels(source);
    const [width, height] = getReferenceSize(sw, sh, 3);
    const pixels = new Uint8ClampedArray(width * height * 4);
    const tile = 64, pad = 12, side = tile + 2 * pad;
    const total = Math.ceil(sw / tile) * Math.ceil(sh / tile);
    let completed = 0;

    for (let y0 = 0; y0 < sh; y0 += tile) {
        for (let x0 = 0; x0 < sw; x0 += tile) {
            const rgb = new Float32Array(side * side * 3);
            for (let y = 0; y < side; y++) {
                const sy = Math.max(0, Math.min(sh - 1, y0 + y - pad));
                for (let x = 0; x < side; x++) {
                    const sx = Math.max(0, Math.min(sw - 1, x0 + x - pad));
                    const p = (sy * sw + sx) * 4, q = (y * side + x) * 3;
                    for (let ch = 0; ch < 3; ch++) rgb[q + ch] = modelPixels[p + ch];
                }
            }

            const output = tf.tidy(function () {
                return model.predict(tf.tensor4d(rgb, [1, side, side, 3])) as tf.Tensor;
            });

            try {
                const data = await output.data();
                const outSide = side * 3;
                const bottom = Math.min(height, Math.round((y0 + tile) * height / sh));
                const right = Math.min(width, Math.round((x0 + tile) * width / sw));
                for (let y = Math.round(y0 * height / sh); y < bottom; y++) {
                    const sy = (y + 0.5) * sh / height;
                    const py = (sy - y0 + pad) * 3 - 0.5;
                    for (let x = Math.round(x0 * width / sw); x < right; x++) {
                        const sx = (x + 0.5) * sw / width;
                        const px = (sx - x0 + pad) * 3 - 0.5;
                        const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
                        const a = (iy * outSide + ix) * 3, b = a + outSide * 3;
                        const dst = (y * width + x) * 4;
                        for (let ch = 0; ch < 3; ch++) {
                            pixels[dst + ch] = (1 - fy) * (data[a + ch] * (1 - fx) + data[a + 3 + ch] * fx)
                                + fy * (data[b + ch] * (1 - fx) + data[b + 3 + ch] * fx);
                        }

                        const u = Math.max(0, Math.min(sw - 1, sx - 0.5)), v = Math.max(0, Math.min(sh - 1, sy - 0.5));
                        const l = Math.floor(u), t = Math.floor(v), r = Math.min(sw - 1, l + 1), d = Math.min(sh - 1, t + 1);
                        const alpha = source.pixels;
                        pixels[dst + 3] = (1 - (v - t)) * ((1 - (u - l)) * alpha[(t * sw + l) * 4 + 3] + (u - l) * alpha[(t * sw + r) * 4 + 3])
                            + (v - t) * ((1 - (u - l)) * alpha[(d * sw + l) * 4 + 3] + (u - l) * alpha[(d * sw + r) * 4 + 3]);
                    }
                }
            } finally {
                output.dispose();
            }

            progress(++completed / total);
        }
    }

    return {width: width, height: height, pixels: pixels};
}
