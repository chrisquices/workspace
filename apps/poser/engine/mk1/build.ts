import {writeFile} from 'node:fs/promises';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {readGLB} from '#poser/engine/assets.ts';
import {buildModel} from '#poser/engine/rig.ts';
import {createMannequin} from '#poser/engine/mk1/mannequin.ts';
import {referenceScene} from '#poser/engine/mk1/reference.ts';

// Three's texture-free binary exporter only uses the array-buffer operation of the browser FileReader API.
class BinaryReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;

    async readAsArrayBuffer(blob: Blob): Promise<void> {
        this.result = await blob.arrayBuffer();
        this.onloadend?.();
    }
}

Object.defineProperty(globalThis, 'FileReader', {value: BinaryReader, configurable: true});
const scene = createMannequin();
const bytes = await new GLTFExporter().parseAsync(scene, {binary: true, trs: true});

if (!(bytes instanceof ArrayBuffer)) {
    throw new Error('MK1 export did not produce a GLB.');
}

// Build the pose against the imported asset so its skeleton IDs and model hash are identical in Poser.
const source = await readGLB(new File([bytes], 'MK1.glb'));
const reference = referenceScene(buildModel(source));
await writeFile(new URL('MK1.glb', import.meta.url), new Uint8Array(bytes));
await writeFile(new URL('MK1-reference.scene.json', import.meta.url), JSON.stringify(reference, null, 2) + '\n');
