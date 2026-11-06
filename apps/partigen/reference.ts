import type {PaintPlan, PartigenRaster} from 'workspace-packages/ui-engines/partigen';
import {getReferenceSize} from 'workspace-packages/ui-engines/partigen/paint-plan';

export async function readReference(url: string): Promise<PartigenRaster> {
    const image = new Image();
    image.src = url;
    await image.decode();
    const [width, height] = getReferenceSize(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', {willReadFrequently: true});

    if (!context) {
        throw new Error(`A 2D canvas is required to read a reference.`);
    }

    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);

    return {width: width, height: height, pixels: context.getImageData(0, 0, width, height).data};
}

export function getReferencePlan(title: string, reference: PartigenRaster): PaintPlan {
    return {schema: 'partigen-paint/1', fit: 'contain', title: title.slice(0, 96) || 'Untitled study',
        size: [Math.max(32, reference.width), Math.max(32, reference.height)], paper: '#f7f4ed', seed: 4711,
        passes: [
            {label: 'Find the contours', durationMs: 3000, reference: 'sketch', angle: -12},
            {label: 'Set the wash', durationMs: 2900, reference: 'wash', angle: 15, flow: {style: 'pour', distance: 20, flightMs: 540}},
            {label: 'Build the pigment', durationMs: 3400, reference: 'pigment', angle: 162, flow: {style: 'curl', distance: 18, flightMs: 600}},
            {label: 'Place the fine marks', durationMs: 3300, reference: 'detail', angle: -8},
        ]};
}

export function prepareReference(source: PartigenRaster, fill: boolean, mask: PartigenRaster | undefined,
    signal: AbortSignal, onProgress: (fraction: number) => void): Promise<PartigenRaster> {
    signal.throwIfAborted();
    const worker = new Worker(new URL('./enhance.worker.ts', import.meta.url), {type: 'module'});

    return new Promise(function (resolve, reject) {
        function cleanup(): void {
            signal.removeEventListener('abort', cancel);
            worker.terminate();
        }

        function cancel(): void {
            cleanup();
            reject(new DOMException('Reference preparation cancelled.', 'AbortError'));
        }

        worker.onmessage = function (event) {
            const data = event.data;

            if (typeof data.progress === 'number') {
                onProgress(data.progress);
                return;
            }

            cleanup();

            if (data.result) resolve(data.result);
            else reject(new Error(data.error || 'Reference preparation failed.'));
        };

        worker.onerror = function (event) {
            cleanup();
            reject(new Error(event.message || 'The enhancement worker could not start.'));
        };

        signal.addEventListener('abort', cancel, {once: true});
        worker.postMessage({source: source, fill: fill, mask: mask});
    });
}
