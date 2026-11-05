import {Quaternion, Vector3} from 'three';
import type {Bone} from 'three';
import {constrainJoint} from '#poser/engine/rig.ts';
import type {ChainRuntime, ModelRuntime} from '#poser/engine/types.ts';

/** An analytic two-bone solve. Unreachable/limited targets retain their requested location and report residual error. */
export function solveChain(model: ModelRuntime, chain: ChainRuntime): void {
    const root = model.joints.get(chain.definition.root)!.bone;
    const middle = model.joints.get(chain.definition.middle)!.bone;
    const end = model.joints.get(chain.definition.end)!.bone;
    model.container.updateMatrixWorld(true);
    const start = root.getWorldPosition(new Vector3());
    const elbow = middle.getWorldPosition(new Vector3());
    const finish = end.getWorldPosition(new Vector3());
    const target = chain.target;
    const pole = chain.pole;
    const upper = start.distanceTo(elbow);
    const lower = elbow.distanceTo(finish);
    const epsilon = Math.max(upper + lower, 1) * 0.000001;
    const direction = target.clone().sub(start);

    if (direction.lengthSq() < epsilon * epsilon) {
        direction.copy(finish).sub(start);
    }

    if (direction.lengthSq() < epsilon * epsilon) {
        direction.set(0, -1, 0);
    }

    direction.normalize();
    const distance = Math.max(Math.abs(upper - lower) + epsilon, Math.min(upper + lower - epsilon, start.distanceTo(target)));
    const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, upper * upper - along * along));
    const bend = pole.clone().sub(start);
    bend.addScaledVector(direction, -bend.dot(direction));

    if (bend.lengthSq() < epsilon * epsilon) {
        bend.copy(elbow).sub(start).addScaledVector(direction, -elbow.clone().sub(start).dot(direction));
    }

    if (bend.lengthSq() < epsilon * epsilon) {
        bend.set(Math.abs(direction.x) < 0.8 ? 1 : 0, Math.abs(direction.x) < 0.8 ? 0 : 1, 0);
        bend.addScaledVector(direction, -bend.dot(direction));
    }

    bend.normalize();
    const desiredMiddle = start.clone().addScaledVector(direction, along).addScaledVector(bend, height);
    const desiredEnd = start.clone().addScaledVector(direction, distance);
    rotateToward(root, middle, desiredMiddle);

    if (chain.definition.hingeAxis) {
        const upperAxis = desiredMiddle.clone().sub(start).normalize();
        const flexAxis = new Vector3(...chain.definition.hingeAxis).applyQuaternion(root.getWorldQuaternion(new Quaternion())).projectOnPlane(upperAxis);
        const planeNormal = bend.clone().cross(direction);

        if (flexAxis.lengthSq() > 1e-10) {
            flexAxis.normalize();
            const angle = Math.atan2(upperAxis.dot(flexAxis.clone().cross(planeNormal)), flexAxis.dot(planeNormal));
            rotateInWorld(root, new Quaternion().setFromAxisAngle(upperAxis, angle));
        }

        middle.quaternion.copy(model.joints.get(chain.definition.middle)!.rest);
        middle.updateWorldMatrix(true, true);
    }

    constrainJoint(model, chain.definition.root);
    rotateToward(middle, end, desiredEnd);
    constrainJoint(model, chain.definition.middle);
    chain.error = end.getWorldPosition(new Vector3()).distanceTo(target);
}

function rotateToward(bone: Bone, child: Bone, desired: Vector3): void {
    const start = bone.getWorldPosition(new Vector3());
    const from = child.getWorldPosition(new Vector3()).sub(start).normalize();
    const to = desired.clone().sub(start).normalize();

    if (from.lengthSq() === 0 || to.lengthSq() === 0) return;

    rotateInWorld(bone, new Quaternion().setFromUnitVectors(from, to));
}

function rotateInWorld(bone: Bone, delta: Quaternion): void {
    const worldRotation = bone.getWorldQuaternion(new Quaternion()).premultiply(delta);
    const parentRotation = bone.parent?.getWorldQuaternion(new Quaternion()) ?? new Quaternion();
    bone.quaternion.copy(parentRotation.invert().multiply(worldRotation)).normalize();
    bone.updateWorldMatrix(true, true);
}

export function solveTargets(model: ModelRuntime): void {
    const chains = [...model.chains.values()].sort(function (left, right) {
        return model.joints.get(left.definition.root)!.depth - model.joints.get(right.definition.root)!.depth;
    });

    for (const chain of chains) {
        if (chain.enabled) {
            solveChain(model, chain);
        } else {
            chain.error = 0;
        }
    }
}
