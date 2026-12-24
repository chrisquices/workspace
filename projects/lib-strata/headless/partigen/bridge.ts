import { getPigmentNoise } from "#headless/partigen/pigment.js";
import type { PaintSurface, PartigenRaster } from "#headless/partigen/types.js";

/** A stable color ordering pairs nearby tones. Every covered film pixel occurs exactly once. */
function getColorOrder(surface: PaintSurface): Int32Array {
    const pixels = surface.pixels;
    const bins = new Uint16Array(pixels.length / 4);
    const counts = new Int32Array(1024);
    let total = 0;

    for (let id = 0; id < bins.length; id++) {
        const offset = id * 4;

        if (!pixels[offset + 3]) continue;

        const r = pixels[offset], g = pixels[offset + 1], b = pixels[offset + 2];
        const luma = (r * 54 + g * 183 + b * 19) >>> 12;
        const red = Math.min(7, (r - g + 255) >> 6), blue = Math.min(7, (b - g + 255) >> 6);
        const bin = (luma << 6) | (red << 3) | blue;

        bins[id] = bin;
        counts[bin]++;
        total++;
    }

    let start = 0;

    for (let i = 0; i < counts.length; i++) {
        const size = counts[i];

        counts[i] = start;
        start += size;
    }

    const order = new Int32Array(total);

    for (let id = 0; id < bins.length; id++) {
        if (pixels[id * 4 + 3]) {
            order[counts[bins[id]]++] = id;
        }
    }

    return order;
}

/** Surface transport between two shots. Overlapping coats travel together as one full-resolution column of pigment. */
export function getSandBridge(source: PaintSurface, target: PaintSurface, width: number, height: number, seed: number) {
    const a = getColorOrder(source), b = getColorOrder(target);
    const count = Math.max(a.length, b.length);
    const bins = new Uint8Array(count);
    const offsets = new Int32Array(257);
    const start = new Int32Array(count), end = new Int32Array(count);
    const bendX = new Int16Array(count), bendY = new Int16Array(count);
    const origins = new Int16Array(count * 2), destinations = new Int16Array(count * 2);
    const short = Math.min(width, height);

    function getId(order: Int32Array, rank: number): number {
        const to = Math.floor((rank + 1) * order.length / count);

        return to > Math.floor(rank * order.length / count) ? order[to - 1] : -1;
    }

    for (let rank = 0; rank < count; rank++) {
        const from = getId(a, rank);
        const home = from >= 0 ? from : getId(b, rank);
        const x = home % width / width, y = Math.floor(home / width) / height;
        const wave = 0.52 * x + 0.20 * y + 0.11 * (1 + Math.sin(4 * y + 2 * x)) + 0.06 * getPigmentNoise(home, seed);
        const bin = Math.min(255, Math.floor(wave * 256));

        bins[rank] = bin;
        offsets[bin + 1]++;
    }

    for (let i = 1; i < offsets.length; i++) offsets[i] += offsets[i - 1];

    const write = offsets.slice();

    for (let rank = 0; rank < count; rank++) {
        const slot = write[bins[rank]]++;
        const from = getId(a, rank), to = getId(b, rank);
        const home = from >= 0 ? from : to;
        const noise = getPigmentNoise(home, seed);
        const phase = home % width / width * 5 + Math.floor(home / width) / height * 6;
        const last = to >= 0 ? to : from;

        origins[slot * 2] = home % width;
        origins[slot * 2 + 1] = from >= 0 ? Math.floor(home / width) : -short * 0.2;
        destinations[slot * 2] = last % width;
        destinations[slot * 2 + 1] = to >= 0 ? Math.floor(last / width) : -short * 0.2;
        start[slot] = from;
        end[slot] = to;
        bendX[slot] = short * (0.08 * Math.cos(phase) + (noise - 0.5) * 0.11);
        bendY[slot] = short * (-0.10 + 0.09 * Math.sin(phase) + (noise - 0.5) * 0.13);
    }

    const rgba = new Uint8ClampedArray(width * height * 4);
    const frame: PartigenRaster = {
        width: width,
        height: height,
        pixels: rgba,
    };
    const seated = new Uint8ClampedArray(rgba.length);
    const visible = new Uint8Array(width * height);
    const ap = source.pixels, bp = target.pixels;
    const paper = source.paper.slice();
    const outputWords = new Uint32Array(rgba.buffer);
    const sourceWords = new Uint32Array(ap.buffer), targetWords = new Uint32Array(bp.buffer);
    let left = 0, right = 0;

    for (const id of a) visible[id] = 1;

    function setHome(id: number): void {
        if (id < 0) return;

        const offset = id * 4, mask = visible[id];
        const aa = mask & 1 ? ap[offset + 3] / 255 : 0;
        const ba = mask & 2 ? bp[offset + 3] / 255 : 0;

        for (let ch = 0; ch < 3; ch++) {
            const base = paper[ch] + (ap[offset + ch] - paper[ch]) * aa;

            seated[offset + ch] = base + (bp[offset + ch] - base) * ba;
        }

        seated[offset + 3] = 255;
    }

    seated.set(source.frame.pixels);

    function read(fraction: number): PartigenRaster {
        if (fraction <= 0) return source.frame;
        if (fraction >= 1) return target.frame;

        const launch = Math.min(256, Math.ceil(fraction * 256 / 0.68));
        const arrived = Math.max(0, Math.ceil((fraction - 0.32) * 256 / 0.68));
        const newLeft = offsets[arrived], newRight = offsets[launch];

        for (let i = Math.min(left, newLeft); i < Math.max(left, newLeft); i++) {
            const id = end[i];

            if (id < 0) continue;

            if (newLeft > left) {
                visible[id] |= 2;
            } else {
                visible[id] &= ~2;
            }

            setHome(id);
        }

        for (let i = Math.min(right, newRight); i < Math.max(right, newRight); i++) {
            const id = start[i];

            if (id < 0) continue;

            if (newRight > right) {
                visible[id] &= ~1;
            } else {
                visible[id] |= 1;
            }

            setHome(id);
        }

        left = newLeft;
        right = newRight;
        let paperChanged = false;

        for (let ch = 0; ch < 3; ch++) {
            const next = Math.round(source.paper[ch] + (target.paper[ch] - source.paper[ch]) * fraction);

            if (next !== paper[ch]) paperChanged = true;

            paper[ch] = next;
        }

        if (paperChanged) {
            for (let id = 0; id < visible.length; id++) setHome(id);
        }

        rgba.set(seated);

        for (let bin = arrived; bin < launch; bin++) {
            const t = Math.min(1, Math.max(0, (fraction - bin * 0.68 / 256) / 0.32));
            const mix = t * t * (3 - 2 * t), arc = 4 * mix * (1 - mix);

            for (let i = offsets[bin]; i < offsets[bin + 1]; i++) {
                const from = start[i], to = end[i];
                const first = from >= 0 ? from : to, last = to >= 0 ? to : from;
                const ax = origins[i * 2], ay = origins[i * 2 + 1];
                const bx = destinations[i * 2], by = destinations[i * 2 + 1];
                const x = Math.round(ax + (bx - ax) * mix + bendX[i] * arc);
                const y = Math.round(ay + (by - ay) * mix + bendY[i] * arc);

                if (x < 0 || x >= width || y < 0 || y >= height) {
                    continue;
                }

                const pixel = y * width + x;

                if (from < 0 && bp[to * 4 + 3] === 255) {
                    outputWords[pixel] = targetWords[to];
                    continue;
                }

                if (to < 0 && ap[from * 4 + 3] === 255) {
                    outputWords[pixel] = sourceWords[from];
                    continue;
                }

                const src = from >= 0 ? ap : bp, dst = to >= 0 ? bp : ap;
                const p = first * 4, q = last * 4, dest = pixel * 4;
                const alpha = (src[p + 3] + (dst[q + 3] - src[p + 3]) * mix) / 255;

                for (let ch = 0; ch < 3; ch++) {
                    const color = src[p + ch] + (dst[q + ch] - src[p + ch]) * mix;

                    rgba[dest + ch] += (color - rgba[dest + ch]) * alpha;
                }
            }
        }

        return frame;
    }

    return {
        read: read,
    };
}
