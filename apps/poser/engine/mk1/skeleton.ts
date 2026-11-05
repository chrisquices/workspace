import {Bone, MathUtils, Skeleton, Vector3} from 'three';
import type {ChainDefinition, Corrective, RigDefinition, Vector} from '#poser/engine/types.ts';

export type Side = 1 | -1;

export const sides: Side[] = [1, -1];

export function limb(side: Side, name: string): string {
    return `${side === 1 ? 'L' : 'R'}_${name}`;
}

// The reference has a short exposed neck. Apply the same fitted landmark spacing to mesh and bones.
export function fittedHeight(y: number): number {
    return y + 0.037 * MathUtils.smoothstep(y, 0.998, 1.085) * (1 - MathUtils.smoothstep(y, 1.289, 1.370));
}

export const fingers = [
    {name: 'Little', z: -0.0315, length: 0.053, radius: 0.0075, spread: -0.008},
    {name: 'Ring', z: -0.012, length: 0.067, radius: 0.009, spread: -0.003},
    {name: 'Middle', z: 0.010, length: 0.073, radius: 0.0096, spread: 0.002},
    {name: 'Index', z: 0.0305, length: 0.065, radius: 0.0088, spread: 0.008},
    {name: 'Thumb', z: 0.026, length: 0.061, radius: 0.0108, spread: 0.040},
];

export type Digit = typeof fingers[number];

export function palmPoint(side: Side, along: number, across: number, forward: number): Vector3 {
    return new Vector3(side * (0.343 + along * 0.46 + across * 0.888),
        0.893 - along * 0.888 + across * 0.46, 0.014 + forward);
}

export function fingerPoint(side: Side, digit: Digit, t: number): Vector3 {
    if (digit.name === 'Thumb') {
        return palmPoint(side, 0.030 + t * 0.051, -0.002 - t * 0.019, digit.z + t * digit.spread);
    }

    return palmPoint(side, 0.075 + t * digit.length, -0.002 - 0.012 * t * t, digit.z + t * digit.spread);
}

export function articulation(side: Side, name: string): Vector3 {
    const points: Record<string, Vector> = {
        Collar: [0.045, 1.277, -0.010], UpperArm: [0.146, 1.272, -0.010],
        Forearm: [0.252, 1.085, -0.020], Hand: [0.343, 0.893, 0.014],
        Thigh: [0.091, 0.943, -0.014], Shin: [0.121, 0.494, 0.013],
        Foot: [0.143, 0.098, -0.018], Toes: [0.145, 0.038, 0.079],
    };
    const [x, y, z] = points[name];

    return new Vector3(side * x, y, z);
}

export function mannequinSkeleton() {
    const bones = new Map<string, Bone>();
    const positions = new Map<string, Vector3>();

    function add(name: string, parent: string | null, point: Vector3): Bone {
        const bone = new Bone();
        bone.name = name;
        point.y = fittedHeight(point.y);
        bone.position.copy(point);

        if (parent) {
            bones.get(parent)!.add(bone);
            bone.position.sub(positions.get(parent)!);
        }

        bones.set(name, bone);
        positions.set(name, point);

        return bone;
    }

    const root = add('Pelvis', null, new Vector3(0, 0.943, -0.014));
    add('Spine', 'Pelvis', new Vector3(0, 1.025, -0.015));
    add('Chest', 'Spine', new Vector3(0, 1.145, -0.016));
    add('Neck', 'Chest', new Vector3(0, 1.298, -0.010));
    add('Head', 'Neck', new Vector3(0, 1.352, 0));

    for (const side of sides) {
        for (const [name, parent] of [
            ['Collar', 'Chest'], ['UpperArm', 'Collar'], ['Forearm', 'UpperArm'], ['Hand', 'Forearm'],
            ['Thigh', 'Pelvis'], ['Shin', 'Thigh'], ['Foot', 'Shin'], ['Toes', 'Foot'],
        ]) {
            add(limb(side, name), bones.has(parent) ? parent : limb(side, parent), articulation(side, name));
        }

        for (const digit of fingers) {
            let parent = limb(side, 'Hand');

            for (const [index, t] of [0, 0.43, 0.73].entries()) {
                const name = limb(side, `${digit.name}${index + 1}`);
                add(name, parent, fingerPoint(side, digit, t));
                parent = name;
            }
        }
    }

    root.updateMatrixWorld(true);
    const ordered: Bone[] = [];
    root.traverse(function (bone) {
        ordered.push(bone as Bone);
    });
    const indices = new Map(ordered.map(function (bone, index) {
        return [bone.name, index];
    }));

    return {root: root, skin: new Skeleton(ordered), indices: indices};
}

export interface BendShape {
    name: string;
    bone: string;
    from: number;
    to: number;
}

export function bendShapes(): BendShape[] {
    const result: BendShape[] = [];

    for (const side of sides) {
        for (const [part, bone, from, to] of [
            ['Knee', 'Shin', 35, 115], ['Elbow', 'Forearm', -25, -110], ['Hip', 'Thigh', -35, -100],
        ] as const) {
            result.push({name: limb(side, part), bone: limb(side, bone), from: from, to: to});
        }
    }

    return result;
}

export function mannequinRig(indices: Map<string, number>, morphs: Record<string, number>): RigDefinition {
    const id = function (name: string) {
        return `bone-${indices.get(name)!}`;
    };
    const chains: ChainDefinition[] = [];
    const correctives: Corrective[] = [];

    for (const side of sides) {
        const label = side === 1 ? 'Left' : 'Right';

        for (const [end, root, middle, pole] of [
            ['Hand', 'UpperArm', 'Forearm', [side * 0.48, 1.09, -0.19]],
            ['Foot', 'Thigh', 'Shin', [side * 0.14, 0.52, 0.32]],
        ] as const) {
            const upper = articulation(side, middle).sub(articulation(side, root));
            const flex = new Vector3(0, 0, end === 'Hand' ? 1 : -1);
            const hingeAxis = upper.cross(flex).normalize().toArray();
            chains.push({id: limb(side, end), label: `${label} ${end.toLowerCase()}`,
                root: id(limb(side, root)), middle: id(limb(side, middle)), end: id(limb(side, end)), pole: [...pole], hingeAxis: hingeAxis});
        }
    }

    for (const shape of bendShapes()) {
        correctives.push({id: shape.name, bone: id(shape.bone), axis: 'x', from: shape.from, to: shape.to,
            morph: `mesh-0/morph-${morphs[shape.name]}`});
    }

    return {format: 'poser-rig/1', model: 'MK1', limits: {}, chains: chains, correctives: correctives};
}
