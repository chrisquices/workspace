import {onBeforeUnmount, ref, type ShallowRef} from 'vue';
import type {PartigenEngine} from 'workspace-packages/ui-engines/partigen';
import {getPaintFilm, getPaintStill} from '#partigen/film';

export function usePaintExport(engine: ShallowRef<PartigenEngine | null>) {
    const progress = ref<number | null>(null);
    const error = ref('');
    const result = ref<{url: string; name: string} | null>(null);
    let controller: AbortController | null = null;

    async function save(kind: 'frame' | 'layer' | 'painting'): Promise<void> {
        if (!engine.value || controller) return;
        const state = engine.value.getState().painting;
        if (!state) return;
        const job = new AbortController();
        controller = job;
        progress.value = 0;
        error.value = '';
        try {
            let blob: Blob;
            let title = state.title;

            if (kind === 'frame') {
                const frame = engine.value.readPaintingFrame();
                if (!frame) return;
                blob = await getPaintStill(frame);
                title += '-' + Math.round(state.elapsedMs) + 'ms';
            } else {
                const clip = engine.value.createPaintingClip();
                if (!clip) return;
                const layer = kind === 'layer' ? state.layers[state.pass - 1] : undefined;
                if (layer) title += '-' + layer.label;
                blob = await getPaintFilm(clip, layer?.startMs ?? 0, layer?.endMs ?? clip.durationMs, job.signal, function (fraction) {
                    if (controller === job) {
                        progress.value = Math.round(fraction * 100);
                    }
                });
            }

            if (job.signal.aborted) return;
            if (result.value) URL.revokeObjectURL(result.value.url);
            const name = title.replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 120) || 'Partigen';
            result.value = {url: URL.createObjectURL(blob), name: name + (kind === 'frame' ? '.png' : '.webm')};
        } catch (cause) {
            if (!job.signal.aborted) {
                error.value = cause instanceof Error ? cause.message : 'Export could not finish.';
            }
        } finally {
            if (controller === job) {
                progress.value = null;
                controller = null;
            }
        }
    }

    function cancel(): void {
        controller?.abort();
    }

    onBeforeUnmount(function () {
        cancel();
        if (result.value) URL.revokeObjectURL(result.value.url);
    });

    return {save: save, cancel: cancel, progress: progress, error: error, result: result};
}
