import {onBeforeUnmount, onMounted, ref, type ShallowRef} from 'vue';
import type {PartigenEngine} from 'workspace-packages/ui-engines/partigen';

export function useLiveTake(engine: ShallowRef<PartigenEngine | null>) {
    const recording = ref(false);
    const finishing = ref(false);
    const elapsed = ref(0);
    const error = ref('');
    const result = ref<{url: string; name: string} | null>(null);
    let recorder: MediaRecorder | null = null;
    let stream: MediaStream | null = null;
    let timer = 0;
    let began = 0;
    let previous = 0;
    let alive = true;

    function stopTracks(): void {
        window.clearInterval(timer);
        for (const track of stream?.getTracks() ?? []) track.stop();
        stream = null;
    }

    function stop(): void {
        if (!recorder || recorder.state === 'inactive') return;
        finishing.value = true;
        recorder.stop();
    }

    function syncVisibility(): void {
        if (!recorder || finishing.value) return;

        if (document.hidden && recorder.state === 'recording') {
            previous += performance.now() - began;
            recorder.pause();
        } else if (!document.hidden && recorder.state === 'paused') {
            began = performance.now();
            recorder.resume();
        }
    }

    function start(): void {
        if (recorder) return;
        error.value = '';
        try {
            if (typeof MediaRecorder === 'undefined') {
                throw new Error('This browser cannot record a live canvas take.');
            }

            stream = engine.value?.getSceneStream(30) ?? null;

            if (!stream) {
                throw new Error('The stage is unavailable for live recording.');
            }

            const title = engine.value?.getState().painting?.title ?? 'Partigen';
            const mime = ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/mp4'].find(function (type) {
                return MediaRecorder.isTypeSupported(type);
            });
            const session = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: 12000000});
            const chunks: Blob[] = [];
            let size = 0;
            let failed = false;
            session.ondataavailable = function (event) {
                if (!event.data.size) return;
                chunks.push(event.data);
                size += event.data.size;

                if (size >= 256 * 1024 * 1024 && session.state !== 'inactive') {
                    stop();
                }
            };
            session.onerror = function () {
                failed = true;
                error.value = 'The browser could not finish recording the stage.';
                stop();
            };
            session.onstop = function () {
                stopTracks();
                recorder = null;
                recording.value = finishing.value = false;
                if (!alive || failed) return;

                if (!chunks.length) {
                    error.value = 'The recording contained no frames.';
                    return;
                }

                const blob = new Blob(chunks, {type: session.mimeType || chunks[0].type});
                if (result.value) URL.revokeObjectURL(result.value.url);
                const extension = blob.type.includes('mp4') ? '.mp4' : '.webm';
                result.value = {url: URL.createObjectURL(blob), name: title.replace(/[^\p{L}\p{N}._-]+/gu, '-') + '-take' + extension};
            };
            recorder = session;
            session.start(1000);
            previous = elapsed.value = 0;
            began = performance.now();
            recording.value = true;
            timer = window.setInterval(function () {
                elapsed.value = previous + (session.state === 'recording' ? performance.now() - began : 0);
            }, 250);
        } catch (cause) {
            recorder = null;
            stopTracks();
            error.value = cause instanceof Error ? cause.message : 'Recording could not start.';
        }
    }

    onMounted(function () {document.addEventListener('visibilitychange', syncVisibility);});
    onBeforeUnmount(function () {
        alive = false;
        document.removeEventListener('visibilitychange', syncVisibility);
        stop();
        stopTracks();
        if (result.value) URL.revokeObjectURL(result.value.url);
    });
    return {start: start, stop: stop, recording: recording, finishing: finishing, elapsed: elapsed, error: error, result: result};
}
