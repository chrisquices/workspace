import {MathUtils, Vector3} from 'three';
import {articulation, limb, sides} from '#poser/engine/mk1/skeleton.ts';
import {blend, wrap} from '#poser/engine/mk1/surface.ts';
import type {Side} from '#poser/engine/mk1/skeleton.ts';
import type {Surface, Weights} from '#poser/engine/mk1/surface.ts';

// Height, half-width, front depth, back depth, chest fullness. Units are metres, +Z faces the camera.
const trunk: [number, number, number, number, number][] = [
    [0.898, 0.183, 0.096, 0.117, 0], [0.944, 0.174, 0.098, 0.118, 0], [0.965, 0.164, 0.096, 0.108, 0],
    [0.988, 0.147, 0.091, 0.094, 0], [1.013, 0.124, 0.082, 0.079, 0], [1.039, 0.105, 0.071, 0.068, 0],
    [1.063, 0.101, 0.068, 0.065, 0], [1.080, 0.106, 0.072, 0.067, 0], [1.095, 0.115, 0.078, 0.071, 0.33],
    [1.119, 0.124, 0.084, 0.076, 0.83], [1.151, 0.129, 0.090, 0.079, 1.00], [1.183, 0.133, 0.090, 0.081, 0.92],
    [1.210, 0.136, 0.087, 0.080, 0.71], [1.232, 0.139, 0.081, 0.079, 0.45], [1.254, 0.144, 0.072, 0.076, 0.21],
    [1.275, 0.148, 0.062, 0.071, 0.06], [1.295, 0.130, 0.055, 0.065, 0], [1.305, 0.094, 0.047, 0.055, 0],
    [1.313, 0.055, 0.040, 0.045, 0], [1.332, 0.043, 0.036, 0.042, 0], [1.350, 0.043, 0.039, 0.044, 0],
];

// The chin projects forward below the jaw. The cheek and temple broaden into a rounded cranium.
// Height, half-width, front, back, forward shift, drop at the chin.
const skull = [
    [1.372, 0.057, 0.067, 0.058, 0.006, 0.018], [1.389, 0.075, 0.097, 0.075, 0.008, 0.034],
    [1.410, 0.095, 0.105, 0.098, 0.008, 0.028], [1.437, 0.116, 0.111, 0.117, 0.007, 0.015],
    [1.467, 0.134, 0.117, 0.135, 0.005, 0.005], [1.505, 0.144, 0.120, 0.146, 0.004, 0],
    [1.553, 0.148, 0.128, 0.152, 0.002, 0], [1.600, 0.147, 0.134, 0.150, 0, 0],
    [1.643, 0.137, 0.128, 0.139, 0, 0], [1.680, 0.119, 0.112, 0.122, 0, 0],
    [1.712, 0.091, 0.086, 0.093, 0, 0], [1.736, 0.052, 0.050, 0.054, 0, 0], [1.746, 0.022, 0.021, 0.023, 0, 0],
];

const segments = 40;
const shoulderBottom = 12;
const shoulderTop = 16;
const shoulderHalf = 4;

function trunkWeights(x: number, y: number, z: number): Weights {
    if (y < 0.965) {
        return blend('Pelvis', limb(x >= 0 ? 1 : -1, 'Thigh'), (1 - MathUtils.smoothstep(y, 0.880, 0.965)) * MathUtils.smoothstep(Math.abs(x), 0.012, 0.10) * 0.58);
    }

    if (y < 1.080) {
        return blend('Pelvis', 'Spine', MathUtils.smoothstep(y, 0.974, 1.064));
    }

    if (y < 1.200) {
        return blend('Spine', 'Chest', MathUtils.smoothstep(y, 1.078, 1.170));
    }

    const collar = MathUtils.smoothstep(Math.abs(x), 0.047, 0.142) * MathUtils.smoothstep(y, 1.202, 1.273);
    const neck = (1 - collar) * MathUtils.smoothstep(y, 1.292, 1.324);
    const head = MathUtils.smoothstep(y, 1.332, 1.372);
    const upperArm = 0.36 * MathUtils.smoothstep(Math.abs(x), 0.094, 0.144) * MathUtils.smoothstep(y, 1.209, 1.265) * Math.exp(-(((z + 0.006) / 0.055) ** 2));
    const side = x >= 0 ? 1 : -1;

    return {Chest: (1 - neck - collar) * (1 - upperArm), [limb(side, 'Collar')]: collar * (1 - upperArm),
        [limb(side, 'UpperArm')]: upperArm, Neck: neck * (1 - head) * (1 - upperArm), Head: neck * head * (1 - upperArm)};
}

export function torso(surface: Surface): {rows: number[][]; shoulders: Map<Side, number[]>} {
    const rows = trunk.map(function ([height, width, front, back, bust], row) {
        return surface.ring(segments, function (_, angle) {
            const lateral = Math.sin(angle);
            const facing = Math.cos(angle);
            const anterior = Math.max(0, facing);
            const sternum = 1 - Math.exp(-((lateral / 0.23) ** 2));
            const lobe = sternum * Math.exp(-(((Math.abs(lateral) - 0.55) / 0.53) ** 2)) * anterior ** 0.65;
            const x = lateral * (width + 0.052 * bust * MathUtils.smoothstep(facing, -0.85, 0.35));
            const saddle = (row < 3 ? [0.037, 0.025, 0.010][row] : 0) * 4 * lateral ** 2 * facing ** 2;
            const z = -0.009 + facing * (facing >= 0 ? front : back) + Math.sign(facing) * saddle + bust * (0.139 * lobe + 0.035 * anterior ** 3);
            const pelvis = row === 0 ? 0.020 * lateral ** 2 : 0;
            const underarm = height >= 1.254 && height <= 1.305 ? -0.010 * lateral ** 2 : 0;
            const fold = row >= 7 && row <= 11 ? -[0.009, 0.029, 0.050, 0.026, 0.008][row - 7] * lobe : 0;
            const y = height + pelvis + fold + underarm;

            return surface.vertex(new Vector3(x, y, z), trunkWeights(x, y, z));
        });
    });

    for (let row = 0; row < rows.length - 1; row++) {
        surface.bridge(rows[row], rows[row + 1], function (column) {
            if (row < shoulderBottom || row >= shoulderTop) {
                return false;
            }

            return [segments / 4, segments * 3 / 4].some(function (center) {
                return column >= center - shoulderHalf && column < center + shoulderHalf;
            });
        });
    }

    let previous = rows[rows.length - 1];

    for (const [height, width, front, back, offset, drop] of skull) {
        const head = surface.ring(segments, function (_, angle) {
            const lateral = Math.sin(angle);
            const facing = Math.cos(angle);
            const anterior = Math.max(facing, 0);
            const y = height - drop * anterior ** 2;
            const z = offset + (facing > 0 ? front * anterior ** 0.76 : back * facing);
            const x = width * lateral * (1 - 0.11 * anterior ** 2 * MathUtils.smoothstep(1.49 - height, 0, 0.10));
            const weights = blend('Neck', 'Head', MathUtils.smoothstep(height, 1.347, 1.382));

            return surface.vertex(new Vector3(x, y, z), weights);
        });
        surface.bridge(previous, head);
        previous = head;
    }

    surface.faces.push(previous);
    const shoulders = new Map<Side, number[]>();

    for (const side of sides) {
        shoulders.set(side, surface.socket(rows, shoulderTop, shoulderBottom, side * segments / 4, shoulderHalf, side));
    }

    return {rows: rows, shoulders: shoulders};
}

// Each leg starts on half of the pelvic ring. Both loops share the same saddle under the pelvis.
export function legSockets(surface: Surface, pelvis: number[]): Map<Side, number[]> {
    const seam: number[] = [];
    const front = surface.vertices[pelvis[0]].point;
    const back = surface.vertices[pelvis[segments / 2]].point;

    for (let step = 1; step < segments / 4; step++) {
        const t = step / (segments / 4);
        const point = front.clone().lerp(back, t);
        point.y -= 0.030 * Math.sin(Math.PI * t);
        seam.push(surface.vertex(point, {Pelvis: 0.80, L_Thigh: 0.10, R_Thigh: 0.10}));
    }

    const loops = new Map<Side, number[]>();

    for (const side of sides) {
        const outer = Array.from({length: segments / 2 + 1}, function (_, index) {
            return pelvis[wrap(side * index, segments)];
        });
        loops.set(side, [...outer, ...[...seam].reverse()]);
    }

    return loops;
}

// Height, centre from midline, half-width, centre depth, front radius, rear radius.
const legProfile = [
    [0.866, 0.093, 0.091, 0.000, 0.100, 0.111], [0.837, 0.096, 0.094, -0.001, 0.105, 0.109],
    [0.797, 0.099, 0.092, -0.002, 0.102, 0.100], [0.743, 0.104, 0.087, -0.003, 0.094, 0.088],
    [0.679, 0.108, 0.078, -0.002, 0.083, 0.075], [0.609, 0.113, 0.065, 0.002, 0.069, 0.064],
    [0.551, 0.118, 0.055, 0.006, 0.059, 0.054], [0.518, 0.120, 0.048, 0.009, 0.054, 0.048],
    [0.494, 0.121, 0.046, 0.011, 0.055, 0.045], [0.471, 0.122, 0.044, 0.009, 0.049, 0.044],
    [0.442, 0.124, 0.047, 0.003, 0.046, 0.052], [0.393, 0.126, 0.056, -0.008, 0.045, 0.065],
    [0.342, 0.129, 0.060, -0.016, 0.044, 0.072], [0.298, 0.131, 0.055, -0.021, 0.043, 0.067],
    [0.245, 0.134, 0.046, -0.025, 0.039, 0.052], [0.185, 0.137, 0.034, -0.026, 0.035, 0.039],
    [0.139, 0.140, 0.027, -0.024, 0.032, 0.029], [0.111, 0.142, 0.027, -0.019, 0.031, 0.028],
    [0.096, 0.143, 0.030, -0.016, 0.033, 0.030],
];

function legWeights(side: Side, y: number): Weights {
    if (y > 0.80) {
        return blend(limb(side, 'Thigh'), 'Pelvis', 0.18 * MathUtils.smoothstep(y, 0.81, 0.89));
    }

    if (y > 0.15) {
        return blend(limb(side, 'Shin'), limb(side, 'Thigh'), MathUtils.smoothstep(y, 0.439, 0.549));
    }

    return blend(limb(side, 'Foot'), limb(side, 'Shin'), MathUtils.smoothstep(y, 0.073, 0.136));
}

export function leg(surface: Surface, side: Side, socket: number[]): void {
    let previous = socket;

    for (const [height, center, width, centerZ, front, back] of legProfile) {
        const ring = surface.ring(socket.length, function (_, angle) {
            const theta = angle - Math.PI / 6;
            const lateral = Math.sin(theta);
            const facing = Math.cos(theta);
            const high = MathUtils.smoothstep(height, 0.79, 0.87);
            const y = height + 0.024 * high * lateral;
            const fullness = 1 + 0.065 * Math.exp(-(((y - 0.77) / 0.15) ** 2)) + 0.09 * Math.exp(-(((y - 0.34) / 0.10) ** 2));
            const x = side * (center + width * fullness * lateral);
            const z = centerZ + facing * (facing > 0 ? front : back);

            return surface.vertex(new Vector3(x, y, z), legWeights(side, y));
        });
        surface.bridge(previous, ring);
        previous = ring;
    }

    const ankle = articulation(side, 'Foot');
    const footRows: number[][] = [];
    const toes = [-4, 0, 2, 4, 6, 9];

    for (const [y, width, front, back] of [
        [0.080, 0.031, 0.052, -0.052], [0.065, 0.034, 0.080, -0.059], [0.052, 0.041, 0.103, -0.063],
        [0.035, 0.048, 0.118, -0.064], [0.023, 0.051, 0.125, -0.063], [0.013, 0.052, 0.127, -0.061],
        [0.005, 0.049, 0.122, -0.057], [0.001, 0.043, 0.116, -0.051],
    ]) {
        const ring = surface.ring(socket.length, function (_, angle) {
            const theta = angle - Math.PI / 6;
            const facing = Math.cos(theta);
            const lateral = Math.sin(theta);
            const x = ankle.x + side * (width * lateral * (0.9 + 0.23 * facing) - 0.008 * Math.max(facing, 0));
            const z = (front + back) / 2 + (front - back) / 2 * facing - 0.012 * Math.max(lateral, 0) * Math.max(facing, 0);
            const lift = 0.008 * Math.max(0, -lateral) * Math.exp(-((z - 0.028) ** 2) / 0.0012);
            let weights = blend(limb(side, 'Foot'), limb(side, 'Toes'), MathUtils.smoothstep(z, 0.048, 0.111));

            if (y > 0.073) weights = legWeights(side, y);

            return surface.vertex(new Vector3(x, y + lift, z), weights);
        });
        const row = footRows.length;
        surface.bridge(previous, ring, function (column) {
            const col = column > socket.length / 2 ? column - socket.length : column;

            return row > 3 && row <= 6 && col >= toes[0] && col < toes[5];
        });
        footRows.push(ring);
        previous = ring;
    }

    surface.faces.push(previous);
    const at = function (row: number, col: number) {
        return footRows[row][wrap(col, socket.length)];
    };

    for (let digit = 0; digit < 5; digit++) {
        const start = toes[digit];
        const end = toes[digit + 1];
        const opening: number[] = [];

        for (let col = start; col <= end; col++) opening.push(at(3, col));

        for (let row = 4; row < 6; row++) opening.push(at(row, end));

        for (let col = end; col >= start; col--) opening.push(at(6, col));

        for (let row = 5; row > 3; row--) opening.push(at(row, start));

        const center = new Vector3();

        for (const id of opening) center.add(surface.vertices[id].point);

        center.divideScalar(opening.length);
        const radius = [0.012, 0.010, 0.009, 0.008, 0.007][digit];
        const length = [0.171, 0.166, 0.156, 0.145, 0.129][digit] - center.z;
        const angles = opening.map(function (id) {
            const p = surface.vertices[id].point;

            return Math.atan2((p.y - center.y) / 0.015, side * (p.x - center.x) / radius);
        });
        let phalanx = opening;

        for (const [t, scale] of [[0.24, 1], [0.60, 0.96], [0.84, 0.88], [0.97, 0.64], [1, 0.32]]) {
            const ring = angles.map(function (angle) {
                const z = center.z + length * t;
                const x = center.x + side * (radius * scale * Math.cos(angle) + (digit - 2) * t * 0.0017);
                const y = MathUtils.lerp(center.y, 0.014, t) + radius * scale * Math.sin(angle);

                return surface.vertex(new Vector3(x, y, z), blend(limb(side, 'Foot'), limb(side, 'Toes'), MathUtils.smoothstep(z, 0.048, 0.111)));
            });
            surface.bridge(phalanx, ring);
            phalanx = ring;
        }

        surface.faces.push(phalanx);
    }
}
