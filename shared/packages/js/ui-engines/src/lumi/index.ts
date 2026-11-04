import {callConsumer, createErrorReporter, createNotifier} from 'workspace-packages/ui-engines/shared/core';
import {createReactiveConfig} from 'workspace-packages/ui-engines/shared/reactive-config';
import type {ConfigUpdate} from 'workspace-packages/ui-engines/shared/types';
import type {LumiEllipse, LumiEngine, LumiFailureId, LumiGrain, LumiOptions, LumiParticle, LumiReactiveConfig, LumiRenderer, LumiRenderFrame, LumiState} from 'workspace-packages/ui-engines/lumi/types';

export type {LumiConfig, LumiEllipse, LumiEngine, LumiError, LumiOptions, LumiParticle, LumiReactiveConfig, LumiRenderer, LumiRendererFactory, LumiRendererOptions, LumiRenderFrame, LumiState} from 'workspace-packages/ui-engines/lumi/types';

export function createLumi(options: LumiOptions): LumiEngine {

    // region ----- Configuration ------------------------------------------------------------------------------------------
    validateOptions();

    const {element: element, config: config} = options;
    let {
        renderer: rendererFactory,
        backgroundColor: backgroundColor = '#000000',
        characterColor: characterColor = '#ffffff',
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
        backgroundColor: backgroundColor,
        characterColor: characterColor,
        onChange: onChange,
        onError: onError,
    };
    let destroyed = false;
    let status: LumiState['status'] = 'loading';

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
            canvas.setAttribute('aria-label', 'Lumi, a small particle creature.');
            registerAllEventListeners();
            createBody();
            syncSize();
            void loadRenderer();
        } catch (error) {
            handleFailure('renderer-init-failed', 'Lumi could not start its renderer.', error);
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

        // Follow the host viewport and pause while its document is hidden.
        registerEventListener(defaultView, 'resize', syncSize);
        registerEventListener(ownerDocument, 'visibilitychange', syncAnimation);

        if (motionQuery) {

            // Apply operating-system motion preferences without recreating Lumi.
            registerEventListener(motionQuery, 'change', handleMotionChange);
        }

        const ResizeObserverConstructor = (defaultView as Window & typeof globalThis).ResizeObserver;

        if (typeof ResizeObserverConstructor === 'function') {
            const observer = new ResizeObserverConstructor(syncSize);
            cleanups.push(function () {observer.disconnect();});
            observer.observe(element);
        }
    }

    // endregion

    // region ----- State --------------------------------------------------------------------------------------------------
    const notifier = createNotifier<LumiState, number>(getState);
    const subscribers = new Map<(state: LumiState) => void, () => void>();
    let lastEmittedState: LumiState | null = null;

    function subscribe(listener: (state: LumiState) => void): () => void {
        if (destroyed) return function unsubscribe() {};

        if (typeof listener !== 'function') {
            throw new TypeError(`createLumi: 'listener' must be a function.`);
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
        if (destroyed) return;
        configuration.sync();
        const state = getState();
        const previous = lastEmittedState;

        if (previous && state.status === previous.status && state.width === previous.width
            && state.height === previous.height && state.backgroundColor === previous.backgroundColor
            && state.characterColor === previous.characterColor && state.reducedMotion === previous.reducedMotion
            && state.animating === previous.animating) return;

        lastEmittedState = state;
        notifier.notify();
    }

    function getState(): LumiState {
        return {
            status: status,
            width: width,
            height: height,
            backgroundColor: backgroundColor,
            characterColor: characterColor,
            reducedMotion: reducedMotion,
            animating: animating,
        };
    }

    // endregion

    // region ----- Reactive Configuration ---------------------------------------------------------------------------------
    const configuration = createReactiveConfig<LumiReactiveConfig>({
        values: configValues,
        validate: validateConfig,
        canApply: function () {return !destroyed;},
        apply: {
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

    function setBackgroundColor(value: string): void {
        if (backgroundColor === value) return;
        backgroundColor = value;
        configValues.backgroundColor = value;
        syncFrame();
        notify();
    }

    function setCharacterColor(value: string): void {
        if (characterColor === value) return;
        characterColor = value;
        configValues.characterColor = value;
        syncFrame();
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
        stop();
        status = 'error';
        clearRenderer();
        reportError(id, message, error);
        notify();
    }

    // endregion

    // region ----- Rendering ----------------------------------------------------------------------------------------------
    let renderer: LumiRenderer | null = null;
    let width = 0;
    let height = 0;
    let scale = 1;
    let resolution = 1;

    async function loadRenderer(): Promise<void> {
        try {
            const loaded = await rendererFactory({
                canvas: canvas,
                width: Math.max(1, width),
                height: Math.max(1, height),
                resolution: resolution,
            });

            if (destroyed) {
                if (typeof loaded?.destroy === 'function') {
                    loaded.destroy();
                }

                return;
            }

            if (!loaded || typeof loaded.resize !== 'function' || typeof loaded.render !== 'function'
                || typeof loaded.destroy !== 'function') {
                if (typeof loaded?.destroy === 'function') {
                    loaded.destroy();
                }

                throw new TypeError(`renderer must return resize, render, and destroy functions.`);
            }

            renderer = loaded;
            element.appendChild(canvas);
            status = 'ready';
            renderer.resize(Math.max(1, width), Math.max(1, height), resolution);
            syncSize();
        } catch (error) {
            handleFailure('renderer-init-failed', 'Lumi could not start its renderer. Check browser support and reload.', error);
        }
    }

    function syncSize(): void {
        if (destroyed) return;
        const nextWidth = element.clientWidth;
        const nextHeight = element.clientHeight;
        const nextResolution = Math.min(defaultView.devicePixelRatio || 1, 2);
        const changed = width !== nextWidth || height !== nextHeight || resolution !== nextResolution;
        width = nextWidth;
        height = nextHeight;
        resolution = nextResolution;
        scale = Math.min(1, Math.min(width, height) / 280);

        if (renderer && changed) {
            try {
                renderer.resize(Math.max(1, width), Math.max(1, height), resolution);
            } catch (error) {
                handleFailure('render-failed', 'Lumi could not resize its renderer. Reload to try again.', error);
                return;
            }
        }

        syncAnimation();
        notify();
    }

    function syncFrame(): boolean {
        if (destroyed || !renderer || status !== 'ready') {
            return false;
        }

        try {
            pose.backgroundColor = backgroundColor;
            pose.characterColor = characterColor;
            renderer.render(pose);
            return !destroyed;
        } catch (error) {
            handleFailure('render-failed', 'Lumi could not draw its next frame. Reload to try again.', error);
            return false;
        }
    }

    function clearRenderer(): void {
        const current = renderer;
        renderer = null;
        canvas.remove();
        current?.destroy();
    }

    // endregion

    // region ----- Body Geometry ------------------------------------------------------------------------------------------
    const outline: number[] = [];
    const particles: LumiParticle[] = [];
    const grains: LumiGrain[] = [];
    const eyes: LumiEllipse[] = [
        {x: -19, y: -10, radiusX: 5.5, radiusY: 9},
        {x: 19, y: -10, radiusX: 5.5, radiusY: 9},
    ];
    const pose: LumiRenderFrame = {
        backgroundColor: backgroundColor,
        characterColor: characterColor,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        outline: outline,
        eyes: eyes,
        particles: particles,
        solidity: 1,
    };

    function createBody(): void {
        for (let index = 0; index < 128; index++) {
            const point = getBodyPoint(index / 128 * Math.PI * 2, 1);
            outline.push(point.x, point.y);
        }

        for (let index = 0; index < 7000; index++) {
            const radius = Math.sqrt(Math.random());
            const point = getBodyPoint(Math.random() * Math.PI * 2, radius);
            const edge = radius > 0.94;
            const particle: LumiParticle = {
                x: point.x,
                y: point.y,
                radius: 0.665 + Math.random() * 0.63,
                alpha: edge ? 0.35 + Math.random() * 0.5 : 0.7 + Math.random() * 0.3,
            };
            particles.push(particle);
            grains.push({particle: particle, x: point.x, y: point.y, phase: Math.random() * Math.PI * 2, drift: edge ? 1.4 : 0.45});
        }
    }

    function getBodyPoint(angle: number, radius: number) {
        const vertical = Math.sin(angle);

        // A rounded pear with a gently flattened base; both grains and contour share this shape.
        return {
            x: Math.cos(angle) * radius * 72 * (1 + vertical * 0.1),
            y: vertical * radius * (68 - 8 * Math.max(0, vertical) ** 4),
        };
    }

    // endregion

    // region ----- Idle Animation -----------------------------------------------------------------------------------------
    let reducedMotion = motionQuery?.matches ?? false;
    let animating = false;
    let frame: number | null = null;
    let previousTime: number | null = null;
    let elapsed = 0;
    let nextBlink = 1.8 + Math.random() * 1.4;
    let blinkStarted: number | null = null;
    let followupBlink = false;

    function handleMotionChange(): void {
        if (destroyed) return;
        reducedMotion = motionQuery?.matches ?? false;
        blinkStarted = null;
        followupBlink = false;
        nextBlink = elapsed + 2 + Math.random() * 3;
        syncAnimation();
        notify();
    }

    function syncAnimation(): void {
        if (destroyed || status !== 'ready') return;

        if (ownerDocument.hidden || reducedMotion || width === 0 || height === 0) {
            stop();
        } else if (frame === null) {
            animating = true;
            previousTime = null;
            frame = defaultView.requestAnimationFrame(handleFrame);
        }

        applyPose();

        if (!ownerDocument.hidden && width > 0 && height > 0) {
            syncFrame();
        }

        notify();
    }

    function handleFrame(time: number): void {
        frame = null;
        if (destroyed || !animating) return;

        if (previousTime !== null) {
            elapsed += Math.min(Math.max(0, time - previousTime) / 1000, 0.05);
        }

        previousTime = time;
        applyPose();
        if (!syncFrame()) return;
        frame = defaultView.requestAnimationFrame(handleFrame);
    }

    function applyPose(): void {
        const time = reducedMotion ? 0 : elapsed;
        const breath = Math.sin(time * Math.PI * 2 / 4.6) * 0.025;
        pose.x = width / 2;
        pose.y = height / 2 - 60 * breath * scale;
        pose.scaleX = scale * (1 + breath * 0.55);
        pose.scaleY = scale * (1 + breath);
        const openness = reducedMotion ? 1 : syncBlink();
        for (const eye of eyes) eye.radiusY = 9 * openness;

        for (const grain of grains) {
            const drift = reducedMotion ? 0 : grain.drift;
            grain.particle.x = grain.x + Math.sin(time * 0.9 + grain.phase) * drift;
            grain.particle.y = grain.y + Math.cos(time * 0.7 + grain.phase) * drift;
        }
    }

    function syncBlink(): number {
        if (blinkStarted === null && elapsed >= nextBlink) {
            blinkStarted = elapsed;
        }

        if (blinkStarted === null) return 1;
        const progress = (elapsed - blinkStarted) / 0.2;

        if (progress >= 1) {
            blinkStarted = null;

            if (!followupBlink && Math.random() < 0.18) {
                followupBlink = true;
                nextBlink = elapsed + 0.14;
            } else {
                followupBlink = false;
                nextBlink = elapsed + 2.5 + Math.random() * 4;
            }

            return 1;
        }

        const phase = progress < 0.4 ? progress / 0.4 : (1 - progress) / 0.6;
        const closure = phase * phase * (3 - 2 * phase);
        return 1 - closure * 0.94;
    }

    function stop(): void {
        if (frame !== null) {
            defaultView.cancelAnimationFrame(frame);
        }

        frame = null;
        previousTime = null;
        animating = false;
    }

    // endregion

    // region ----- Destroy ------------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;
        destroyed = true;
        status = 'destroyed';
        stop();
        for (const cleanup of cleanups.splice(0)) cleanup();
        notifier.destroy();
        subscribers.clear();
        lastEmittedState = null;
        onChange = undefined;
        onError = undefined;
        configValues.onChange = undefined;
        configValues.onError = undefined;
        reportError = createErrorReporter(undefined);
        clearRenderer();
        grains.length = 0;
        particles.length = 0;
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        destroy: destroy,
    };
}
