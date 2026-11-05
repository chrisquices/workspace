import {Box3, Euler, Group, MathUtils, Quaternion, Vector3} from 'three';
import type {Bone, Object3D, SkinnedMesh} from 'three';
import {parseRig} from '#poser/engine/validation.ts';
import type {Joint, ModelRuntime, ModelSource, MorphBinding, Pose, RigDefinition, Vector} from '#poser/engine/types.ts';

export function buildModel(source: ModelSource): ModelRuntime {
    const container = new Group();
    const joints = new Map<string, Joint>();
    const meshes: SkinnedMesh[] = [];
    const morphs = new Map<string, MorphBinding>();
    const boneIds = new Map<Bone, string>();
    let vertices = 0;
    source.root.updateWorldMatrix(true, true);
    source.root.traverse(function (object) {
        const transform = [...object.position.toArray(), ...object.quaternion.toArray(), ...object.scale.toArray()];

        if (transform.some(function (value) {
            return !Number.isFinite(value);
        }) || object.scale.toArray().some(function (value) {
            return value === 0;
        }) || Math.abs(object.quaternion.length() - 1) > 0.001) {
            throw new TypeError('Model transforms must be finite, rotations normalized, and scales nonzero.');
        }

        if ((object as Bone).isBone) {
            boneIds.set(object as Bone, `bone-${boneIds.size}`);
        }
    });

    if (boneIds.size === 0 || boneIds.size > 2048) {
        throw new TypeError('The model must contain a skeleton with 1 to 2048 bones. A static mesh cannot be posed.');
    }

    source.root.traverse(function (object) {
        if ((object as Bone).isBone) {
            const bone = object as Bone;
            let ancestor = bone.parent;
            let depth = 0;
            let parent: string | null = null;

            while (ancestor) {
                if ((ancestor as Bone).isBone) {
                    parent ??= boneIds.get(ancestor as Bone) ?? null;
                    depth++;
                }

                ancestor = ancestor.parent;
            }

            const id = boneIds.get(bone)!;
            joints.set(id, {id: id, bone: bone, rest: bone.quaternion.clone(), parent: parent, depth: depth});
        }

        if (!(object as SkinnedMesh).isSkinnedMesh) return;

        const mesh = object as SkinnedMesh;
        const positions = mesh.geometry.getAttribute('position');
        const weights = mesh.geometry.getAttribute('skinWeight');
        const indices = mesh.geometry.getAttribute('skinIndex');

        if (!positions || !weights || !indices || weights.count !== positions.count || indices.count !== positions.count) {
            throw new TypeError('Every skinned mesh needs matching positions, skin weights, and bone indices.');
        }

        if (weights.itemSize !== 4 || indices.itemSize !== 4) {
            throw new TypeError('Skin weights and bone indices must have four components per vertex.');
        }

        vertices += positions.count;

        if (vertices > 2000000) {
            throw new TypeError('Models must have at most 2,000,000 skinned vertices.');
        }

        if (mesh.skeleton.bones.some(function (bone) {
            return !boneIds.has(bone);
        })) {
            throw new TypeError('Every skin bone must belong to the loaded model hierarchy.');
        }

        for (let index = 0; index < positions.count; index++) {
            const point = [positions.getX(index), positions.getY(index), positions.getZ(index)];
            const influences = [weights.getX(index), weights.getY(index), weights.getZ(index), weights.getW(index)];
            const links = [indices.getX(index), indices.getY(index), indices.getZ(index), indices.getW(index)];

            if (point.some(function (value) {
                return !Number.isFinite(value);
            })) {
                throw new TypeError('Mesh positions must be finite.');
            }

            if (influences.some(function (value) {
                return !Number.isFinite(value) || value < 0;
            })
                || Math.abs(influences.reduce(function (sum, value) {
                    return sum + value;
                }, 0) - 1) > 0.01
                || links.some(function (value) {
                    return !Number.isInteger(value) || value < 0 || value >= mesh.skeleton.bones.length;
                })) {
                throw new TypeError('Skin indices must reference existing bones and nonnegative weights must sum to one.');
            }
        }

        for (const [name, index] of Object.entries(mesh.morphTargetDictionary ?? {})) {
            const id = `mesh-${meshes.length}/morph-${index}`;
            const rest = mesh.morphTargetInfluences?.[index];

            if (!Number.isInteger(index) || index < 0 || typeof rest !== 'number' || !Number.isFinite(rest)) {
                throw new TypeError('Morph targets must reference valid influences with finite weights.');
            }

            morphs.set(id, {id: id, label: `${mesh.name || 'Surface'} · ${name}`, mesh: mesh, index: index, rest: rest});
        }

        mesh.frustumCulled = false;
        meshes.push(mesh);
    });

    const bounds = new Box3().setFromObject(source.root, true);
    const size = bounds.isEmpty() ? 2 : bounds.getSize(new Vector3()).length();

    if (!Number.isFinite(size) || size <= 0 || size > 100000) {
        throw new TypeError('Model dimensions must be finite, nonzero, and below 100,000 units.');
    }

    const rig: RigDefinition = source.rig ? parseRig(source.rig) : {
        format: 'poser-rig/1', model: source.id, limits: {}, chains: [], correctives: [],
    };
    const model: ModelRuntime = {id: source.id, label: source.label, container: container, source: source.root,
        joints: joints, meshes: meshes, morphs: morphs, morphValues: new Map(), rig: rig, chains: new Map(), vertices: vertices, size: size};
    validateRig(model, rig);
    container.add(source.root);

    for (const morph of morphs.values()) {
        model.morphValues.set(morph.id, morph.rest);
    }

    installRig(model, rig);

    return model;
}

export function getAngles(joint: Joint): Vector {
    const delta = joint.rest.clone().invert().multiply(joint.bone.quaternion);
    const euler = new Euler().setFromQuaternion(delta, 'XYZ');

    return [euler.x, euler.y, euler.z].map(MathUtils.radToDeg) as Vector;
}

export function setAngles(model: ModelRuntime, id: string, angles: Vector): void {
    const joint = model.joints.get(id)!;
    const limit = model.rig.limits[id];
    const constrained = angles.map(function (value, index) {
        return limit ? MathUtils.clamp(value, limit.min[index], limit.max[index]) : value;
    });
    const rotation = new Quaternion().setFromEuler(new Euler(...constrained.map(MathUtils.degToRad) as Vector, 'XYZ'));
    joint.bone.quaternion.copy(joint.rest).multiply(rotation);
    joint.bone.updateWorldMatrix(true, true);
}

export function constrainJoint(model: ModelRuntime, id: string): void {
    if (model.rig.limits[id]) {
        setAngles(model, id, getAngles(model.joints.get(id)!));
    }
}

export function validateRig(model: ModelRuntime, rig: RigDefinition): void {
    if (rig.model !== model.id) {
        throw new TypeError('This rig belongs to a different model.');
    }

    for (const id of Object.keys(rig.limits)) {
        if (!model.joints.has(id)) {
            throw new TypeError(`Joint limit references missing bone ${id}.`);
        }
    }

    const occupied = new Set<string>();

    for (const chain of rig.chains) {
        const root = model.joints.get(chain.root)?.bone;
        const middle = model.joints.get(chain.middle)?.bone;
        const end = model.joints.get(chain.end)?.bone;

        if (!root || !middle || !end || middle.parent !== root || end.parent !== middle) {
            throw new TypeError(`Chain ${chain.label} needs three directly connected bones.`);
        }

        if (occupied.has(chain.root) || occupied.has(chain.middle)) {
            throw new TypeError('IK chains must not drive the same joints.');
        }

        occupied.add(chain.root);
        occupied.add(chain.middle);

        if (middle.position.length() < 0.00001 || end.position.length() < 0.00001) {
            throw new TypeError('IK segments must have nonzero length.');
        }

        let ancestor: Object3D | null = end.parent;

        while (ancestor) {
            const scale = ancestor.scale;

            if (scale.x <= 0 || Math.abs(scale.x - scale.y) > 0.00001 || Math.abs(scale.y - scale.z) > 0.00001) {
                throw new TypeError('IK requires positive, uniform ancestor scales. Apply nonuniform scales in the model authoring tool.');
            }

            ancestor = ancestor.parent;
        }
    }

    for (const correction of rig.correctives) {
        if (!model.joints.has(correction.bone) || !model.morphs.has(correction.morph)) {
            throw new TypeError(`Corrective ${correction.id} references a missing bone or morph.`);
        }
    }
}

export function installRig(model: ModelRuntime, rig: RigDefinition): void {
    const previous = model.chains;
    model.rig = structuredClone(rig);
    model.chains = new Map();
    model.container.updateMatrixWorld(true);

    for (const definition of rig.chains) {
        const old = previous.get(definition.id);
        const end = model.joints.get(definition.end)!.bone;
        const target = end.getWorldPosition(new Vector3());
        model.chains.set(definition.id, {definition: structuredClone(definition), target: old?.target.clone() ?? target,
            pole: old?.pole.clone() ?? model.container.localToWorld(new Vector3(...definition.pole)), enabled: old?.enabled ?? false, error: 0});
    }
}

export function updateCorrectives(model: ModelRuntime): void {
    const driven = new Map<string, number>();

    for (const correction of model.rig.correctives) {
        const angles = getAngles(model.joints.get(correction.bone)!);
        const angle = angles[['x', 'y', 'z'].indexOf(correction.axis)];
        const weight = MathUtils.clamp((angle - correction.from) / (correction.to - correction.from), 0, 1);
        const smooth = weight * weight * (3 - 2 * weight);
        driven.set(correction.morph, Math.max(driven.get(correction.morph) ?? 0, smooth));
    }

    for (const morph of model.morphs.values()) {
        morph.mesh.morphTargetInfluences![morph.index] = driven.get(morph.id) ?? model.morphValues.get(morph.id) ?? morph.rest;
    }
}

export function snapshotPose(model: ModelRuntime): Pose {
    return {format: 'poser-pose/1', model: model.id,
        root: {position: model.container.position.toArray(), rotation: model.container.quaternion.toArray(), scale: model.container.scale.toArray()},
        bones: [...model.joints.values()].map(function (joint) {
            return {id: joint.id, rotation: joint.bone.quaternion.toArray()};
        }),
        morphs: [...model.morphValues].map(function ([id, value]) {
            return {id: id, value: value};
        }),
        targets: [...model.chains].map(function ([id, chain]) {
            return {id: id, position: chain.target.toArray(), pole: chain.pole.toArray(), enabled: chain.enabled};
        })};
}

export function validatePose(model: ModelRuntime, pose: Pose, rig = model.rig): void {
    if (pose.model !== model.id || pose.bones.length !== model.joints.size || pose.morphs.length !== model.morphs.size
        || pose.bones.some(function (item) {
            return !model.joints.has(item.id);
        })
        || pose.morphs.some(function (item) {
            return !model.morphs.has(item.id);
        })
        || pose.targets.length !== rig.chains.length
        || pose.targets.some(function (item) {
            return !rig.chains.some(function (chain) {
                return chain.id === item.id;
            });
        })) {
        throw new TypeError('The pose must match this model, its bones, morphs, and configured IK chains. Load the saved scene to restore its rig too.');
    }

    if (Math.abs(pose.root.scale[0] - pose.root.scale[1]) > 0.00001 || Math.abs(pose.root.scale[1] - pose.root.scale[2]) > 0.00001) {
        throw new TypeError('Pose root scale must be uniform.');
    }
}

export function restorePose(model: ModelRuntime, pose: Pose): void {
    model.container.position.fromArray(pose.root.position);
    model.container.quaternion.fromArray(pose.root.rotation);
    model.container.scale.fromArray(pose.root.scale);

    for (const item of pose.bones) {
        model.joints.get(item.id)!.bone.quaternion.fromArray(item.rotation);
    }

    for (const item of pose.morphs) {
        model.morphValues.set(item.id, item.value);
    }

    for (const item of pose.targets) {
        const chain = model.chains.get(item.id)!;
        chain.target.fromArray(item.position);
        chain.pole.fromArray(item.pole);
        chain.enabled = item.enabled;
    }

    model.container.updateMatrixWorld(true);
    updateCorrectives(model);
}
