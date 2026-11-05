import {BufferGeometry, Float32BufferAttribute, MathUtils, MeshStandardMaterial, Scene, SkinnedMesh, Vector3} from 'three';
import {arm} from '#poser/engine/mk1/arms.ts';
import {leg, legSockets, torso} from '#poser/engine/mk1/body.ts';
import {articulation, fittedHeight, limb, mannequinRig, mannequinSkeleton, sides} from '#poser/engine/mk1/skeleton.ts';
import {Surface} from '#poser/engine/mk1/surface.ts';
import type {Weights} from '#poser/engine/mk1/surface.ts';

type Displacement = (point: Vector3, skin: Weights) => Vector3;

function falloff(value: number, center: number, width: number): number {
    return Math.exp(-(((value - center) / width) ** 2));
}

function shapeControls(): Map<string, Displacement> {
    const shapes = new Map<string, Displacement>();
    shapes.set('Torso depth', function (p, skin) {
        const region = (skin.Chest ?? 0) + (skin.Spine ?? 0);

        return new Vector3(0, 0, 0.27 * (p.z + 0.009) * region);
    });
    shapes.set('Hip depth', function (p, skin) {
        const region = (skin.Pelvis ?? 0) + (skin.L_Thigh ?? 0) + (skin.R_Thigh ?? 0);

        return new Vector3(0, 0, 0.30 * (p.z + 0.014) * region * falloff(p.y, 0.924, 0.119));
    });
    shapes.set('Waist width', function (p, skin) {
        return new Vector3(p.x * 0.18 * falloff(p.y, 1.054, 0.051) * (skin.Spine ?? 0), 0, 0);
    });

    for (const side of sides) {
        const thigh = limb(side, 'Thigh');
        const shin = limb(side, 'Shin');
        const knee = articulation(side, 'Shin');
        const elbow = articulation(side, 'Forearm');
        elbow.y = fittedHeight(elbow.y);
        const hip = articulation(side, 'Thigh');
        shapes.set(limb(side, 'Knee'), function (p, skin) {
            const w = ((skin[thigh] ?? 0) + (skin[shin] ?? 0)) * falloff(p.y, knee.y, 0.050);

            return new Vector3((p.x - knee.x) * 0.13 * w, 0, 0.017 * MathUtils.smoothstep(p.z - knee.z, -0.020, 0.040) * w);
        });
        shapes.set(limb(side, 'Elbow'), function (p, skin) {
            const region = (skin[limb(side, 'UpperArm')] ?? 0) + (skin[limb(side, 'Forearm')] ?? 0);
            const w = region * falloff(p.y, elbow.y, 0.039);

            return new Vector3((p.x - elbow.x) * 0.13 * w, 0, -0.013 * MathUtils.smoothstep(elbow.z - p.z, -0.016, 0.023) * w);
        });
        shapes.set(limb(side, 'Hip'), function (p, skin) {
            const region = (skin[thigh] ?? 0) + (skin.Pelvis ?? 0) * MathUtils.smoothstep(p.x * side, 0, 0.09);
            const w = region * falloff(p.y, hip.y - 0.025, 0.085) * MathUtils.smoothstep(-p.z, -0.005, 0.080);

            return new Vector3(side * 0.009 * w, 0, -0.024 * w);
        });
    }

    return shapes;
}

function addShapes(surface: Surface, geometry: BufferGeometry): void {
    const normals = geometry.getAttribute('normal');
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [];
    geometry.morphAttributes.normal = [];

    for (const [name, displace] of shapeControls()) {
        const offsets: number[] = [];
        const moved: number[] = [];

        for (const vertex of surface.vertices) {
            const delta = displace(vertex.point, vertex.weights);
            offsets.push(...delta.toArray());
            moved.push(...delta.add(vertex.point).toArray());
        }

        const deformed = new BufferGeometry();
        deformed.setIndex(geometry.getIndex());
        deformed.setAttribute('position', new Float32BufferAttribute(moved, 3));
        deformed.computeVertexNormals();
        const target = deformed.getAttribute('normal');
        const normalOffsets: number[] = [];

        for (let index = 0; index < normals.count; index++) {
            normalOffsets.push(target.getX(index) - normals.getX(index), target.getY(index) - normals.getY(index), target.getZ(index) - normals.getZ(index));
        }

        const position = new Float32BufferAttribute(offsets, 3);
        const normal = new Float32BufferAttribute(normalOffsets, 3);
        position.name = name;
        normal.name = name;
        geometry.morphAttributes.position.push(position);
        geometry.morphAttributes.normal.push(normal);
        deformed.dispose();
    }
}

export function createMannequin(): Scene {
    const cage = new Surface();
    const {rows, shoulders} = torso(cage);
    const sockets = legSockets(cage, rows[0]);

    for (const side of sides) {
        leg(cage, side, sockets.get(side)!);
        arm(cage, side, shoulders.get(side)!);
    }

    cage.fairJunctions();

    for (const vertex of cage.vertices) vertex.point.y = fittedHeight(vertex.point.y);

    const surface = cage.subdivide();
    const rig = mannequinSkeleton();
    const geometry = surface.geometry(rig.indices);
    addShapes(surface, geometry);
    const mesh = new SkinnedMesh(geometry, new MeshStandardMaterial({name: 'Porcelain', color: '#b8bec2', roughness: 0.78, metalness: 0}));
    mesh.name = 'MK1';
    const scene = new Scene();
    scene.name = 'MK1 mannequin';
    scene.add(mesh, rig.root);
    scene.updateMatrixWorld(true);
    mesh.bind(rig.skin);
    scene.userData.poserRig = mannequinRig(rig.indices, mesh.morphTargetDictionary!);

    return scene;
}
