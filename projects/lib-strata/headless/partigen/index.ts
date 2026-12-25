import { loadPreparedPainting } from "#headless/partigen/compile.js";
import type { PartigenReactiveConfig } from "#headless/partigen/types.js";
import { parsePaintPlan } from "#headless/partigen/paint-plan.js";
import { callConsumer, createErrorReporter, createNotifier, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import { parsePartigenDefinition } from "#headless/partigen/character.js";
import { getPartigenObjectRuntime } from "#headless/partigen/object.js";
import { getPaintPlacement, getPaintingRuntime, getPreparedPlayback } from "#headless/partigen/painting.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { PaintCameraPoint, PaintLoadOptions, PartigenRaster, PartigenEngine, PartigenEnvironment, PartigenFailureId, PartigenObjectEngine, PartigenObjectOptions, PartigenObjectRuntime, PartigenOptions, PartigenConfigFields, PartigenRenderer, PartigenSceneFrame, PartigenSceneState } from "#headless/partigen/types.js";

export type { PartigenConfigSnapshot, PaintBrushMode, PaintCameraPoint, PaintingClip, PaintResolution, PaintPlan, PaintPass, PaintState, PartigenRaster, PartigenConfig, PartigenEngine, PartigenObjectEngine, PartigenObjectOptions, PartigenSceneState, PartigenState, PartigenBounds, PartigenEllipse, PartigenError, PartigenExpression, PartigenOptions, PartigenParticle, PartigenReactiveConfig, PartigenRenderer, PartigenRendererFactory, PartigenRendererOptions, PartigenRenderFrame, PartigenSceneFrame, PartigenShapeCommand, PartigenShapeInstruction, PartigenSceneInstruction, PartigenShapeAnimation, PartigenShapePart, PartigenShapeSize, PartigenShapeTransition, PartigenCharacterInstruction, PartigenCharacterAbilities } from "#headless/partigen/types.js";

/** A shared canvas and clock containing independently controlled Partigen objects. */
export function createPartigen(options: PartigenOptions): PartigenEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: element, config: config } = options;
    const {
        rendering: {
            factory: rendererFactory,
            resolution: paintResolution = "original",
            background: backgroundColor = "#000000",
        },
        brush: {
            radius: brushRadius = 36,
            depth: brushDepth = "surface",
            mode: brushMode = "scatter",
        } = {},
        character: {
            color: characterColor = "#ffffff",
        } = {},
        limits: {
            maxObjects: maxObjects = 8,
        } = {},
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions(): void {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createPartigen: 'options' must be an object.`);
        }

        if (!options.element || options.element.nodeType !== 1 || !options.element.ownerDocument?.defaultView
            || typeof options.element.appendChild !== "function"
            || typeof options.element.ownerDocument.defaultView.requestAnimationFrame !== "function"
            || typeof options.element.ownerDocument.defaultView.cancelAnimationFrame !== "function") {
            throw new TypeError(`createPartigen: 'element' must be an HTML host with an owner document and animation-capable window.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createPartigen: 'config' must be an options object.`);
        }

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof PartigenConfigFields>): boolean | void {
        if (update) {
            if (destroyed) return false;

            const values = Object.assign({
                renderer: configValues.renderer,
                maxObjects: configValues.maxObjects,
                paintResolution: configValues.paintResolution,
                brushRadius: configValues.brushRadius,
                brushDepth: configValues.brushDepth,
                brushMode: configValues.brushMode,
                backgroundColor: configValues.backgroundColor,
                characterColor: configValues.characterColor,
                onChange: configValues.onChange,
                onError: configValues.onError,
            }, update.values as Partial<PartigenConfigFields>, {
                [update.key]: update.value,
            });

            if (!Number.isFinite(values.brushRadius) || values.brushRadius < 4 || values.brushRadius > 160) {
                throw new RangeError(`brush.radius must be a finite number from 4 to 160 CSS pixels.`);
            }

            if (values.brushMode !== "scatter" && values.brushMode !== "wind" && values.brushMode !== "swirl") {
                throw new TypeError(`brush.mode must be scatter, wind, or swirl.`);
            }

            if (values.brushDepth !== "surface" && values.brushDepth !== "all") {
                throw new TypeError(`brush.depth must be surface or all.`);
            }

            if (values.paintResolution !== "original" && values.paintResolution !== "hd" && values.paintResolution !== "full-hd") {
                throw new TypeError(`rendering.resolution must be original, hd, or full-hd.`);
            }

            if (typeof values.backgroundColor !== "string" || !/^#[0-9a-f]{6}$/i.test(values.backgroundColor)) {
                throw new TypeError(`rendering.background must be a six-digit hex color, such as #000000.`);
            }

            if (typeof values.characterColor !== "string" || !/^#[0-9a-f]{6}$/i.test(values.characterColor)) {
                throw new TypeError(`character.color must be a six-digit hex color, such as #ffffff.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            return !destroyed;
        }

        if (!Number.isFinite(brushRadius) || brushRadius < 4 || brushRadius > 160) {
            throw new RangeError(`brush.radius must be a finite number from 4 to 160 CSS pixels.`);
        }

        if (brushMode !== "scatter" && brushMode !== "wind" && brushMode !== "swirl") {
            throw new TypeError(`brush.mode must be scatter, wind, or swirl.`);
        }

        if (brushDepth !== "surface" && brushDepth !== "all") {
            throw new TypeError(`brush.depth must be surface or all.`);
        }

        if (paintResolution !== "original" && paintResolution !== "hd" && paintResolution !== "full-hd") {
            throw new TypeError(`rendering.resolution must be original, hd, or full-hd.`);
        }

        if (!Number.isSafeInteger(maxObjects) || maxObjects < 1) {
            throw new TypeError(`limits.maxObjects must be a positive safe integer.`);
        }

        if (typeof rendererFactory !== "function") {
            throw new TypeError(`rendering.factory must be a rendering.factory factory function.`);
        }

        if (typeof backgroundColor !== "string" || !/^#[0-9a-f]{6}$/i.test(backgroundColor)) {
            throw new TypeError(`rendering.background must be a six-digit hex color, such as #000000.`);
        }

        if (typeof characterColor !== "string" || !/^#[0-9a-f]{6}$/i.test(characterColor)) {
            throw new TypeError(`character.color must be a six-digit hex color, such as #ffffff.`);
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
    const ownerDocument = element.ownerDocument;
    const defaultView = ownerDocument.defaultView!;
    const canvas = ownerDocument.createElement("canvas");
    const motionQuery = defaultView.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
    const configValues: PartigenConfigFields = {
        renderer: rendererFactory,
        maxObjects: maxObjects,
        paintResolution: paintResolution,
        brushRadius: brushRadius,
        brushDepth: brushDepth,
        brushMode: brushMode,

        backgroundColor: backgroundColor,
        characterColor: characterColor,
        onChange: onChange,
        onError: onError,
    };
    const environment: PartigenEnvironment = {

        width: element.clientWidth,
        height: element.clientHeight,
        hidden: ownerDocument.hidden,
        reducedMotion: motionQuery?.matches ?? false,
        backgroundColor: configValues.backgroundColor,
        characterColor: configValues.characterColor,
    };
    let destroyed = false;
    let status: PartigenSceneState["status"] = "loading";
    let synchronizing = false;

    function init(): void {
        notifier.subscribe(function () {
            if (!destroyed && configValues.onChange) {
                callConsumer(configValues.onChange, getState());
            }
        });

        try {
            canvas.style.display = "block";
            canvas.style.width = "100%";
            canvas.style.height = "100%";
            canvas.style.touchAction = "none";

            canvas.setAttribute("role", "img");
            canvas.setAttribute("aria-label", "Partigen painting. Drag to scatter pigment and release to let it settle.");
            registerAllEventListeners();

            void loadRenderer();
        } catch (error) {
            handleFailure("renderer-init-failed", "The Partigen scene could not start.", error);
        }

        notify();
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = [];

    function registerEventListener(target: EventTarget, event: string, handler: EventListener): void {
        target.addEventListener(event, handler);
        cleanups.push(function () { target.removeEventListener(event, handler); });
    }

    function registerAllEventListeners(): void {

        // The scene owns viewport, visibility, and motion-preference listeners for every object.
        registerEventListener(defaultView, "resize", syncEnvironment);
        registerEventListener(ownerDocument, "visibilitychange", syncEnvironment);

        // Capture one primary drawing gesture on the canvas; studio controls remain independent.
        registerEventListener(canvas, "pointerdown", handleBrushStart);
        registerEventListener(canvas, "pointermove", handleBrushMove);
        registerEventListener(canvas, "pointerup", handleBrushEnd);
        registerEventListener(canvas, "pointercancel", handleBrushEnd);
        registerEventListener(canvas, "lostpointercapture", handleBrushEnd);
        registerEventListener(defaultView, "blur", settleBrushGesture);

        if (motionQuery) {

            // Share the operating-system motion preference across the scene.
            registerEventListener(motionQuery, "change", syncEnvironment);
        }

        const ResizeObserverConstructor = (defaultView as Window & typeof globalThis).ResizeObserver;

        if (typeof ResizeObserverConstructor === "function") {
            const observer = new ResizeObserverConstructor(syncEnvironment);

            cleanups.push(function () { observer.disconnect(); });
            observer.observe(element);
        }
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const notifier = createNotifier<PartigenSceneState, number>(getState);
    const subscribers = new Map<(state: PartigenSceneState) => void, () => void>();
    let lastEmittedState = "";

    function subscribe(listener: (state: PartigenSceneState) => void): () => void {
        if (destroyed) return function unsubscribe() {};

        if (typeof listener !== "function") {
            throw new TypeError(`subscribe: 'listener' must be a function.`);
        }

        const existing = subscribers.get(listener);

        if (existing) return existing;

        const unsubscribeNotifier = notifier.subscribe(function () {
            if (!destroyed) {
                callConsumer(listener, getState());
            }
        });
        let subscribed = true;

        subscribers.set(listener, unsubscribe);

        return unsubscribe;

        function unsubscribe(): void {
            if (!subscribed) return;

            subscribed = false;

            unsubscribeNotifier();
            subscribers.delete(listener);
        }
    }

    function notify(): void {
        if (configuration.isApplying()) return;
        if (destroyed || synchronizing) return;

        configuration.sync();

        const snapshot = JSON.stringify(getState());

        if (snapshot === lastEmittedState) return;

        lastEmittedState = snapshot;

        notifier.notify();
    }

    function getState(): PartigenSceneState {
        return {
            config: configuration.getSnapshot(),

            paintResolution: configValues.paintResolution,
            brushRadius: configValues.brushRadius,
            brushDepth: configValues.brushDepth,
            brushMode: configValues.brushMode,
            painting: painting?.getState() ?? null,
            status: status,
            width: environment.width,
            height: environment.height,
            hidden: environment.hidden,
            backgroundColor: configValues.backgroundColor,
            characterColor: configValues.characterColor,
            reducedMotion: environment.reducedMotion,
            animating: status === "ready" && !environment.hidden && (painting?.isAnimating() || ordered.some(function (object) { return object.isAnimating(); })),
            maxObjects: maxObjects,
            objects: ordered.map(function (object) { return object.engine.getState(); }),
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<PartigenConfigFields, PartigenReactiveConfig>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        apply: {

            paintResolution: setPaintResolution,

            backgroundColor: setBackgroundColor,
            characterColor: setCharacterColor,
            onChange: setOnChange,
            onError: setOnError,
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (destroyed) return;

            reportError("config-update-failed", "A Partigen setting could not be updated.", {
                key: update.key,
                cause: error,
            });
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    function setPaintResolution(value: PartigenConfigFields["paintResolution"]): void {
        if (configValues.paintResolution === value) return;

        if (painting) {
            const state = painting.getState();
            const next = getPaintingRuntime(painting.getPlan(), paintingReference, ownerDocument, value);

            if (state.status === "finished" || environment.reducedMotion) {
                next.settle();
            } else {
                next.advance(state.elapsedMs);

                if (state.status === "paused") next.pause();
            }

            next.frame.view = painting.frame.view;

            next.inspect(state.inspectedLayer);
            clearBrushPointer();

            painting = next;
            sceneFrame.painting = next.frame;

            startFrame();
        }

        configValues.paintResolution = value;

        notify();
    }

    function setBackgroundColor(value: string): void {
        if (configValues.backgroundColor === value) return;

        configValues.backgroundColor = value;

        syncEnvironment();
        notify();
    }

    function setCharacterColor(value: string): void {
        if (configValues.characterColor === value) return;

        configValues.characterColor = value;

        syncEnvironment();
        notify();
    }

    function setOnChange(value: PartigenConfigFields["onChange"]): void {
        configValues.onChange = value;
    }

    function setOnError(value: PartigenConfigFields["onError"]): void {
        configValues.onError = value;
        reportError = createErrorReporter(value);
    }

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    function handleFailure(id: PartigenFailureId, message: string, error: unknown): void {
        if (destroyed) return;

        status = "error";

        compilation?.abort();
        stop();

        for (const object of objects.values()) object.destroy();

        objects.clear();

        ordered = [];
        sceneFrame.objects = [];

        clearBrushPointer();

        painting = null;
        paintingReference = undefined;
        sceneFrame.painting = null;

        clearRenderer();
        reportError(id, message, error);
        notify();
    }

    // endregion

    // region --- Objects ----------------------------------------------------------------------------------------------
    const objects = new Map<string, PartigenObjectRuntime>();
    let ordered: PartigenObjectRuntime[] = [];
    const sceneFrame: PartigenSceneFrame = {
        backgroundColor: configValues.backgroundColor,
        painting: null,
        objects: [],
    };

    function addObject(value: PartigenObjectOptions): PartigenObjectEngine | null {
        if (destroyed) return null;

        if (!value || typeof value !== "object" || Array.isArray(value)) {
            throw new TypeError(`addObject: provide an object definition, id, x, and y.`);
        }

        if (typeof value.id !== "string" || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(value.id)) {
            throw new TypeError(`id must start with a letter and contain 1–64 letters, digits, underscores, or hyphens.`);
        }

        if (objects.has(value.id)) {
            throw new TypeError(`id must be unique within the scene.`);
        }

        if (!Number.isFinite(value.x) || !Number.isFinite(value.y)) {
            throw new TypeError(`x and y must be finite scene CSS-pixel coordinates.`);
        }

        const layer = value.layer === undefined ? 0 : value.layer;

        if (!Number.isSafeInteger(layer)) {
            throw new TypeError(`layer must be a safe integer.`);
        }

        if (status !== "ready" || environment.hidden || environment.width === 0 || environment.height === 0 || objects.size >= maxObjects) {
            return null;
        }

        const prepared = parsePartigenDefinition(value.definition);
        const scale = Math.min(1, Math.min(environment.width, environment.height) / 280);
        const bounds = prepared.bounds;

        if (value.x + bounds.left * scale < 8 || value.x + bounds.right * scale > environment.width - 8
            || value.y + bounds.top * scale < 8 || value.y + bounds.bottom * scale > environment.height - 8) {
            throw new TypeError(`The requested object must fit at its position with 8 pixels of padding. Choose a smaller size or a position closer to the center.`);
        }

        const object = getPartigenObjectRuntime({
            id: value.id,
            layer: layer,
            x: value.x,
            y: value.y,
            definition: prepared,
            environment: environment,

            onChange: function () {
                if (destroyed || !objects.has(value.id)) {
                    return;
                }

                syncOrder();
                notify();
            },

            invalidate: startFrame,
        });

        objects.set(value.id, object);
        syncOrder();
        startFrame();
        notify();

        return object.engine;
    }

    function getObject(id: string): PartigenObjectEngine | null {
        if (destroyed) return null;

        return objects.get(id)?.engine ?? null;
    }

    function removeObject(id: string): boolean {
        if (destroyed) return false;

        const object = objects.get(id);

        if (!object) return false;

        objects.delete(id);
        object.destroy();
        syncOrder();

        try {
            renderer?.removeObject(id);
        } catch (error) {
            handleFailure("render-failed", "The object’s drawing resources could not be released.", error);

            return true;
        }

        startFrame();
        notify();

        return true;
    }

    function syncOrder(): void {
        ordered = [...objects.values()].sort(function (first, second) { return first.engine.getState().layer - second.engine.getState().layer; });
        sceneFrame.objects = ordered.map(function (object) {
            return {
                id: object.engine.id,
                frame: object.getFrame(),
            };
        });
    }

    // endregion

    // region --- Painting ---------------------------------------------------------------------------------------------
    let painting: ReturnType<typeof getPaintingRuntime> | null = null;
    let paintingReference: PartigenRaster | undefined;
    let brushPointer: number | null = null;
    let compilation: AbortController | null = null;

    function getBrushPoint(event: PointerEvent) {
        if (!painting) return null;

        const rect = canvas.getBoundingClientRect();
        const { width: width, height: height } = environment;

        if (!rect.width || !rect.height || !width || !height) {
            return null;
        }

        const placement = getPaintPlacement(width, height, painting.frame);

        return {
            x: ((event.clientX - rect.left) * width / rect.width - placement.left) / placement.scale,
            y: ((event.clientY - rect.top) * height / rect.height - placement.top) / placement.scale,
            radius: configValues.brushRadius / placement.scale,
        };
    }

    function handleBrushStart(input: Event): void {
        const event = input as PointerEvent;

        if (destroyed || status !== "ready" || !painting || environment.hidden || brushPointer !== null
            || !event.isPrimary || event.button !== 0) {
            return;
        }

        const point = getBrushPoint(event);

        if (!point || point.x < 0 || point.y < 0 || point.x >= painting.frame.width || point.y >= painting.frame.height) {
            return;
        }

        try {
            canvas.setPointerCapture(event.pointerId);
        } catch (error) {
            reportError("brush-capture-failed", "The painting could not capture this stroke.", error);

            return;
        }

        brushPointer = event.pointerId;

        painting.startBrush(point.x, point.y, point.radius, event.timeStamp, environment.reducedMotion, event.shiftKey || configValues.brushDepth === "all", configValues.brushMode);
        event.preventDefault();
        startFrame();
        notify();
    }

    function handleBrushMove(input: Event): void {
        const event = input as PointerEvent;

        if (!painting || event.pointerId !== brushPointer) {
            return;
        }

        if ((event.buttons & 1) === 0) {
            handleBrushEnd(event);

            return;
        }

        const point = getBrushPoint(event);

        if (!point) return;

        painting.moveBrush(point.x, point.y, event.timeStamp, environment.reducedMotion);
        event.preventDefault();
        startFrame();
    }

    function clearBrushPointer(): boolean {
        if (brushPointer === null) return false;

        const id = brushPointer;

        brushPointer = null;

        painting?.endBrush();

        if (canvas.hasPointerCapture(id)) {
            canvas.releasePointerCapture(id);
        }

        return true;
    }

    function handleBrushEnd(input: Event): void {
        const event = input as PointerEvent;

        if (event.pointerId !== brushPointer) return;

        if (event.type === "pointerup" && painting) {
            const point = getBrushPoint(event);

            if (point) {
                painting.moveBrush(point.x, point.y, event.timeStamp, environment.reducedMotion);
            }
        }

        settleBrushGesture();
    }

    function settleBrushGesture(): void {
        if (!clearBrushPointer()) return;

        startFrame();
        notify();
    }

    function setPainting(instruction: unknown, reference?: PartigenRaster): boolean {
        if (destroyed || status === "error") return false;

        const next = getPaintingRuntime(instruction, reference, ownerDocument, configValues.paintResolution);
        const retained = reference && {
            width: reference.width,
            height: reference.height,
            pixels: reference.pixels.slice(),
        };

        compilation?.abort();

        return applyPainting(next, retained);
    }

    async function loadPainting(instruction: unknown, reference?: PartigenRaster, options: PaintLoadOptions = {}): Promise<boolean> {
        if (destroyed || status === "error") return false;

        const plan = parsePaintPlan(instruction);
        const retained = reference && {
            width: reference.width,
            height: reference.height,
            pixels: reference.pixels.slice(),
        };

        options.signal?.throwIfAborted();
        compilation?.abort();

        const request = new AbortController();

        compilation = request;
        const signal = options.signal ? AbortSignal.any([request.signal, options.signal]) : request.signal;

        try {
            for (;;) {
                const resolution = configValues.paintResolution;
                const data = await loadPreparedPainting(plan, retained, ownerDocument, resolution, signal, options.onProgress);

                if (signal.aborted || destroyed) {
                    return false;
                }

                if (resolution !== configValues.paintResolution) {
                    continue;
                }

                return applyPainting(getPreparedPlayback(data, ownerDocument), retained);
            }
        } catch (cause) {
            if (signal.aborted) return false;

            throw cause;
        } finally {
            if (compilation === request) compilation = null;
        }
    }

    function applyPainting(next: ReturnType<typeof getPaintingRuntime>, retainedReference?: PartigenRaster): boolean {
        if (environment.reducedMotion) next.settle();

        clearBrushPointer();

        painting = next;
        paintingReference = retainedReference;
        sceneFrame.painting = next.frame;

        startFrame();
        notify();

        return true;
    }

    function addPaintingPass(instruction: unknown): boolean {
        if (destroyed || !painting) return false;

        painting.addPass(instruction);

        if (environment.reducedMotion) painting.settle();

        startFrame();
        notify();

        return true;
    }

    function setPaintingPaused(): boolean {
        if (destroyed || painting?.getState().status !== "playing") {
            return false;
        }

        painting.pause();
        notify();

        return true;
    }

    function resumePainting(): boolean {
        if (destroyed || painting?.getState().status !== "paused") {
            return false;
        }

        painting.play();
        startFrame();
        notify();

        return true;
    }

    function setInspectedPaintLayer(index: number | null): boolean {
        if (destroyed || !painting) return false;

        painting.inspect(index);
        clearBrushPointer();
        startFrame();
        notify();

        return true;
    }

    function setPaintView(view: PaintCameraPoint): boolean {
        if (destroyed || !painting) return false;

        if (!view || ![view.x, view.y, view.zoom].every(Number.isFinite)
            || view.x < 0 || view.x > 100 || view.y < 0 || view.y > 100 || view.zoom < 1 || view.zoom > 8) {
            throw new RangeError(`Paint view requires 0–100 percent focus coordinates and zoom between 1 and 8.`);
        }

        const current = painting.frame.view;

        if (current && current.x === view.x && current.y === view.y && current.zoom === view.zoom) {
            return false;
        }

        clearBrushPointer();

        painting.frame.view = {
            x: view.x,
            y: view.y,
            zoom: view.zoom,
        };

        startFrame();
        notify();

        return true;
    }

    function getSceneStream(fps: number): MediaStream | null {
        if (destroyed || status !== "ready" || !canvas.captureStream) {
            return null;
        }

        if (!Number.isFinite(fps) || fps < 1 || fps > 60) {
            throw new RangeError(`Scene capture must use a frame rate from 1 to 60.`);
        }

        const stream = canvas.captureStream(fps);

        startFrame();

        return stream;
    }

    function readPaintingFrame(): PartigenRaster | null {
        if (destroyed || !painting) return null;

        const { width: width, height: height, pixels: pixels } = painting.frame;

        return {
            width: width,
            height: height,
            pixels: pixels.slice(),
        };
    }

    function createPaintingClip() {
        return destroyed || !painting ? null : painting.createClip();
    }

    function seekPainting(milliseconds: number): boolean {
        if (destroyed || !painting) return false;

        painting.seek(milliseconds);
        clearBrushPointer();
        startFrame();
        notify();

        return true;
    }

    function startPaintingReplay(): boolean {
        if (destroyed || !painting) return false;

        clearBrushPointer();
        painting.replay();

        if (environment.reducedMotion) painting.settle();

        startFrame();
        notify();

        return true;
    }

    // endregion

    // region --- Rendering --------------------------------------------------------------------------------------------
    let renderer: PartigenRenderer | null = null;
    let resolution = Math.min(defaultView.devicePixelRatio || 1, 2);
    let frame: number | null = null;
    let previousTime: number | null = null;
    let advancing = false;

    async function loadRenderer(): Promise<void> {
        try {
            const loaded = await rendererFactory({
                canvas: canvas,
                width: Math.max(1, environment.width),
                height: Math.max(1, environment.height),
                resolution: resolution,
            });

            if (destroyed) {
                if (typeof loaded?.destroy === "function") {
                    loaded.destroy();
                }

                return;
            }

            if (!loaded || typeof loaded.resize !== "function" || typeof loaded.render !== "function"
                || typeof loaded.removeObject !== "function" || typeof loaded.destroy !== "function") {
                if (typeof loaded?.destroy === "function") {
                    loaded.destroy();
                }

                throw new TypeError(`rendering.factory must return resize, render, removeObject, and destroy functions.`);
            }

            renderer = loaded;

            element.appendChild(canvas);

            status = "ready";

            syncEnvironment();
        } catch (error) {
            handleFailure("renderer-init-failed", "The Partigen scene could not start its renderer. Check browser support and reload.", error);
        }
    }

    function syncEnvironment(): void {
        if (destroyed) return;

        const width = element.clientWidth;
        const height = element.clientHeight;
        const density = Math.min(defaultView.devicePixelRatio || 1, 2);
        const resized = width !== environment.width || height !== environment.height || density !== resolution;
        const reduced = motionQuery?.matches ?? false;
        const motionChanged = reduced !== environment.reducedMotion;

        if (resized || ownerDocument.hidden || motionChanged) {
            clearBrushPointer();
        }

        environment.width = width;
        environment.height = height;
        environment.hidden = ownerDocument.hidden;
        environment.reducedMotion = reduced;
        environment.backgroundColor = configValues.backgroundColor;
        environment.characterColor = configValues.characterColor;
        sceneFrame.backgroundColor = configValues.backgroundColor;

        if (motionChanged && reduced) painting?.settle();

        resolution = density;
        synchronizing = true;

        try {
            if (resized) {
                renderer?.resize(Math.max(1, width), Math.max(1, height), resolution);
            }

            for (const object of [...objects.values()]) object.syncEnvironment();
        } catch (error) {
            handleFailure("render-failed", "The Partigen scene could not update its viewport.", error);
        } finally {
            synchronizing = false;
        }

        if (environment.hidden || width === 0 || height === 0) {
            stop();
        } else {
            startFrame();
        }

        notify();
    }

    function startFrame(): void {
        if (destroyed || status !== "ready" || advancing || frame !== null
            || environment.hidden || environment.width === 0 || environment.height === 0) {
            return;
        }

        frame = defaultView.requestAnimationFrame(handleFrame);
    }

    function handleFrame(time: number): void {
        frame = null;
        if (destroyed || status !== "ready") return;

        const delta = previousTime === null ? 0 : Math.min(Math.max(0, time - previousTime) / 1000, 0.05);

        previousTime = time;
        advancing = true;

        try {
            for (const object of [...ordered]) {
                if (objects.get(object.engine.id) === object) {
                    object.advance(delta);
                }
            }

            if (destroyed || status !== "ready") return;

            const paintChanged = painting?.advance(delta * 1000);

            renderer?.render(sceneFrame);

            if (paintChanged) notify();
        } catch (error) {
            handleFailure("render-failed", "The Partigen scene could not draw its next frame.", error);
        } finally {
            advancing = false;
        }

        if (painting?.isAnimating() || ordered.some(function (object) { return object.isAnimating(); })) {
            startFrame();
        } else {
            previousTime = null;
        }
    }

    function stop(): void {
        if (frame !== null) {
            defaultView.cancelAnimationFrame(frame);
        }

        frame = null;
        previousTime = null;
    }

    function clearRenderer(): void {
        const current = renderer;

        renderer = null;

        canvas.remove();
        current?.destroy();
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true;
        status = "destroyed";

        compilation?.abort();
        stop();

        for (const object of objects.values()) object.destroy();

        objects.clear();

        ordered = [];
        sceneFrame.objects = [];

        clearBrushPointer();

        painting = null;
        paintingReference = undefined;
        sceneFrame.painting = null;

        for (const cleanup of cleanups.splice(0)) cleanup();

        notifier.destroy();
        subscribers.clear();

        configValues.onChange = undefined;
        configValues.onError = undefined;
        reportError = createErrorReporter(undefined);

        clearRenderer();
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        setPainting: setPainting,
        loadPainting: loadPainting,
        appendPaintingPass: addPaintingPass,
        pausePainting: setPaintingPaused,
        playPainting: resumePainting,
        replayPainting: startPaintingReplay,
        seekPainting: seekPainting,
        setPaintView: setPaintView,
        inspectPaintLayer: setInspectedPaintLayer,
        getSceneStream: getSceneStream,
        readPaintingFrame: readPaintingFrame,
        createPaintingClip: createPaintingClip,
        addObject: addObject,
        getObject: getObject,
        removeObject: removeObject,
        destroy: destroy,
    };
}

const configurationLayout = {
    renderer: {
        path: ["rendering", "factory"],
        readonly: true,
    },
    paintResolution: {
        path: ["rendering", "resolution"],
    },
    brushRadius: {
        path: ["brush", "radius"],
    },
    brushDepth: {
        path: ["brush", "depth"],
    },
    brushMode: {
        path: ["brush", "mode"],
    },
    backgroundColor: {
        path: ["rendering", "background"],
    },
    characterColor: {
        path: ["character", "color"],
    },
    maxObjects: {
        path: ["limits", "maxObjects"],
        readonly: true,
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
