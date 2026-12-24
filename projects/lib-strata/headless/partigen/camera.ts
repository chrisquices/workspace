import { getPaintPlacement } from "#headless/partigen/painting.js";
import type { PaintCameraPoint, PartigenPaintFrame, PartigenRaster } from "#headless/partigen/types.js";

/** Frame an opaque grain raster into a fixed film gate. Sampling keeps the camera path independent of Pixi and DOM. */
export function getPaintCamera(width: number, height: number) {
    const pixels = new Uint8ClampedArray(width * height * 4);
    const output = new Uint32Array(pixels.buffer);
    const left = new Int32Array(width), right = new Int32Array(width), weight = new Uint16Array(width);
    const result = {
        width: width,
        height: height,
        pixels: pixels,
    };

    function applyCamera(frame: PartigenPaintFrame, point: PaintCameraPoint, paper: number): PartigenRaster {
        if (frame.width === width && frame.height === height && point.zoom === 1) {
            return frame;
        }

        const { scale: scale, left: x0, top: y0 } = getPaintPlacement(width, height, {
            width: frame.width,
            height: frame.height,
            fit: frame.fit,
            view: point,
        });
        const sw = frame.width * scale, sh = frame.height * scale;
        const startX = Math.max(0, Math.ceil(x0 - 0.5)), endX = Math.min(width, Math.ceil(x0 + sw - 0.5));
        const startY = Math.max(0, Math.ceil(y0 - 0.5)), endY = Math.min(height, Math.ceil(y0 + sh - 0.5));
        const source = new Uint32Array(frame.pixels.buffer, frame.pixels.byteOffset, frame.width * frame.height);

        output.fill(paper);

        for (let x = startX; x < endX; x++) {
            const sx = Math.max(0, Math.min(frame.width - 1, (x + 0.5 - x0) / scale - 0.5));

            left[x] = Math.floor(sx);
            right[x] = Math.min(frame.width - 1, Math.floor(sx) + 1);
            weight[x] = Math.round((sx - Math.floor(sx)) * 256);
        }

        for (let y = startY; y < endY; y++) {
            const sy = Math.max(0, Math.min(frame.height - 1, (y + 0.5 - y0) / scale - 0.5));
            const top = Math.floor(sy) * frame.width;
            const bottom = Math.min(frame.height - 1, Math.floor(sy) + 1) * frame.width;
            const fy = Math.round((sy - Math.floor(sy)) * 256);
            let dest = y * width + startX;

            for (let x = startX; x < endX; x++, dest++) {
                const a = left[x], b = right[x], fx = weight[x];
                const upper = getMixedPixel(source[top + a], source[top + b], fx);
                const lower = getMixedPixel(source[bottom + a], source[bottom + b], fx);

                output[dest] = getMixedPixel(upper, lower, fy);
            }
        }

        return result;
    }

    return {
        apply: applyCamera,
    };
}

/** Mix red and blue in separate 16-bit lanes; the camera operates on opaque frame pixels. */
function getMixedPixel(a: number, b: number, weight: number): number {
    const inverse = 256 - weight;
    const rb = ((((a & 0xff00ff) * inverse + (b & 0xff00ff) * weight + 0x800080) >>> 8) & 0xff00ff);
    const g = ((((a & 0xff00) * inverse + (b & 0xff00) * weight + 0x8000) >>> 8) & 0xff00);

    return 0xff000000 | rb | g;
}
