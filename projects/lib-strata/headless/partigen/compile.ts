import { getPreparedPainting } from "#headless/partigen/painting.js";
import type { PaintLoadOptions, PaintPlan, PaintResolution, PartigenRaster, PreparedPainting } from "#headless/partigen/types.js";

type PaintingWorkerResponse = { pass?: number, count: number, error?: string, painting: PreparedPainting };

export function loadPreparedPainting(plan: PaintPlan, reference: PartigenRaster | undefined, document: Document, resolution: PaintResolution,
    signal: AbortSignal, onProgress?: PaintLoadOptions["onProgress"]): Promise<PreparedPainting> {
    signal.throwIfAborted();

    if (typeof Worker === "undefined" || (typeof OffscreenCanvas === "undefined" && plan.passes.some(function (pass) { return pass.paths; }))) {
        return Promise.resolve(getPreparedPainting(plan, reference, document, resolution, onProgress));
    }

    return new Promise(function (resolve, reject) {
        const worker = new Worker(new URL("./compile.worker.js", import.meta.url), {
            type: "module",
        });
        const cancellation = AbortSignal.any([signal]);

        function clear(): void {
            worker.terminate();

            cancellation.onabort = null;
        }

        function handleAbort(): void {
            clear();
            reject(signal.reason);
        }

        worker.onmessage = function (event: MessageEvent<PaintingWorkerResponse>) {
            const message = event.data;

            if (message.pass !== undefined) {
                try {
                    onProgress?.(message.pass, message.count);
                } catch (cause) {
                    clear();
                    reject(cause);
                }
                return;
            }

            clear();

            if (message.error) {
                reject(new Error(`${message.error.replace(/[.!?]+$/, "")}.`));
            } else {
                resolve(message.painting);
            }
        };
        worker.onerror = function (event) {
            clear();
            reject(new Error(`${(event.message || "The paint compiler worker failed").replace(/[.!?]+$/, "")}.`));
        };
        worker.onmessageerror = function () {
            clear();
            reject(new Error(`The compiled painting could not be transferred.`));
        };
        cancellation.onabort = handleAbort;
        try {
            worker.postMessage({
                plan: plan,
                source: reference,
                resolution: resolution,
            });
        } catch (cause) {
            clear();
            reject(cause);
        }
    });
}
