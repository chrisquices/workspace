import {Bone, Group} from 'three';
import type {ModelSource, Vector} from '#poser/engine/types.ts';

/** A visible skeleton for exercising controls before a production mannequin is available. */
export function getDiagnosticRig(): ModelSource {
    const root = new Group();
    root.name = 'Diagnostic rig';
    const entries: [string, number, Vector][] = [
        ['Pelvis', -1, [0, 1, 0]], ['Spine', 0, [0, 0.22, 0]], ['Chest', 1, [0, 0.25, 0]],
        ['Neck', 2, [0, 0.15, 0]], ['Head', 3, [0, 0.18, 0]],
        ['Left shoulder', 2, [0.18, 0.04, 0]], ['Left elbow', 5, [0.30, 0, 0]], ['Left hand', 6, [0.27, 0, 0]],
        ['Right shoulder', 2, [-0.18, 0.04, 0]], ['Right elbow', 8, [-0.30, 0, 0]], ['Right hand', 9, [-0.27, 0, 0]],
        ['Left hip', 0, [0.12, -0.05, 0]], ['Left knee', 11, [0, -0.43, 0.015]], ['Left foot', 12, [0, -0.43, -0.015]],
        ['Right hip', 0, [-0.12, -0.05, 0]], ['Right knee', 14, [0, -0.43, 0.015]], ['Right foot', 15, [0, -0.43, -0.015]],
    ];
    const bones: Bone[] = [];

    for (const [name, parent, position] of entries) {
        const bone = new Bone();
        bone.name = name;
        bone.position.fromArray(position);
        (parent === -1 ? root : bones[parent]).add(bone);
        bones.push(bone);
    }

    return {id: 'poser-diagnostic-v1', label: 'Diagnostic skeleton', root: root};
}
