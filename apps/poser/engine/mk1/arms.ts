import {MathUtils, Vector3} from 'three';
import {fingerPoint, fingers, limb, palmPoint} from '#poser/engine/mk1/skeleton.ts';
import {blend, wrap} from '#poser/engine/mk1/surface.ts';
import type {Digit, Side} from '#poser/engine/mk1/skeleton.ts';
import type {Surface, Weights} from '#poser/engine/mk1/surface.ts';

// Upper arm and forearm cross-sections in the neutral A-pose.
const armProfile = [
    [0.155, 1.262, -0.010, 0.044, 0.052], [0.168, 1.244, -0.010, 0.051, 0.053],
    [0.182, 1.219, -0.011, 0.051, 0.052], [0.197, 1.191, -0.012, 0.045, 0.047],
    [0.215, 1.157, -0.014, 0.041, 0.044], [0.233, 1.120, -0.018, 0.035, 0.036],
    [0.245, 1.099, -0.020, 0.031, 0.031], [0.252, 1.085, -0.020, 0.031, 0.030],
    [0.259, 1.071, -0.018, 0.032, 0.031], [0.269, 1.051, -0.015, 0.035, 0.036],
    [0.282, 1.023, -0.009, 0.036, 0.039], [0.299, 0.987, -0.003, 0.032, 0.036],
    [0.316, 0.951, 0.004, 0.026, 0.031], [0.331, 0.919, 0.010, 0.020, 0.026],
    [0.343, 0.893, 0.014, 0.019, 0.025],
];

function armWeights(side: Side, y: number): Weights {
    if (y > 1.21) {
        return blend(limb(side, 'UpperArm'), limb(side, 'Collar'), MathUtils.smoothstep(y, 1.222, 1.295) * 0.65);
    }

    if (y > 0.93) {
        return blend(limb(side, 'Forearm'), limb(side, 'UpperArm'), MathUtils.smoothstep(y, 1.049, 1.121));
    }

    return blend(limb(side, 'Hand'), limb(side, 'Forearm'), MathUtils.smoothstep(y, 0.874, 0.918));
}

export function arm(surface: Surface, side: Side, socket: number[]): void {
    let previous = socket;

    for (const [cx, cy, cz, width, depth] of armProfile) {
        const ring = surface.ring(socket.length, function (_, angle) {
            const offset = width * Math.cos(angle);
            const point = new Vector3(side * (cx + 0.888 * offset), cy + 0.46 * offset, cz + depth * Math.sin(angle));

            return surface.vertex(point, armWeights(side, cy));
        });
        surface.bridge(previous, ring);
        previous = ring;
    }

    const palm: number[][] = [previous];
    const hand = limb(side, 'Hand');
    const thumbColumn = socket.length / 4;

    for (const [along, thickness, width, offset] of [
        [0.012, 0.020, 0.028, 0.002], [0.029, 0.021, 0.034, 0.003],
        [0.048, 0.022, 0.039, 0.003], [0.064, 0.019, 0.040, 0.001], [0.077, 0.014, 0.040, 0],
    ]) {
        const row = palm.length;
        const ring = surface.ring(socket.length, function (_, angle) {
            const point = palmPoint(side, along, thickness * Math.cos(angle), offset + width * Math.sin(angle));
            const skin = blend(hand, limb(side, 'Forearm'), 0.22 * (1 - MathUtils.smoothstep(along, 0.010, 0.030)));

            return surface.vertex(point, skin);
        });
        surface.bridge(previous, ring, function (column) {
            return row > 1 && row <= 3 && column >= thumbColumn - 2 && column < thumbColumn + 2;
        });
        previous = ring;
        palm.push(ring);
    }

    const thumb = surface.socket(palm, 1, 3, thumbColumn, 2);
    finger(surface, side, fingers[4], thumb);
    const count = previous.length;
    const rear = 3 * count / 4;
    const part = [0, 0.30, 0.5, 0.70, 1].map(function (fraction) {
        return Math.round(fraction * count / 2);
    });
    const dorsal = function (step: number) {
        return previous[wrap(rear + step, count)];
    };
    const inner = function (step: number) {
        return previous[wrap(rear - step, count)];
    };
    const webs = new Map<number, number>();

    for (const step of part.slice(1, -1)) {
        const p = surface.vertices[dorsal(step)].point.clone().lerp(surface.vertices[inner(step)].point, 0.5);
        p.y -= 0.004;
        webs.set(step, surface.vertex(p, {[hand]: 1}));
    }

    for (let column = 0; column < 4; column++) {
        const start = part[column];
        const end = part[column + 1];
        const opening: number[] = [];

        for (let step = start; step <= end; step++) opening.push(dorsal(step));

        if (webs.has(end)) opening.push(webs.get(end)!);

        for (let step = end; step >= start; step--) {
            if (inner(step) !== dorsal(step)) {
                opening.push(inner(step));
            }
        }

        if (webs.has(start)) opening.push(webs.get(start)!);

        finger(surface, side, fingers[column], opening);
    }
}

function finger(surface: Surface, side: Side, digit: Digit, socket: number[]): void {
    const tangent = fingerPoint(side, digit, 1).sub(fingerPoint(side, digit, 0)).normalize();
    const u = new Vector3(side * 0.888, 0.46, 0);
    u.addScaledVector(tangent, -u.dot(tangent)).normalize();
    const v = tangent.clone().cross(u).normalize();
    const center = new Vector3();

    for (const id of socket) center.add(surface.vertices[id].point);

    center.divideScalar(socket.length);
    const angles = socket.map(function (id) {
        const delta = surface.vertices[id].point.clone().sub(center);

        return Math.atan2(delta.dot(v), delta.dot(u));
    });
    const hand = limb(side, 'Hand');
    const bone = function (n: number) {
        return limb(side, `${digit.name}${n}`);
    };
    let previous = socket;

    for (const [t, radius] of [[0.16, 1.0], [0.33, 0.94], [0.43, 0.95], [0.54, 0.86], [0.73, 0.80], [0.87, 0.74], [0.96, 0.65], [1, 0.33]]) {
        const pivot = fingerPoint(side, digit, t);
        let skin: Weights;

        if (t < 0.30) skin = blend(hand, bone(1), 0.80);
        else if (t <= 0.54) skin = blend(bone(1), bone(2), MathUtils.smoothstep(t, 0.33, 0.54));
        else skin = blend(bone(2), bone(3), MathUtils.smoothstep(t, 0.62, 0.84));

        const ring = angles.map(function (angle) {
            const point = pivot.clone().addScaledVector(u, radius * digit.radius * 0.86 * Math.cos(angle))
                .addScaledVector(v, radius * digit.radius * Math.sin(angle));

            return surface.vertex(point, skin);
        });
        surface.bridge(previous, ring);
        previous = ring;
    }

    surface.faces.push(previous);
}
