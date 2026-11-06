import * as tf from '@tensorflow/tfjs';
import {setThreadsCount, setWasmPaths} from '@tensorflow/tfjs-backend-wasm';
import basic from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url';
import simd from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url';
import threaded from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-threaded-simd.wasm?url';
import modelUrl from '#partigen-model/model.json?url';
import weightsUrl from '#partigen-model/group1-shard1of1.bin?url';
import {enhanceReference, fillReference} from '#partigen/preparation';
import type {PartigenRaster} from 'workspace-packages/ui-engines/partigen';

tf.env().set('WASM_HAS_MULTITHREAD_SUPPORT', false);
setThreadsCount(1);
setWasmPaths({
    'tfjs-backend-wasm.wasm': new URL(basic, self.location.href).href,
    'tfjs-backend-wasm-simd.wasm': new URL(simd, self.location.href).href,
    'tfjs-backend-wasm-threaded-simd.wasm': new URL(threaded, self.location.href).href,
}, true);

self.onmessage = async function (event: MessageEvent<{source: PartigenRaster; mask?: PartigenRaster; fill: boolean}>) {
    let model: tf.LayersModel | undefined;

    try {
        const {source, mask, fill} = event.data;
        const input = fill ? fillReference(source, mask) : source;

        if (!await tf.setBackend('wasm')) {
            throw new Error('WebAssembly enhancement could not start on this device.');
        }

        await tf.ready();
        const [json, weights] = await Promise.all([fetch(modelUrl), fetch(weightsUrl)]);

        if (!json.ok || !weights.ok) {
            throw new Error('The local enhancement model could not load.');
        }

        const manifest = await json.json();
        model = await tf.loadLayersModel(tf.io.fromMemory({modelTopology: manifest.modelTopology,
            weightSpecs: manifest.weightsManifest[0].weights, weightData: await weights.arrayBuffer()}));
        const result = await enhanceReference(input, model, function (progress) { self.postMessage({progress: progress}); });
        self.postMessage({result: result}, {transfer: [result.pixels.buffer]});
    } catch (cause) {
        self.postMessage({error: cause instanceof Error ? cause.message : 'Reference enhancement failed.'});
    } finally {
        model?.dispose();
    }
};
