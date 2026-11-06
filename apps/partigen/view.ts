import {onBeforeUnmount, ref, type ShallowRef} from 'vue';
import type {PartigenEngine} from 'workspace-packages/ui-engines/partigen';
import {getPaintPlacement} from 'workspace-packages/ui-engines/partigen/painting';

export function usePaintView(engine: ShallowRef<PartigenEngine | null>) {
    const pan = ref(false);
    let drag: {host: HTMLElement; id: number; x: number; y: number; fx: number; fy: number; sx: number; sy: number} | null = null;

    function start(event: PointerEvent): void {
        if ((!pan.value && !event.altKey && event.button !== 1) || !event.isPrimary || (event.button !== 0 && event.button !== 1)) {
            return;
        }

        const state = engine.value?.getState();
        const paint = state?.painting;
        if (!paint || !state) return;
        const placement = getPaintPlacement(state.width, state.height, paint);
        const sx = paint.width * placement.scale, sy = paint.height * placement.scale;
        const host = event.currentTarget as HTMLElement;
        host.setPointerCapture(event.pointerId);
        drag = {host: host, id: event.pointerId, x: event.clientX, y: event.clientY, sx: sx, sy: sy,
            fx: (state.width / 2 - placement.left) / sx * 100, fy: (state.height / 2 - placement.top) / sy * 100};
        event.stopPropagation();
        event.preventDefault();
    }

    function move(event: PointerEvent): void {
        if (!drag || drag.id !== event.pointerId) return;
        const view = engine.value?.getState().painting?.view;
        if (!view) return;
        event.stopPropagation();
        event.preventDefault();
        engine.value?.setPaintView({zoom: view.zoom,
            x: Math.max(0, Math.min(100, drag.fx - (event.clientX - drag.x) * 100 / drag.sx)),
            y: Math.max(0, Math.min(100, drag.fy - (event.clientY - drag.y) * 100 / drag.sy))});
    }

    function clear(): void {
        if (drag && drag.host.hasPointerCapture(drag.id)) {
            drag.host.releasePointerCapture(drag.id);
        }

        drag = null;
    }

    function end(event: PointerEvent): void {
        if (!drag || drag.id !== event.pointerId) return;
        event.stopPropagation();
        clear();
    }

    function setZoom(zoom: number): void {
        const view = engine.value?.getState().painting?.view;

        if (view) {
            engine.value?.setPaintView({x: zoom === 1 ? 50 : view.x, y: zoom === 1 ? 50 : view.y, zoom: zoom});
        }
    }

    onBeforeUnmount(clear);
    return {pan: pan, start: start, move: move, end: end, setZoom: setZoom};
}
