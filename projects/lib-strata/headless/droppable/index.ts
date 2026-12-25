import { callConsumer, createNotifier, createErrorReporter, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { DroppableReactiveConfig } from "#headless/droppable/types.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { DroppableTargetBinding, DroppableConfigFields, DroppablePoint, DroppableState, DroppableOptions, DroppableEngine } from "#headless/droppable/types.js";

export type { DroppableTargetBinding, DroppableConfigSnapshot, DroppableReactiveConfig, DroppablePoint, DroppableState, DroppableError, DroppableConfig, DroppableOptions, DroppableEngine } from "#headless/droppable/types.js";

export function createDroppable<TPayload = unknown, TTarget = unknown>(options: DroppableOptions<TPayload, TTarget>): DroppableEngine<TPayload, TTarget> {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: container, config: config } = options;
    const {
        getPayload: getPayload = function () { return null; },
        canDrop: canDrop = function () { return true; },
        drag: {
            threshold: dragThreshold = 4,
            suppressClick: suppressClick = false,
            autoScroll: autoScroll = false,
        } = {},
        events: {
            onDrop: onDrop,
            onChange: onChange,
            onError: onError,
        } = {},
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

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof DroppableConfigFields<TPayload, TTarget>>) {
        if (update) {
            if (destroyed) return false;

            const values = Object.assign({
                onDrop: configValues.onDrop,
                onChange: configValues.onChange,
                onError: configValues.onError,
                getPayload: configValues.getPayload,
                canDrop: configValues.canDrop,
                dragThreshold: configValues.dragThreshold,
                suppressClick: configValues.suppressClick,
                autoScroll: configValues.autoScroll,
            }, update.values as Partial<DroppableConfigFields<TPayload, TTarget>>, {
                [update.key]: update.value,
            });

            if (typeof values.getPayload !== "function") {
                throw new TypeError(`getPayload must be a function.`);
            }

            if (typeof values.canDrop !== "function") {
                throw new TypeError(`canDrop must be a function.`);
            }

            if (typeof values.suppressClick !== "boolean") {
                throw new TypeError(`drag.suppressClick must be a boolean.`);
            }

            if (typeof values.autoScroll !== "boolean") {
                throw new TypeError(`drag.autoScroll must be a boolean.`);
            }

            if (typeof values.dragThreshold !== "number" || !Number.isFinite(values.dragThreshold) || values.dragThreshold < 0) {
                throw new TypeError(`drag.threshold must be a non-negative number.`);
            }

            if (values.onDrop !== undefined && typeof values.onDrop !== "function") {
                throw new TypeError(`events.onDrop must be a function when provided.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            return !destroyed;
        }

        if (typeof getPayload !== "function") {
            throw new TypeError(`getPayload must be a function.`);
        }

        if (typeof canDrop !== "function") {
            throw new TypeError(`canDrop must be a function.`);
        }

        if (typeof suppressClick !== "boolean") {
            throw new TypeError(`drag.suppressClick must be a boolean.`);
        }

        if (typeof autoScroll !== "boolean") {
            throw new TypeError(`drag.autoScroll must be a boolean.`);
        }

        if (typeof dragThreshold !== "number" || !Number.isFinite(dragThreshold) || dragThreshold < 0) {
            throw new TypeError(`drag.threshold must be a non-negative number.`);
        }

        if (onDrop !== undefined && typeof onDrop !== "function") {
            throw new TypeError(`events.onDrop must be a function when provided.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }

    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const configValues: DroppableConfigFields<TPayload, TTarget> = {
        getPayload: getPayload,
        canDrop: canDrop,
        dragThreshold: dragThreshold,
        suppressClick: suppressClick,
        autoScroll: autoScroll,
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

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = []; // teardown functions, collected so everything can be undone at once

    function registerEventListener<K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) {
        target.addEventListener(type, handler as EventListener, options);

        cleanups.push(function () {
            target.removeEventListener(type, handler as EventListener, options); // detach the exact listener that was registered
        });
    }

    function registerAllEventListeners() {

        // Capture-phase pointerdown so we still hear cell presses that stopPropagation to suppress the marquee.
        registerEventListener(container, "pointerdown", handlePointerDown, {
            capture: true,
        });
        registerEventListener(container, "pointermove", handlePointerMove);
        registerEventListener(container, "pointerup", handlePointerUp);
        registerEventListener(container, "pointercancel", handlePointerCancel);
        registerEventListener(
            container,
            "lostpointercapture",
            function (event) {
                if (event.target === container) {
                    handlePointerCancel(event);
                }
            },
        );

        if (container.ownerDocument.defaultView) {

            // Cancel the drag when the window loses focus.
            registerEventListener(container.ownerDocument.defaultView, "blur", clearDrag);
        }

        // Suppress the click generated by a completed drag.
        registerEventListener(
            container,
            "click",
            function (event) {
                if (destroyed || !suppressNextClick) return;

                suppressNextClick = false;

                event.preventDefault();
                event.stopImmediatePropagation();
            },
            {
                capture: true,
            },
        );
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    let suppressNextClick = false;
    let dragging = false;

    // true once a press has moved past the threshold
    let payload: TPayload | null = null;

    // the opaque thing being dragged (from getPayload), or null
    let point: DroppablePoint | null = null;

    // {x, y} current pointer in client coords, for the ghost
    let origin: { x: number, y: number } | null = null;

    // {x, y} where the drag started, in client coords
    let activeTarget: TTarget | null = null;

    // the zone data currently under the pointer, or null
    let canDropHere = false;

    // whether activeTarget accepts the payload (the canDrop result)

    const notifier = createNotifier(getState);
    let lastState: DroppableState<TPayload, TTarget> | null = null;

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
                    config: state.config,
                    dragging: state.dragging,
                    payload: state.payload,
                    activeTarget: state.activeTarget,
                    canDropHere: state.canDropHere,
                    point: state.point ? { x: state.point.x, y: state.point.y } : null,
                    origin: state.origin ? { x: state.origin.x, y: state.origin.y } : null,
                });
            }

            wrapped = callListener;

            subscriptions.set(listener, wrapped);
        }

        // Stable wrappers retain the notifier's duplicate subscription and unsubscribe behavior.
        return notifier.subscribe(wrapped);
    }

    function notify() {
        if (configuration.isApplying()) return;
        if (destroyed) return;

        configuration.sync();

        if (destroyed) return;

        const state = getState();
        const previous = lastState;

        if (previous && state.config === previous.config && state.dragging === previous.dragging && state.payload === previous.payload
            && state.activeTarget === previous.activeTarget && state.canDropHere === previous.canDropHere
            && state.point?.x === previous.point?.x && state.point?.y === previous.point?.y
            && state.origin?.x === previous.origin?.x && state.origin?.y === previous.origin?.y) {
            return;
        }

        lastState = state;

        notifier.notify();
    }

    function getState(): DroppableState<TPayload, TTarget> {
        return {
            config: configuration.getSnapshot(),
            dragging: dragging,
            payload: payload,
            point: point ? { x: point.x, y: point.y } : null,
            origin: origin ? { x: origin.x, y: origin.y } : null,
            activeTarget: activeTarget,
            canDropHere: canDropHere,
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<DroppableConfigFields<TPayload, TTarget>, DroppableReactiveConfig<TPayload, TTarget>>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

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

                if (canDropHere !== next) {
                    canDropHere = next;

                    notify();
                }
            },

            onDrop: function (value) { configValues.onDrop = value; },

            onChange: function (value) { configValues.onChange = value; },

            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter(value);
            },
        },
        blocked: {
            dragThreshold: function () { return activePointerId !== null; },
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (!destroyed) {
                reportError("config-update-failed", "A droppable setting could not be updated.", {
                    key: update.key,
                    error: error,
                });
            }
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    // endregion

    // region --- Targets ----------------------------------------------------------------------------------------------
    const targets = new Map<HTMLElement, TTarget>(); // registered drop zones, element → opaque data
    const targetBindings = new Set<() => void>();

    function registerTargets(binding: DroppableTargetBinding<TTarget>): () => void {
        if (destroyed) return function () {};

        if (!binding || typeof binding.selector !== "string" || !binding.selector.trim() || typeof binding.getData !== "function") {
            throw new TypeError(`bindTargets requires a selector and a getData function.`);
        }

        if (binding.attributes !== undefined && (!Array.isArray(binding.attributes) || binding.attributes.some(function (attribute) { return typeof attribute !== "string" || !attribute; }))) {
            throw new TypeError(`bindTargets attributes must be an array of attribute names.`);
        }

        if (binding.activeAttribute !== undefined && (typeof binding.activeAttribute !== "string" || !binding.activeAttribute)) {
            throw new TypeError(`bindTargets activeAttribute must be a nonempty attribute name.`);
        }

        const registrations = new Map<HTMLElement, { data: TTarget, remove: () => void }>();
        let active = true;
        let observer: MutationObserver | null = null;

        let unsubscribe: (() => void) | undefined;

        function setHighlight(value: DroppableState<TPayload, TTarget>): void {
            if (!active || !binding.activeAttribute) return;

            for (const [element, registration] of registrations) {
                element.toggleAttribute(binding.activeAttribute, value.dragging && value.canDropHere && Object.is(registration.data, value.activeTarget));
            }
        }

        function syncTargets(): void {
            if (!active || destroyed) return;

            const next = new Map<HTMLElement, TTarget>();

            for (const element of container.querySelectorAll<HTMLElement>(binding.selector)) {
                const data = binding.getData(element);

                if (!active || destroyed) return;

                if (data !== undefined) {
                    next.set(element, data);
                }
            }

            for (const [element, registration] of registrations) {
                if (next.has(element) && Object.is(next.get(element), registration.data)) {
                    continue;
                }

                registration.remove();
                registrations.delete(element);

                if (binding.activeAttribute) {
                    element.removeAttribute(binding.activeAttribute);
                }
            }

            for (const [element, data] of next) {
                if (!registrations.has(element)) {
                    registrations.set(element, {
                        data: data,
                        remove: registerTarget(element, data),
                    });
                }
            }

            setHighlight(getState());
        }

        function removeTargetListeners(): void {
            if (!active) return;

            active = false;

            observer?.disconnect();
            unsubscribe?.();

            for (const [element, registration] of registrations) {
                registration.remove();

                if (binding.activeAttribute) {
                    element.removeAttribute(binding.activeAttribute);
                }
            }

            registrations.clear();
            targetBindings.delete(removeTargetListeners);
        }

        targetBindings.add(removeTargetListeners);

        try {
            unsubscribe = subscribe(setHighlight);

            syncTargets();

            const Observer = container.ownerDocument.defaultView?.MutationObserver;

            if (active && Observer) {
                observer = new Observer(function () {
                    try {
                        syncTargets();
                    } catch (error) {
                        reportError("target-binding-failed", "Drop targets could not be updated.", {
                            error: error,
                        });
                    }
                });

                // Highlight writes must not retrigger discovery.
                const attributes = binding.attributes?.filter(function (attribute) { return attribute !== binding.activeAttribute; });

                const observed: MutationObserverInit = {
                    childList: true,
                    subtree: true,
                };

                if (attributes?.length) {
                    observed.attributes = true;
                    observed.attributeFilter = attributes;
                }

                observer.observe(container, observed);
            }
        } catch (error) {
            removeTargetListeners();

            throw error;
        }
        return removeTargetListeners;
    }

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

    // region --- Hit-Testing ------------------------------------------------------------------------------------------
    // The drop zone under a point — the smallest-area match, so nested zones resolve to the innermost. Null if none.
    function findTargetAtPoint(clientX: number, clientY: number) {
        const hit = container.ownerDocument.elementFromPoint?.(clientX, clientY);

        if (hit === null) return null;

        let bestEntry = null;
        let bestArea = Infinity;

        for (const [element, data] of targets) {

            // Ignore targets hidden by clipping, overlays, or an outgoing view.
            if (hit && !element.contains(hit)) continue;

            const rect = element.getBoundingClientRect();
            const inside = clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;

            if (!inside) continue;

            const area = rect.width * rect.height;

            if (area < bestArea) {
                bestArea = area;
                bestEntry = {
                    element: element,
                    data: data,
                };
            }
        }

        return bestEntry;
    }

    function syncTarget(): void {
        if (destroyed || !dragging || !point) return;

        const entry = findTargetAtPoint(point.x, point.y);
        const previousPayload = payload;
        const accepted = entry !== null && Boolean(configValues.canDrop(payload!, entry.data));

        if (destroyed || !dragging || payload !== previousPayload) {
            return;
        }

        activeTarget = entry ? entry.data : null;
        canDropHere = accepted;
    }

    // endregion

    // region --- Drag Viewport ----------------------------------------------------------------------------------------
    const browserWindow = container.ownerDocument.defaultView;
    let dragFrame: number | null = null;
    let lastFrameTime: number | null = null;

    function getEdgeSpeed(position: number, start: number, size: number): number {
        if (size <= 0 || position < start || position > start + size) {
            return 0;
        }

        const edge = Math.min(48, size / 2);

        if (position < start + edge) {
            return -600 * (1 - (position - start) / edge);
        }

        if (position > start + size - edge) {
            return 600 * (1 - (start + size - position) / edge);
        }

        return 0;
    }

    function scrollAtPoint(seconds: number): void {
        if (!browserWindow || !point || !seconds) return;

        let element = container.ownerDocument.elementFromPoint(point.x, point.y);

        if (!element || !container.contains(element)) {
            return;
        }

        while (element) {
            const style = browserWindow.getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            let left = 0;
            let top = 0;

            if (/(auto|scroll|overlay)/.test(style.overflowX) && element.scrollWidth > element.clientWidth) {
                left = getEdgeSpeed(point.x, rect.left + element.clientLeft, element.clientWidth) * seconds;
            }

            if (/(auto|scroll|overlay)/.test(style.overflowY) && element.scrollHeight > element.clientHeight) {
                top = getEdgeSpeed(point.y, rect.top + element.clientTop, element.clientHeight) * seconds;
            }

            if (left || top) {
                const previousLeft = element.scrollLeft;
                const previousTop = element.scrollTop;

                element.scrollBy({
                    left: left,
                    top: top,
                    behavior: "instant",
                });

                if (element.scrollLeft !== previousLeft || element.scrollTop !== previousTop) {
                    return;
                }
            }

            if (element === container) break;

            element = element.parentElement;
        }
    }

    function syncDragFrame(time: number): void {
        dragFrame = null;
        if (destroyed || !dragging) return;

        const seconds = lastFrameTime === null ? 0 : Math.min((time - lastFrameTime) / 1000, 0.05);

        lastFrameTime = time;

        try {
            if (configValues.autoScroll) {
                scrollAtPoint(seconds);
            }

            // Scrolling, virtualization, and navigation can change the target without a pointer move.
            syncTarget();
            notify();
        } catch (error) {
            clearDrag();
            reportError("drag-update-failed", "The drag could not be updated.", {
                error: error,
            });
        }

        if (!destroyed && dragging) {
            dragFrame = browserWindow?.requestAnimationFrame?.(syncDragFrame) ?? null;
        }
    }

    // endregion

    // region --- Drag Gesture -----------------------------------------------------------------------------------------
    let activePointerId: number | null = null; // the pointer we're tracking through the gesture
    let pressStartX = 0; // where the press began (client coords), for the threshold check
    let pressStartY = 0;
    let pressPayload: (TPayload & {}) | null = null; // payload resolved at pointerdown, held until the drag actually starts
    let pressed = false; // armed by a payload-bearing pointerdown, but not yet past the threshold

    // A payload-bearing press arms the gesture; empty space returns null so selection's marquee can handle it instead.
    function handlePointerDown(event: PointerEvent) {
        suppressNextClick = false;
        if (destroyed || pressed || dragging) return;

        const resolved = configValues.getPayload(event);

        if (resolved === null || resolved === undefined) {
            return;
        }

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

        // Below the threshold it's still just a press — leave a plain click alone.
        if (!dragging) {
            const movedX = event.clientX - pressStartX;
            const movedY = event.clientY - pressStartY;

            if (movedX * movedX + movedY * movedY < configValues.dragThreshold * configValues.dragThreshold) {
                return;
            }

            startDrag();
        }

        point = {
            x: event.clientX,
            y: event.clientY,
        };

        syncTarget();
        notify();
    }

    function handlePointerUp(event: PointerEvent) {
        if (destroyed || event.pointerId !== activePointerId) {
            return;
        }

        if (dragging) {
            point = {
                x: event.clientX,
                y: event.clientY,
            };

            syncTarget();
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

        clearDrag();
    }

    function clearDrag(): void {
        const changed = dragging;

        resetDrag();

        if (changed) notify();

        configuration.sync();
    }

    // Cross the threshold: promote the press into a live drag and capture the pointer so moves keep coming.
    function startDrag() {
        pressed = false;
        dragging = true;
        suppressNextClick = configValues.suppressClick;
        payload = pressPayload;
        origin = {
            x: pressStartX,
            y: pressStartY,
        };

        if (container.setPointerCapture) {
            container.setPointerCapture(activePointerId!);
        }

        dragFrame = browserWindow?.requestAnimationFrame?.(syncDragFrame) ?? null;
    }

    // Release the pointer and wipe every drag field back to idle.
    function resetDrag() {
        const pointerId = activePointerId;

        activePointerId = null;

        if (dragFrame !== null) {
            browserWindow?.cancelAnimationFrame(dragFrame);
        }

        dragFrame = null;
        lastFrameTime = null;

        pressed = false;
        dragging = false;
        payload = null;
        point = null;
        origin = null;
        activeTarget = null;
        canDropHere = false;
        pressPayload = null;
        pressStartX = 0;
        pressStartY = 0;

        if (pointerId !== null && container.hasPointerCapture && container.hasPointerCapture(pointerId)) {
            container.releasePointerCapture(pointerId);
        }
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true; // make future work and future destroy calls harmless

        resetDrag();

        suppressNextClick = false;

        for (const unbind of [...targetBindings]) unbind();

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
        bindTargets: registerTargets,
        destroy: destroy,
    };
}

const configurationLayout = {
    getPayload: {
        path: ["getPayload"],
    },
    canDrop: {
        path: ["canDrop"],
    },
    suppressClick: {
        path: ["drag", "suppressClick"],
    },
    autoScroll: {
        path: ["drag", "autoScroll"],
    },
    dragThreshold: {
        path: ["drag", "threshold"],
    },
    onDrop: {
        path: ["events", "onDrop"],
        optional: true,
    },
    onChange: {
        path: ["events", "onChange"],
        optional: true,
    },
    onError: {
        path: ["events", "onError"],
        optional: true,
    },
} as const;
