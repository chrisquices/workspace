import {callConsumer, createNotifier, createErrorReporter} from 'workspace-packages/ui-engines/shared/core';
import {createReactiveConfig} from 'workspace-packages/ui-engines/shared/reactive-config';
import type {ConfigUpdate} from 'workspace-packages/ui-engines/shared/types';
import type {DroppableReactiveConfig, DroppablePoint, DroppableState, DroppableOptions, DroppableEngine} from 'workspace-packages/ui-engines/droppable/types';

export type {DroppableReactiveConfig, DroppablePoint, DroppableState, DroppableError, DroppableConfig, DroppableOptions, DroppableEngine} from 'workspace-packages/ui-engines/droppable/types';

export function createDroppable<TPayload = unknown, TTarget = unknown>(options: DroppableOptions<TPayload, TTarget>): DroppableEngine<TPayload, TTarget> {

    // region ----- Configuration ------------------------------------------------------------------------------------------
    validateOptions();

    const {element: container, config: config} = options;
    const {
        getPayload: getPayload = function () {return null;},
        canDrop: canDrop = function () {return true;},
        dragThreshold: dragThreshold = 4,
        onDrop: onDrop,
        onChange: onChange,
        onError: onError,
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createDroppable: 'options' must be an object.`);
        }

        if (!options.element || typeof options.element.getBoundingClientRect !== "function" || !("ownerDocument" in options.element)) {
            throw new TypeError(`createDroppable: 'element' must be a DOM element.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createDroppable: 'config' must be an options object.`);
        }
    }

    function validateConfig(update?: ConfigUpdate<keyof DroppableReactiveConfig<TPayload, TTarget>>) {
        if (update) {
            if (destroyed) return false;
            const values = {...configValues, [update.key]: update.value};

            if (typeof values.getPayload !== 'function') {
                throw new TypeError(`getPayload must be a function.`);
            }
    
            if (typeof values.canDrop !== 'function') {
                throw new TypeError(`canDrop must be a function.`);
            }
    
            if (typeof values.dragThreshold !== 'number' || !Number.isFinite(values.dragThreshold) || values.dragThreshold < 0) {
                throw new TypeError(`dragThreshold must be a non-negative number.`);
            }
    
            if (values.onDrop !== undefined && typeof values.onDrop !== 'function') {
                throw new TypeError(`onDrop must be a function when provided.`);
            }
    
            if (values.onChange !== undefined && typeof values.onChange !== 'function') {
                throw new TypeError(`onChange must be a function when provided.`);
            }
    
            if (values.onError !== undefined && typeof values.onError !== 'function') {
                throw new TypeError(`onError must be a function when provided.`);
            }

            return !destroyed;
        }

        if (typeof getPayload !== 'function') {
            throw new TypeError(`getPayload must be a function.`);
        }

        if (typeof canDrop !== 'function') {
            throw new TypeError(`canDrop must be a function.`);
        }

        if (typeof dragThreshold !== 'number' || !Number.isFinite(dragThreshold) || dragThreshold < 0) {
            throw new TypeError(`dragThreshold must be a non-negative number.`);
        }

        if (onDrop !== undefined && typeof onDrop !== 'function') {
            throw new TypeError(`onDrop must be a function when provided.`);
        }

        if (onChange !== undefined && typeof onChange !== 'function') {
            throw new TypeError(`onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== 'function') {
            throw new TypeError(`onError must be a function when provided.`);
        }

    }

    // endregion

    // region ----- Init ---------------------------------------------------------------------------------------------------
    const configValues: DroppableReactiveConfig<TPayload, TTarget> = {
        getPayload: getPayload,
        canDrop: canDrop,
        dragThreshold: dragThreshold,
        onDrop: onDrop,
        onChange: onChange,
        onError: onError,
    };
    let destroyed = false; // late pointer events must not still fire callbacks after teardown

    function init() {

        // Wire up subscribers and listeners first, so nothing that follows goes unheard
        subscribe(function (state) {
            if (configValues.onChange) {
                callConsumer(configValues.onChange, state);
            }
        });

        registerAllEventListeners();

        // Emit the initial (idle) state so the consumer can render from the first frame
        notify();
    }

    // endregion

    // region ----- Event Listeners ----------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = []; // teardown functions, collected so everything can be undone at once

    function registerEventListener<K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) {
        target.addEventListener(type, handler as EventListener, options);

        cleanups.push(function () {
            target.removeEventListener(type, handler as EventListener, options); // detach the exact listener that was registered
        });
    }

    function registerAllEventListeners() {

        // Capture-phase pointerdown so we still hear cell presses that stopPropagation to suppress the marquee.
        registerEventListener(container, "pointerdown", handlePointerDown, {capture: true});
        registerEventListener(container, "pointermove", handlePointerMove);
        registerEventListener(container, "pointerup", handlePointerUp);
        registerEventListener(container, "pointercancel", handlePointerCancel);
    }

    // endregion

    // region ----- State --------------------------------------------------------------------------------------------------
    let dragging = false;

 // true once a press has moved past the threshold
    let payload: TPayload | null = null;

 // the opaque thing being dragged (from getPayload), or null
    let point: DroppablePoint | null = null;

 // {x, y} current pointer in client coords, for the ghost
    let origin: {x: number; y: number} | null = null;

 // {x, y} where the drag started, in client coords
    let activeTarget: TTarget | null = null;

 // the zone data currently under the pointer, or null
    let canDropHere = false;

 // whether activeTarget accepts the payload (the canDrop result)

    const notifier = createNotifier(getState);

    const subscriptions = new WeakMap<(state: DroppableState<TPayload, TTarget>) => void, (state: DroppableState<TPayload, TTarget>) => void>();

    function subscribe(listener: (state: DroppableState<TPayload, TTarget>) => void) {
        if (typeof listener !== "function") {
            throw new TypeError(`createNotifier: 'listener' must be a function.`);
        }

        if (destroyed) return function unsubscribe() {};

        let wrapped = subscriptions.get(listener);

        if (!wrapped) {
            function callListener(state: DroppableState<TPayload, TTarget>) {
                listener({
                    ...state,
                    point: state.point ? {...state.point} : null,
                    origin: state.origin ? {...state.origin} : null
                });
            }

            wrapped = callListener;
            subscriptions.set(listener, wrapped);
        }

        // Stable wrappers retain the notifier's duplicate subscription and unsubscribe behavior.
        return notifier.subscribe(wrapped);
    }

    function notify() {
        if (destroyed) return;
        configuration.sync();
        if (!destroyed) notifier.notify();
    }

    function getState(): DroppableState<TPayload, TTarget> {
        return {
            dragging: dragging,
            payload: payload,
            point: point ? {...point} : null,
            origin: origin ? {...origin} : null,
            activeTarget: activeTarget,
            canDropHere: canDropHere
        };
    }

    // endregion

    // region ----- Reactive Configuration ---------------------------------------------------------------------------------
    const configuration = createReactiveConfig<DroppableReactiveConfig<TPayload, TTarget>>({
        values: configValues,
        validate: validateConfig,
        canApply: function () {return !destroyed;},
        apply: {
            canDrop: function (value) {
                const previous = configValues.canDrop;
                const previousPayload = payload;
                const previousTarget = activeTarget;
                const pointer = activePointerId;
                const next = dragging && activeTarget !== null && Boolean(value(payload!, activeTarget));

                if (destroyed || configValues.canDrop !== previous || payload !== previousPayload || activeTarget !== previousTarget || activePointerId !== pointer) {
                    return;
                }

                configValues.canDrop = value;
                if (canDropHere !== next) {canDropHere = next; notify();}
            },
            onDrop: function (value) {configValues.onDrop = value;},
            onChange: function (value) {configValues.onChange = value;},
            onError: function (value) {configValues.onError = value; reportError = createErrorReporter(value);},
        },
        blocked: {dragThreshold: function () {return activePointerId !== null;}},
        notify: function () {configuration.sync();},
        reportFailure: function (update, error) {if (!destroyed) {
            reportError('config-update-failed', 'A droppable setting could not be updated.', {key: update.key, error: error});
        }},
        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    // endregion

    // region ----- Error Handling -----------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    // endregion

    // region ----- Targets ------------------------------------------------------------------------------------------------
    const targets = new Map<HTMLElement, TTarget>(); // registered drop zones, element → opaque data

    // Register a drop zone. Returns an unregister function (like subscribe). The data rides in getState() + onDrop.
    function registerTarget(element: HTMLElement, data: TTarget): () => void {
        if (destroyed) {
            return function removeTargetRegistration() {};
        }

        if (!element || typeof element.getBoundingClientRect !== "function") {
            throw new TypeError(`registerTarget: 'element' must be a DOM element.`);
        }

        targets.set(element, data);

        return function removeTargetRegistration() {
            targets.delete(element);
        };
    }

    // endregion

    // region ----- Hit-Testing --------------------------------------------------------------------------------------------
    // The drop zone under a point — the smallest-area match, so nested zones resolve to the innermost. Null if none.
    function findTargetAtPoint(clientX: number, clientY: number) {
        let bestEntry = null;
        let bestArea = Infinity;
        for (const [element, data] of targets) {
            const rect = element.getBoundingClientRect();
            const inside = clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
            if (!inside) continue;

            const area = rect.width * rect.height;

            if (area < bestArea) {
                bestArea = area;
                bestEntry = {element: element, data: data};
            }
        }

        return bestEntry;
    }

    // endregion

    // region ----- Drag Gesture -------------------------------------------------------------------------------------------
    let activePointerId: number | null = null; // the pointer we're tracking through the gesture
    let pressStartX = 0; // where the press began (client coords), for the threshold check
    let pressStartY = 0;
    let pressPayload: (TPayload & {}) | null = null; // payload resolved at pointerdown, held until the drag actually starts
    let pressed = false; // armed by a payload-bearing pointerdown, but not yet past the threshold

    // A payload-bearing press arms the gesture; empty space returns null so selection's marquee can handle it instead.
    function handlePointerDown(event: PointerEvent) {
        if (destroyed || pressed || dragging) return;

        const resolved = configValues.getPayload(event);
        if (resolved === null || resolved === undefined) return;

        pressed = true;
        activePointerId = event.pointerId;
        pressStartX = event.clientX;
        pressStartY = event.clientY;
        pressPayload = resolved;
    }

    function handlePointerMove(event: PointerEvent) {
        if (destroyed || event.pointerId !== activePointerId) {
            return;
        }

        let changed = false;

        // Below the threshold it's still just a press — leave a plain click alone.
        if (!dragging) {
            const movedX = event.clientX - pressStartX;
            const movedY = event.clientY - pressStartY;

            if (movedX * movedX + movedY * movedY < configValues.dragThreshold * configValues.dragThreshold) {
                return;
            }

            startDrag();
            changed = true;
        }

        if (!point || point.x !== event.clientX || point.y !== event.clientY) {
            point = {x: event.clientX, y: event.clientY};
            changed = true;
        }

        // Recompute the zone under the pointer and whether it accepts the payload.
        const entry = findTargetAtPoint(event.clientX, event.clientY);
        const nextTarget = entry ? entry.data : null;

        if (!Object.is(activeTarget, nextTarget)) {
            activeTarget = nextTarget;
            changed = true;
        }

        const nextCanDropHere = entry !== null && Boolean(configValues.canDrop(payload!, entry.data));

        if (canDropHere !== nextCanDropHere) {
            canDropHere = nextCanDropHere;
            changed = true;
        }

        if (changed) notify();
    }

    function handlePointerUp(event: PointerEvent) {
        if (destroyed || event.pointerId !== activePointerId) {
            return;
        }

        const droppedPayload = payload;
        const droppedTarget = activeTarget;
        const accepted = dragging && droppedTarget !== null && canDropHere;
        const changed = dragging;

        resetDrag();
        if (changed) notify();
        configuration.sync();

        // Fire the action callback in isolation, after state has already settled back to idle.
        if (!destroyed && accepted && configValues.onDrop) {
            callConsumer(configValues.onDrop.bind(undefined, droppedPayload!), droppedTarget!);
        }
    }

    function handlePointerCancel(event: PointerEvent) {
        if (destroyed || event.pointerId !== activePointerId) {
            return;
        }

        const changed = dragging;
        resetDrag();
        if (changed) notify();
        configuration.sync();
    }

    // Cross the threshold: promote the press into a live drag and capture the pointer so moves keep coming.
    function startDrag() {
        pressed = false;
        dragging = true;
        payload = pressPayload;
        origin = {x: pressStartX, y: pressStartY};

        if (container.setPointerCapture) {
            container.setPointerCapture(activePointerId!);
        }
    }

    // Release the pointer and wipe every drag field back to idle.
    function resetDrag() {
        if (activePointerId !== null && container.hasPointerCapture && container.hasPointerCapture(activePointerId)) {
            container.releasePointerCapture(activePointerId);
        }

        pressed = false;
        dragging = false;
        payload = null;
        point = null;
        origin = null;
        activeTarget = null;
        canDropHere = false;
        pressPayload = null;
        activePointerId = null;
        pressStartX = 0;
        pressStartY = 0;
    }

    // endregion

    // region ----- Destroy ------------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true; // make future work and future destroy calls harmless
        resetDrag();

        cleanups.forEach(function (cleanup) {
            cleanup();
        });

        cleanups.length = 0; // release references to the cleanup functions and their event targets
        notifier.destroy();
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        registerTarget: registerTarget,
        destroy: destroy
    };
}
