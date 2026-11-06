import type {PartigenRaster} from 'workspace-packages/ui-engines/partigen';
import {maxPaintDimension, maxPaintPixels} from 'workspace-packages/ui-engines/partigen/paint-plan';
import {parseStory, type PaintStory} from 'workspace-packages/ui-engines/partigen/story';

const magic = new TextEncoder().encode('PartigenStory1\n');
const maxHeader = 16 * 1024 * 1024;
const compressed = new WeakMap<PartigenRaster, Promise<Blob>>();

function getAssetBlob(raster: PartigenRaster): Promise<Blob> {
    const cached = compressed.get(raster);
    if (cached) return cached;
    const data = new Blob([raster.pixels]);
    const result = new Response(data.stream().pipeThrough(new CompressionStream('gzip'))).blob();
    compressed.set(raster, result);
    void result.catch(function () {compressed.delete(raster);});
    return result;
}

export async function getStoryFile(story: PaintStory, references: ReadonlyMap<string, PartigenRaster>): Promise<Blob> {
    const assets = [];
    const blobs = [];
    const ids = new Set(story.shots.map(function (shot) {return shot.referenceId;}));
    for (const id of ids) {
        if (!id) continue;
        const raster = references.get(id);

        if (!raster) {
            throw new Error('The story is missing a reference.');
        }

        const blob = await getAssetBlob(raster);
        assets.push({id: id, width: raster.width, height: raster.height, bytes: blob.size});
        blobs.push(blob);
    }
    const header = new TextEncoder().encode(JSON.stringify({story: story, assets: assets}));

    if (header.length > maxHeader) {
        throw new RangeError('The story instructions exceed the file limit.');
    }

    const size = new ArrayBuffer(4);
    new DataView(size).setUint32(0, header.byteLength);
    return new Blob([magic, size, header, ...blobs], {type: 'application/octet-stream'});
}

export async function readStoryFile(file: Blob): Promise<{story: PaintStory; references: Map<string, PartigenRaster>}> {
    const prefix = new Uint8Array(await file.slice(0, magic.length + 4).arrayBuffer());

    if (prefix.length !== magic.length + 4 || !magic.every(function (value, index) {return prefix[index] === value;})) {
        throw new TypeError('Choose a Partigen story file.');
    }

    const size = new DataView(prefix.buffer).getUint32(magic.length);
    let offset = prefix.length + size;

    if (size > maxHeader || offset > file.size) {
        throw new RangeError('The story header is incomplete or too large.');
    }

    const manifest = JSON.parse(await file.slice(prefix.length, offset).text());
    const story = parseStory(manifest.story);
    const needed = new Set(story.shots.map(function (shot) {return shot.referenceId;}).filter(Boolean));

    if (!Array.isArray(manifest.assets) || manifest.assets.length !== needed.size) {
        throw new Error('The story reference list is incomplete.');
    }

    const references = new Map<string, PartigenRaster>();
    for (const asset of manifest.assets) {
        const {id: id, width: width, height: height, bytes: bytes} = asset;

        if (!needed.has(id) || references.has(id) || ![width, height, bytes].every(Number.isSafeInteger)
            || width < 1 || height < 1 || Math.max(width, height) > maxPaintDimension || width * height > maxPaintPixels
            || bytes < 1 || bytes > maxPaintPixels * 4 + 65536 || offset + bytes > file.size) {
            throw new RangeError('A saved reference has invalid dimensions or length.');
        }

        const blob = file.slice(offset, offset + bytes);
        offset += bytes;
        const pixels = new Uint8ClampedArray(width * height * 4);
        const reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
        let written = 0;
        try {
            for (;;) {
                const part = await reader.read();
                if (part.done) break;

                if (written + part.value.length > pixels.length) {
                    throw new RangeError('A reference exceeds its declared size.');
                }

                pixels.set(part.value, written);
                written += part.value.length;
            }
        } finally {
            await reader.cancel().catch(function () {});
            reader.releaseLock();
        }

        if (written !== pixels.length) {
            throw new RangeError('A reference is incomplete.');
        }

        const raster = {width: width, height: height, pixels: pixels};
        references.set(id, raster);
        compressed.set(raster, Promise.resolve(blob));
    }

    if (offset !== file.size) {
        throw new Error('Unexpected trailing data in the story.');
    }

    return {story: story, references: references};
}

function getStoryDatabase(): Promise<IDBDatabase> {
    return new Promise(function (resolve, reject) {
        const open = indexedDB.open('partigen-studio', 1);
        open.onupgradeneeded = function () {open.result.createObjectStore('stories');};
        open.onerror = function () {reject(open.error);};
        open.onsuccess = function () {resolve(open.result);};
    });
}

export async function readLocalStory(): Promise<{file?: Blob; revision: number}> {
    const db = await getStoryDatabase();
    try {
        return await new Promise(function (resolve, reject) {
            const request = db.transaction('stories').objectStore('stories').get('studio');
            request.onsuccess = function () {resolve(request.result ?? {revision: 0});};
            request.onerror = function () {reject(request.error);};
        });
    } finally {
        db.close();
    }
}

export async function saveLocalStory(file: Blob, revision: number): Promise<number> {
    const db = await getStoryDatabase();
    try {
        return await new Promise(function (resolve, reject) {
            const tx = db.transaction('stories', 'readwrite');
            const store = tx.objectStore('stories');
            const current = store.get('studio');
            let collision = false;
            current.onsuccess = function () {
                if ((current.result?.revision ?? 0) !== revision) {
                    collision = true;
                    tx.abort();
                } else {
                    store.put({revision: revision + 1, file: file}, 'studio');
                }
            };
            tx.oncomplete = function () {resolve(revision + 1);};
            tx.onabort = function () {reject(collision ? new Error('Another tab saved this story. Download your copy before reloading.') : tx.error);};
        });
    } finally {
        db.close();
    }
}
