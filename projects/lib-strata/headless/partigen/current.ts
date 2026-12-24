import { applyGrainColor, getPigmentNoise, getStrokeBand } from "#headless/partigen/pigment.js";
import type { PreparedPass } from "#headless/partigen/types.js";

export function getFlightTime(pass: PreparedPass): number {
    return pass.instruction.flow?.flightMs ?? Math.min(480, pass.instruction.durationMs * 0.3);
}

/** One rolling window holds paths for the airborne portion of the current pass. Resting grains need no path storage. */
export function getPaintCurrent(pass: PreparedPass, width: number, height: number, seed: number) {
    const { order: order, instruction: settings } = pass;
    const lead = getFlightTime(pass);
    const span = settings.durationMs - lead;
    const size = Math.max(1, Math.min(order.length, Math.ceil(order.length * lead / span) + 2));
    const slots = new Int32Array(size).fill(-1);
    const path = new Float32Array(size * 4);
    const angle = (settings.angle ?? 0) * Math.PI / 180;
    const c = Math.cos(angle), s = Math.sin(angle);
    const phase = getPigmentNoise(53, seed) * 6;
    const travel = Math.min(width, height) * (settings.flow?.distance ?? 18) / 100;
    const style = settings.flow?.style ?? "drift";
    const spacing = span / Math.max(1, order.length);

    function setPath(slot: number, ring: number, id: number, x: number, y: number): void {
        const noise = getPigmentNoise(id, seed);
        const band = getStrokeBand(x / width, y / height, c, s, phase, noise);
        const direction = band % 2 ? -1 : 1;
        const reach = travel * (0.55 + 0.55 * noise);
        const current = Math.sin(phase + x / width * 6 + y / height * 9);
        let ax = -c * direction, ay = -s * direction;
        let bend = 0.23 * current + 0.12 * (noise - 0.5);

        if (style === "pour") {
            ax = -0.3 * c + 0.22 * current;
            ay = -1;
            bend *= 0.6;
        } else if (style === "curl") {
            const turn = current * 1.25 + angle;

            ax = Math.cos(turn) * direction;
            ay = Math.sin(turn) * direction;
            bend = (0.85 + 0.4 * noise) * direction;
        }

        const offset = ring * 4;

        path[offset] = ax * reach;
        path[offset + 1] = ay * reach;
        path[offset + 2] = -ay * bend * reach;
        path[offset + 3] = ax * bend * reach;
        slots[ring] = slot;
    }

    function applyCurrent(output: Uint8ClampedArray, time: number, deposited: number, pick?: (home: number, x: number, y: number) => boolean): void {
        const end = Math.min(order.length, Math.floor(time / span * order.length));

        for (let slot = deposited; slot < end; slot++) {
            const ring = slot % size;
            const id = order[slot];
            const x = id % width, y = Math.floor(id / width);

            if (slots[ring] !== slot) {
                setPath(slot, ring, id, x, y);
            }

            const t = Math.max(0, Math.min(1, ((slot + 1) * spacing + lead - time) / lead));
            const fall = t * t;
            const bow = fall * (1 - t) * 6;
            const offset = ring * 4;
            const cx = x + 0.5 + path[offset] * fall + path[offset + 2] * bow;
            const cy = y + 0.5 + path[offset + 1] * fall + path[offset + 3] * bow;

            if (pick?.(id, cx, cy)) continue;

            const px = Math.floor(cx), py = Math.floor(cy);

            if (px >= 0 && py >= 0 && px < width && py < height) {
                applyGrainColor(output, (py * width + px) * 4, pass.pixels, id * 4);
            }
        }
    }

    return {
        apply: applyCurrent,
    };
}
