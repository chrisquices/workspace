import {callConsumer, createErrorReporter, createNotifier} from 'workspace-packages/ui-engines/shared/core';
import {createReactiveConfig} from 'workspace-packages/ui-engines/shared/reactive-config';
import {parseLumiDefinition} from 'workspace-packages/ui-engines/lumi/character';
import {getLumiObjectRuntime} from 'workspace-packages/ui-engines/lumi/object';
import type {ConfigUpdate} from 'workspace-packages/ui-engines/shared/types';
import type {LumiEngine, LumiEnvironment, LumiFailureId, LumiObjectEngine, LumiObjectOptions, LumiObjectRuntime, LumiOptions, LumiReactiveConfig, LumiRenderer, LumiSceneFrame, LumiSceneState} from 'workspace-packages/ui-engines/lumi/types';

export type {LumiMode, LumiConfig, LumiEngine, LumiObjectEngine, LumiObjectOptions, LumiSceneState, LumiState, LumiBounds, LumiEllipse, LumiError, LumiExpression, LumiOptions, LumiParticle, LumiReactiveConfig, LumiRenderer, LumiRendererFactory, LumiRendererOptions, LumiRenderFrame, LumiSceneFrame, LumiShapeCommand, LumiShapeInstruction, LumiSceneInstruction, LumiShapeAnimation, LumiShapePart, LumiShapeSize, LumiShapeTransition, LumiCharacterInstruction, LumiCharacterAbilities} from 'workspace-packages/ui-engines/lumi/types';

/** A shared canvas and clock containing independently controlled Lumi objects. */
export function createLumi(options: LumiOptions): LumiEngine {

    // region ----- Configuration ------------------------------------------------------------------------------------------
    validateOptions();

    const {element: element, config: config} = options;
    let {
        renderer: rendererFactory,
        mode: mode = 'void',
        ground: ground = false,
        backgroundColor: backgroundColor = '#000000',
        characterColor: characterColor = '#ffffff',
        maxObjects: maxObjects = 8,
        onChange: onChange,
        onError: onError,
    } = config;

    validateConfig();

    function validateOptions(): void {
        if (!options || typeof options !== 'object' || Array.isArray(options)) {
            throw new TypeError(`createLumi: 'options' must be an object.`);
        }

        if (!options.element || options.element.nodeType !== 1 || !options.element.ownerDocument?.defaultView
            || typeof options.element.appendChild !== 'function'
            || typeof options.element.ownerDocument.defaultView.requestAnimationFrame !== 'function'
            || typeof options.element.ownerDocument.defaultView.cancelAnimationFrame !== 'function') {
            throw new TypeError(`createLumi: 'element' must be an HTML host with an owner document and animation-capable window.`);
        }

        if (!options.config || typeof options.config !== 'object' || Array.isArray(options.config)) {
            throw new TypeError(`createLumi: 'config' must be an options object.`);
        }
    }

    function validateConfig(update?: ConfigUpdate<keyof LumiReactiveConfig>): boolean | void {
        if (update) {
            if (destroyed) return false;
            const values = {...configValues, [update.key]: update.value};

            if (values.mode !== 'void' && values.mode !== 'companion') {
                throw new TypeError(`mode must be void or companion.`);
            }

            if (typeof values.ground !== 'boolean') {
                throw new TypeError(`ground must be a boolean.`);
            }

            if (typeof values.backgroundColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(values.backgroundColor)) {
                throw new TypeError(`backgroundColor must be a six-digit hex color, such as #000000.`);
            }

            if (typeof values.characterColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(values.characterColor)) {
                throw new TypeError(`characterColor must be a six-digit hex color, such as #ffffff.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== 'function') {
                throw new TypeError(`onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== 'function') {
                throw new TypeError(`onError must be a function when provided.`);
            }

            return !destroyed;
        }

        if (mode !== 'void' && mode !== 'companion') {
            throw new TypeError(`mode must be void or companion.`);
        }

        if (typeof ground !== 'boolean') {
            throw new TypeError(`ground must be a boolean.`);
        }

        if (!Number.isSafeInteger(maxObjects) || maxObjects < 1) {
            throw new TypeError(`maxObjects must be a positive safe integer.`);
        }

        if (typeof rendererFactory !== 'function') {
            throw new TypeError(`renderer must be a renderer factory function.`);
        }

        if (typeof backgroundColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(backgroundColor)) {
            throw new TypeError(`backgroundColor must be a six-digit hex color, such as #000000.`);
        }

        if (typeof characterColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(characterColor)) {
            throw new TypeError(`characterColor must be a six-digit hex color, such as #ffffff.`);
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
    const ownerDocument = element.ownerDocument;
    const defaultView = ownerDocument.defaultView!;
    const canvas = ownerDocument.createElement('canvas');
    const motionQuery = defaultView.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
    const configValues: LumiReactiveConfig = {
        mode: mode, ground: ground,
        backgroundColor: backgroundColor,
        characterColor: characterColor,
        onChange: onChange,
        onError: onError,
    };
    const environment: LumiEnvironment = {
        mode: mode, ground: ground,
        width: element.clientWidth, height: element.clientHeight,
        hidden: ownerDocument.hidden, reducedMotion: motionQuery?.matches ?? false,
        backgroundColor: backgroundColor, characterColor: characterColor,
    };
    let destroyed = false;
    let status: LumiSceneState['status'] = 'loading';
    let synchronizing = false;

    function init(): void {
        notifier.subscribe(function () {
            if (!destroyed && onChange) {
                callConsumer(onChange, getState());
            }
        });

        try {
            canvas.style.display = 'block';
            canvas.style.width = '100%';
            canvas.style.height = '100%';
            canvas.setAttribute('role', 'img');
            canvas.setAttribute('aria-label', 'Lumi scene');
            registerAllEventListeners();
            void loadRenderer();
        } catch (error) {
            handleFailure('renderer-init-failed', 'The Lumi scene could not start.', error);
        }

        notify();
    }

    // endregion

    // region ----- Event Listeners ----------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = [];

    function registerEventListener(target: EventTarget, event: string, handler: EventListener): void {
        target.addEventListener(event, handler);
        cleanups.push(function () {target.removeEventListener(event, handler);});
    }

    function registerAllEventListeners(): void {

        // The scene owns viewport, visibility, and motion-preference listeners for every object.
        registerEventListener(defaultView, 'resize', syncEnvironment);
        registerEventListener(ownerDocument, 'visibilitychange', syncEnvironment);

        if (motionQuery) {

            // Share the operating-system motion preference across the scene.
            registerEventListener(motionQuery, 'change', syncEnvironment);
        }

        const ResizeObserverConstructor = (defaultView as Window & typeof globalThis).ResizeObserver;

        if (typeof ResizeObserverConstructor === 'function') {
            const observer = new ResizeObserverConstructor(syncEnvironment);
            cleanups.push(function () {observer.disconnect();});
            observer.observe(element);
        }
    }

    // endregion

    // region ----- State --------------------------------------------------------------------------------------------------
    const notifier = createNotifier<LumiSceneState, number>(getState);
    const subscribers = new Map<(state: LumiSceneState) => void, () => void>();
    let lastEmittedState = '';

    function subscribe(listener: (state: LumiSceneState) => void): () => void {
        if (destroyed) return function unsubscribe() {};

        if (typeof listener !== 'function') {
            throw new TypeError(`subscribe: 'listener' must be a function.`);
        }

        const existing = subscribers.get(listener);
        if (existing) return existing;
        const unsubscribeNotifier = notifier.subscribe(function () {
            if (!destroyed) callConsumer(listener, getState());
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
        if (destroyed || synchronizing) return;
        configuration.sync();
        const snapshot = JSON.stringify(getState());
        if (snapshot === lastEmittedState) return;
        lastEmittedState = snapshot;
        notifier.notify();
    }

    function getState(): LumiSceneState {
        return {
            mode: mode, ground: ground,
            status: status, width: environment.width, height: environment.height,
            hidden: environment.hidden,
            backgroundColor: backgroundColor, characterColor: characterColor,
            reducedMotion: environment.reducedMotion,
            animating: status === 'ready' && ordered.some(function (object) {return object.isAnimating();}),
            maxObjects: maxObjects,
            objects: ordered.map(function (object) {return object.engine.getState();}),
        };
    }

    // endregion

    // region ----- Reactive Configuration ---------------------------------------------------------------------------------
    const configuration = createReactiveConfig<LumiReactiveConfig>({
        values: configValues,
        validate: validateConfig,
        canApply: function () {return !destroyed;},
        apply: {
            mode: setMode,
            ground: setGround,
            backgroundColor: setBackgroundColor,
            characterColor: setCharacterColor,
            onChange: setOnChange,
            onError: setOnError,
        },
        notify: notify,
        reportFailure: function (update, error) {
            if (destroyed) return;
            reportError('config-update-failed', 'A Lumi setting could not be updated.', {key: update.key, cause: error});
        },
        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    function setMode(value: LumiReactiveConfig['mode']): void {
        if (mode === value) return;
        mode = value;
        configValues.mode = value;
        syncEnvironment();
    }

    function setGround(value: boolean): void {
        if (ground === value) return;
        ground = value;
        configValues.ground = value;
        syncEnvironment();
    }

    function setBackgroundColor(value: string): void {
        if (backgroundColor === value) return;
        backgroundColor = value;
        configValues.backgroundColor = value;
        syncEnvironment();
        notify();
    }

    function setCharacterColor(value: string): void {
        if (characterColor === value) return;
        characterColor = value;
        configValues.characterColor = value;
        syncEnvironment();
        notify();
    }

    function setOnChange(value: LumiReactiveConfig['onChange']): void {
        onChange = value;
        configValues.onChange = value;
    }

    function setOnError(value: LumiReactiveConfig['onError']): void {
        onError = value;
        configValues.onError = value;
        reportError = createErrorReporter(value);
    }

    // endregion

    // region ----- Error Handling -----------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    function handleFailure(id: LumiFailureId, message: string, error: unknown): void {
        if (destroyed) return;
        status = 'error';
        stop();
        for (const object of objects.values()) object.destroy();
        objects.clear();
        ordered = [];
        sceneFrame.objects = [];
        clearRenderer();
        reportError(id, message, error);
        notify();
    }

    // endregion

    // region ----- Objects ------------------------------------------------------------------------------------------------
    const objects = new Map<string, LumiObjectRuntime>();
    let ordered: LumiObjectRuntime[] = [];
    const sceneFrame: LumiSceneFrame = {backgroundColor: backgroundColor, backgroundAlpha: mode === 'void' ? 1 : 0, objects: []};

    function addObject(value: LumiObjectOptions): LumiObjectEngine | null {
        if (destroyed) return null;

        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            throw new TypeError(`addObject: provide an object definition, id, x, and y.`);
        }

        if (typeof value.id !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(value.id)) {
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

        if (status !== 'ready' || environment.hidden || environment.width === 0 || environment.height === 0 || objects.size >= maxObjects) {
            return null;
        }

        const prepared = parseLumiDefinition(value.definition);
        const scale = Math.min(1, Math.min(environment.width, environment.height) / 280);
        const bounds = prepared.bounds;

        if (value.x + bounds.left * scale < 8 || value.x + bounds.right * scale > environment.width - 8
            || value.y + bounds.top * scale < 8 || value.y + bounds.bottom * scale > environment.height - 8) {
            throw new TypeError(`The requested object must fit at its position with 8 pixels of padding. Choose a smaller size or a position closer to the center.`);
        }

        const object = getLumiObjectRuntime({
            id: value.id, layer: layer, x: value.x, y: value.y, definition: prepared, environment: environment,
            onChange: function () {
                if (destroyed || !objects.has(value.id)) return;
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

    function getObject(id: string): LumiObjectEngine | null {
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
            handleFailure('render-failed', 'The object’s drawing resources could not be released.', error);
            return true;
        }

        startFrame();
        notify();
        return true;
    }

    function syncOrder(): void {
        ordered = [...objects.values()].sort(function (first, second) {return first.engine.getState().layer - second.engine.getState().layer;});
        sceneFrame.objects = ordered.map(function (object) {return {id: object.engine.id, frame: object.getFrame()};});
    }

    // endregion

    // region ----- Rendering ----------------------------------------------------------------------------------------------
    let renderer: LumiRenderer | null = null;
    let resolution = Math.min(defaultView.devicePixelRatio || 1, 2);
    let frame: number | null = null;
    let previousTime: number | null = null;
    let advancing = false;

    async function loadRenderer(): Promise<void> {
        try {
            const loaded = await rendererFactory({canvas: canvas, width: Math.max(1, environment.width), height: Math.max(1, environment.height), resolution: resolution});

            if (destroyed) {
                if (typeof loaded?.destroy === 'function') loaded.destroy();
                return;
            }

            if (!loaded || typeof loaded.resize !== 'function' || typeof loaded.render !== 'function'
                || typeof loaded.removeObject !== 'function' || typeof loaded.destroy !== 'function') {
                if (typeof loaded?.destroy === 'function') loaded.destroy();
                throw new TypeError(`renderer must return resize, render, removeObject, and destroy functions.`);
            }

            renderer = loaded;
            element.appendChild(canvas);
            status = 'ready';
            syncEnvironment();
        } catch (error) {
            handleFailure('renderer-init-failed', 'The Lumi scene could not start its renderer. Check browser support and reload.', error);
        }
    }

    function syncEnvironment(): void {
        if (destroyed) return;
        const width = element.clientWidth;
        const height = element.clientHeight;
        const density = Math.min(defaultView.devicePixelRatio || 1, 2);
        const resized = width !== environment.width || height !== environment.height || density !== resolution;
        environment.mode = mode;
        environment.ground = ground;
        environment.width = width;
        environment.height = height;
        environment.hidden = ownerDocument.hidden;
        environment.reducedMotion = motionQuery?.matches ?? false;
        environment.backgroundColor = backgroundColor;
        environment.characterColor = characterColor;
        sceneFrame.backgroundColor = backgroundColor;
        sceneFrame.backgroundAlpha = mode === 'void' ? 1 : 0;
        resolution = density;
        synchronizing = true;

        try {
            if (resized) {
                renderer?.resize(Math.max(1, width), Math.max(1, height), resolution);
            }

            for (const object of [...objects.values()]) object.syncEnvironment();
        } catch (error) {
            handleFailure('render-failed', 'The Lumi scene could not update its viewport.', error);
        } finally {
            synchronizing = false;
        }

        if (environment.hidden || width === 0 || height === 0) stop();
        else startFrame();

        notify();
    }

    function startFrame(): void {
        if (destroyed || status !== 'ready' || advancing || frame !== null
            || environment.hidden || environment.width === 0 || environment.height === 0) return;

        frame = defaultView.requestAnimationFrame(handleFrame);
    }

    function handleFrame(time: number): void {
        frame = null;
        if (destroyed || status !== 'ready') return;
        const delta = previousTime === null ? 0 : Math.min(Math.max(0, time - previousTime) / 1000, 0.05);
        previousTime = time;
        advancing = true;

        try {
            for (const object of [...ordered]) {
                if (objects.get(object.engine.id) === object) {
                    object.advance(delta);
                }
            }

            if (destroyed || status !== 'ready') return;
            renderer?.render(sceneFrame);
        } catch (error) {
            handleFailure('render-failed', 'The Lumi scene could not draw its next frame.', error);
        } finally {
            advancing = false;
        }

        if (ordered.some(function (object) {return object.isAnimating();})) startFrame();
        else previousTime = null;
    }

    function stop(): void {
        if (frame !== null) defaultView.cancelAnimationFrame(frame);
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

    // region ----- Destroy ------------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;
        destroyed = true;
        status = 'destroyed';
        stop();
        for (const object of objects.values()) object.destroy();
        objects.clear();
        ordered = [];
        sceneFrame.objects = [];
        for (const cleanup of cleanups.splice(0)) cleanup();
        notifier.destroy();
        subscribers.clear();
        onChange = undefined;
        onError = undefined;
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
        addObject: addObject,
        getObject: getObject,
        removeObject: removeObject,
        destroy: destroy,
    };
}
