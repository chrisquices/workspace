import { getPreparedPainting } from "#headless/partigen/painting.js";
import type { PaintPlan, PaintResolution, PartigenRaster } from "#headless/partigen/types.js";

type PaintingWorkerRequest = { plan: PaintPlan, source?: PartigenRaster, resolution: PaintResolution };

self.onmessage = function (event: MessageEvent<PaintingWorkerRequest>) {
    try {
        const { plan: plan, source: source, resolution: resolution } = event.data;
        const data = getPreparedPainting(
            plan,
            source,
            undefined,
            resolution,
            function (pass, count) {
                self.postMessage({
                    pass: pass,
                    count: count,
                });
            },
        );
        const buffers: ArrayBuffer[] = [data.undercoat.buffer];

        if (data.reference) {
            buffers.push(data.reference.pixels.buffer);
        }

        for (const pass of data.passes) buffers.push(pass.pixels.buffer, pass.order.buffer as ArrayBuffer);

        self.postMessage({
            painting: data,
        }, {
            transfer: buffers,
        });
    } catch (error) {
        self.postMessage({
            error: error instanceof Error ? error.message : "Could not prepare the painting.",
        });
    }
};
