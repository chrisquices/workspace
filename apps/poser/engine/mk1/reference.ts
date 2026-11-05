import {Euler, MathUtils, Matrix4, Quaternion, Vector3} from 'three';
import type {Bone} from 'three';
import {solveChain} from '#poser/engine/ik.ts';
import {setAngles, snapshotPose, updateCorrectives} from '#poser/engine/rig.ts';
import type {ModelRuntime, Vector, WorkspaceDocument} from '#poser/engine/types.ts';

function worldRotation(bone: Bone, rotation: Quaternion): void {
    const parent = bone.parent!.getWorldQuaternion(new Quaternion());
    bone.quaternion.copy(parent.invert().multiply(rotation));
    bone.updateWorldMatrix(true, true);
}

function handFrame(along: Vector3, normal: Vector3): Quaternion {
    along.normalize();
    normal.addScaledVector(along, -normal.dot(along)).normalize();

    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, normal, along.clone().cross(normal)));
}

/** The illustration's asymmetry belongs to this pose. The GLB skin keeps its symmetric A-pose. */
export function referenceScene(model: ModelRuntime): WorkspaceDocument {
    const names = new Map([...model.joints.values()].map(function (joint) {
        return [joint.bone.name, joint];
    }));
    const rotate = function (name: string, angles: Vector) {
        setAngles(model, names.get(name)!.id, angles);
    };
    rotate('Pelvis', [-2, -32, -11]);
    rotate('Spine', [1, -7, -11]);
    rotate('Chest', [-2, 1, 17]);
    rotate('L_Collar', [0, 2, 23]);
    rotate('Neck', [2, 12, 2]);
    rotate('Head', [1, 26, 16]);

    for (const [id, target, pole] of [
        ['L_Hand', [0.164, 1.013, 0.121], [0.49, 0.98, -0.17]],
        ['R_Hand', [-0.105, 0.918, -0.095], [-0.09, 1.10, -0.34]],
        ['L_Foot', [0.242, 0.105, 0.055], [-0.14, 0.52, 0.29]],
        ['R_Foot', [0.069, 0.117, -0.075], [0.03, 0.49, 0.27]],
    ] as const) {
        const chain = model.chains.get(id)!;
        chain.target.fromArray(target);
        chain.pole.fromArray(pole);
        solveChain(model, chain);
    }

    for (const [foot, yaw] of [['L_Foot', 8], ['R_Foot', -32]] as const) {
        worldRotation(names.get(foot)!.bone, new Quaternion().setFromEuler(new Euler(0, MathUtils.degToRad(yaw), 0)));
    }

    const bind = handFrame(new Vector3(0.46, -0.888, 0), new Vector3(0.888, 0.46, 0));
    const placed = handFrame(new Vector3(-0.75, -0.10, 0.65), new Vector3(0.52, 0.48, 0.72));
    worldRotation(names.get('L_Hand')!.bone, placed.multiply(bind.invert()));

    for (const [digit, curl] of [['Index', 9], ['Middle', 14], ['Ring', 19], ['Little', 24]] as const) {
        rotate(`L_${digit}2`, [0, 0, -curl]);
        rotate(`L_${digit}3`, [0, 0, -curl * 0.65]);
    }

    updateCorrectives(model);

    return {format: 'poser-scene/1', model: model.id, rig: structuredClone(model.rig), pose: snapshotPose(model),
        camera: {projection: 'orthographic', target: [0.075, 0.943, 0], position: [0.075, 0.790, 3.4], span: 2.015, fov: 40}};
}
