import type {PaintingClip, PaintResolution, PartigenRaster} from 'workspace-packages/ui-engines/partigen';
import {getStoryClip, type PaintStory} from 'workspace-packages/ui-engines/partigen/story';

export type FilmSource = Omit<PaintingClip, 'read'> & {
    read: (time: number) => Readonly<PartigenRaster> | Promise<Readonly<PartigenRaster>>;
};

export type StoryPlayer = FilmSource & {ownsFrames: boolean; close: () => void};

export async function openStoryPlayer(story: PaintStory, references: Map<string, PartigenRaster>, resolution: PaintResolution,
    signal: AbortSignal): Promise<StoryPlayer> {
    signal.throwIfAborted();

    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
        return {...getStoryClip(story, references, resolution, document), ownsFrames: false, close: function () {}};
    }

    const worker = new Worker(new URL('./story.worker.ts', import.meta.url), {type: 'module'});
    type Reply = {id: number; error?: string; pixels: Uint8ClampedArray<ArrayBuffer>; width: number; height: number; durationMs: number; title: string};
    const pending = new Map<number, {resolve: (value: Reply) => void; reject: (error: Error) => void}>();
    let sequence = 0;
    let closed = false;

    function close(reason = new DOMException('Story player closed.', 'AbortError')): void {
        if (closed) return;
        closed = true;
        worker.terminate();
        signal.removeEventListener('abort', cancel);
        for (const request of pending.values()) request.reject(reason);
        pending.clear();
    }
    function cancel(): void {close();}
    worker.onerror = function (event) {close(new DOMException(event.message || 'Story worker failed.'));};
    worker.onmessageerror = function () {close(new DOMException('The story worker returned an unreadable frame.'));};
    worker.onmessage = function (event: MessageEvent<Reply>) {
        const reply = event.data;
        const request = pending.get(reply.id);
        if (!request) return;
        pending.delete(reply.id);

        if (reply.error) request.reject(new Error(reply.error));
        else request.resolve(reply);
    };
    signal.addEventListener('abort', cancel, {once: true});

    function call(data: Record<string, unknown>): Promise<Reply> {
        return new Promise(function (resolve, reject) {
            if (closed) {
                reject(new DOMException('Story player closed.', 'AbortError'));
                return;
            }

            const id = ++sequence;
            pending.set(id, {resolve: resolve, reject: reject});
            try {
                worker.postMessage({...data, id: id});
            } catch (cause) {
                pending.delete(id);
                reject(cause);
            }
        });
    }

    try {
        const meta = await call({story: story, references: references, resolution: resolution});
        return {width: meta.width, height: meta.height, durationMs: meta.durationMs, title: meta.title, ownsFrames: true, close: cancel,
            read: async function (time) {
                const reply = await call({time: time});
                return {width: meta.width, height: meta.height, pixels: reply.pixels};
            }};
    } catch (cause) {
        close();
        throw cause;
    }
}
