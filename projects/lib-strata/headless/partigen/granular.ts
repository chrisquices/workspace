import type { MovingPaintGrain } from "#headless/partigen/types.js";

/** Nearby loose grains transfer some momentum and spread laterally when a swipe packs them together. */
export function getGranularField(width: number, height: number) {
    const size = Math.max(4, Math.round(Math.min(width, height) / 90));
    const columns = Math.ceil(width / size) + 2;
    const rows = Math.ceil(height / size) + 2;
    const density = new Uint32Array(rows * columns);
    const fluxX = new Float32Array(density.length);
    const fluxY = new Float32Array(density.length);
    const area = size * size;

    function getCell(grain: MovingPaintGrain): number {
        const x = Math.floor((grain.x + grain.dx) / size) + 1;
        const y = Math.floor((grain.y + grain.dy) / size) + 1;

        if (x < 1 || x >= columns - 1 || y < 1 || y >= rows - 1) {
            return 0;
        }

        return y * columns + x;
    }

    function applyField(moving: MovingPaintGrain[], dt: number): void {
        if (!moving.length || !dt) return;

        density.fill(0);
        fluxX.fill(0);
        fluxY.fill(0);

        for (const grain of moving) {
            const cell = getCell(grain);

            if (!cell) continue;

            density[cell]++;
            fluxX[cell] += grain.vx;
            fluxY[cell] += grain.vy;
        }

        for (const grain of moving) {
            const cell = getCell(grain);

            if (!cell) continue;

            const count = density[cell];
            const weight = Math.min(1, count / area);
            const loose = Math.min(1, (Math.abs(grain.dx) + Math.abs(grain.dy)) / size);
            const coupled = 3.5 * weight * loose;
            const pressure = 180 * Math.min(1, Math.max(0, count / area - 0.65)) * loose;
            const gx = Math.max(-1, Math.min(1, (density[cell - 1] - density[cell + 1]) / area));
            const gy = Math.max(-1, Math.min(1, (density[cell - columns] - density[cell + columns]) / area));

            grain.vx += ((fluxX[cell] / count - grain.vx) * coupled + gx * pressure) * dt;
            grain.vy += ((fluxY[cell] / count - grain.vy) * coupled + gy * pressure) * dt;
        }
    }

    return {
        apply: applyField,
    };
}
