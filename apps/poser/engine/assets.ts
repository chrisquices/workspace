import {LoadingManager} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {Material, Mesh, Object3D, SkinnedMesh, Texture} from 'three';
import type {ModelSource} from '#poser/engine/types.ts';

export async function readGLB(file: File): Promise<ModelSource> {
    if (file.size > 100 * 1024 * 1024 || file.size < 20) {
        throw new TypeError('Choose a self-contained GLB file between 20 bytes and 100 MB.');
    }

    const buffer = await file.arrayBuffer();
    const view = new DataView(buffer);

    if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== buffer.byteLength) {
        throw new TypeError('The file must be a valid glTF 2.0 binary (.glb).');
    }

    const length = view.getUint32(12, true);

    if (view.getUint32(16, true) !== 0x4e4f534a || length > buffer.byteLength - 20) {
        throw new TypeError('The GLB JSON chunk is missing or truncated.');
    }

    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));

    for (const resource of [...(json.buffers ?? []), ...(json.images ?? [])]) {
        if (resource.uri && !/^data:/i.test(resource.uri)) {
            throw new TypeError('Use a self-contained GLB with embedded buffers and textures. External files are not loaded.');
        }
    }

    const compressed = ['KHR_draco_mesh_compression', 'KHR_texture_basisu', 'EXT_meshopt_compression', 'KHR_meshopt_compression'];

    if ((json.extensionsUsed ?? []).some(function (extension: string) {
        return compressed.includes(extension);
    })) {
        throw new TypeError('Export the GLB without Draco, Meshopt, or KTX2 compression for this importer.');
    }

    const manager = new LoadingManager();
    manager.setURLModifier(function (url) {
        if (!/^(data:|blob:)/i.test(url)) {
            throw new TypeError('GLB resources must be embedded.');
        }

        return url;
    });
    const hash = await crypto.subtle.digest('SHA-256', buffer);
    const id = [...new Uint8Array(hash)].map(function (value) {
        return value.toString(16).padStart(2, '0');
    }).join('');
    const asset = await new GLTFLoader(manager).parseAsync(buffer, '');
    const embedded = asset.scene.userData.poserRig;
    const rig = embedded?.format === 'poser-rig/1' ? {...embedded, model: id} : undefined;

    // The same validation used by loadModel checks these optional embedded joint and morph bindings.
    return {id: id, label: file.name.replace(/\.glb$/i, ''), root: asset.scene, rig: rig};
}

export function disposeObject(root: Object3D): void {
    const geometries = new Set<Mesh['geometry']>();
    const materials = new Set<Material>();
    const textures = new Set<Texture>();
    const skeletons = new Set<SkinnedMesh['skeleton']>();
    const images = new Set<ImageBitmap>();
    root.traverse(function (object) {
        const mesh = object as Mesh;

        if (mesh.geometry) geometries.add(mesh.geometry);

        if (mesh.material) {
            for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
                materials.add(material);

                for (const value of Object.values(material)) {
                    if (value && typeof value === 'object' && (value as Texture).isTexture) {
                        textures.add(value as Texture);
                    }
                }
            }
        }

        if ((object as SkinnedMesh).isSkinnedMesh) {
            skeletons.add((object as SkinnedMesh).skeleton);
        }
    });

    for (const geometry of geometries) geometry.dispose();

    for (const material of materials) material.dispose();

    for (const texture of textures) {
        const image = texture.source.data;

        if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) {
            images.add(image);
        }

        texture.dispose();
    }

    for (const image of images) image.close();

    for (const skeleton of skeletons) skeleton.dispose();

    root.removeFromParent();
}

export async function writeGLB(root: Object3D): Promise<ArrayBuffer> {
    const snapshot = clone(root);
    const result = await new GLTFExporter().parseAsync(snapshot, {binary: true, onlyVisible: false, trs: true});

    if (!(result instanceof ArrayBuffer)) {
        throw new TypeError('GLB export did not produce binary data.');
    }

    return result;
}
