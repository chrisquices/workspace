import {callConsumer, createErrorReporter, createNotifier} from 'workspace-packages/ui-engines/shared/core';
import {createReactiveConfig} from 'workspace-packages/ui-engines/shared/reactive-config';
import type {ConfigUpdate} from 'workspace-packages/ui-engines/shared/types';
import type {LumiEllipse, LumiEngine, LumiExpression, LumiFailureId, LumiGrain, LumiOptions, LumiParticle, LumiPoint, LumiReactiveConfig, LumiRenderer, LumiRenderFrame, LumiState} from 'workspace-packages/ui-engines/lumi/types';

export type {LumiConfig, LumiEllipse, LumiEngine, LumiError, LumiExpression, LumiOptions, LumiParticle, LumiReactiveConfig, LumiRenderer, LumiRendererFactory, LumiRendererOptions, LumiRenderFrame, LumiState} from 'workspace-packages/ui-engines/lumi/types';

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
            && state.animating === previous.animating && state.bouncing === previous.bouncing
            && state.moving === previous.moving && state.x === previous.x && state.y === previous.y
            && state.targetX === previous.targetX && state.targetY === previous.targetY
            && state.attentionX === previous.attentionX && state.attentionY === previous.attentionY
            && state.expression === previous.expression) return;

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
            bouncing: bounceStarted !== null,
            moving: targetRatio !== null,
            x: positionRatio.x * width,
            y: positionRatio.y * height,
            targetX: targetRatio === null ? null : targetRatio.x * width,
            targetY: targetRatio === null ? null : targetRatio.y * height,
            attentionX: attentionTarget?.x ?? null,
            attentionY: attentionTarget?.y ?? null,
            expression: expression,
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
        clearMovement();
        resetAttention();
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
        syncMovementBounds();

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
    const eyeContours: number[][] = [[], []];
    const pose: LumiRenderFrame = {
        backgroundColor: backgroundColor,
        characterColor: characterColor,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        outline: outline,
        eyes: eyeContours,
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
        if (reducedMotion) clearMovement();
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
        const wasBouncing = bounceStarted !== null;
        const wasMoving = targetRatio !== null;

        if (previousTime !== null) {
            elapsed += Math.min(Math.max(0, time - previousTime) / 1000, 0.05);
        }

        previousTime = time;
        applyPose();
        if (!syncFrame()) return;
        frame = defaultView.requestAnimationFrame(handleFrame);

        if (wasBouncing !== (bounceStarted !== null) || wasMoving !== (targetRatio !== null)) {
            notify();
        }
    }

    function applyPose(): void {
        const time = reducedMotion ? 0 : elapsed;
        const breath = Math.sin(time * Math.PI * 2 / 4.6) * 0.025;
        syncMovement();
        pose.x = positionRatio.x * width;
        pose.y = positionRatio.y * height - 60 * breath * scale;
        pose.scaleX = scale * (1 + breath * 0.55);
        pose.scaleY = scale * (1 + breath);
        pose.rotation = 0;
        applyBounce();
        const openness = reducedMotion ? 1 : syncBlink();
        applyExpression(openness);
        applyAttention();
        applyEyeContours(openness);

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

    // region ----- Bounce -------------------------------------------------------------------------------------------------
    let bounceStarted: number | null = null;
    const anticipationDuration = 0.18;
    const takeoffDuration = 0.1;
    const flightDuration = 0.54;
    const landingDuration = 0.1;
    const settlingDuration = 0.38;

    function startBounce(): boolean {
        if (destroyed || status !== 'ready' || reducedMotion || ownerDocument.hidden
            || width === 0 || height === 0 || bounceStarted !== null || targetRatio !== null) {
            return false;
        }

        bounceStarted = elapsed;
        notify();
        return true;
    }

    function applyBounce(): void {
        if (bounceStarted === null) return;
        const time = elapsed - bounceStarted;
        const flightStart = anticipationDuration + takeoffDuration;
        const landingStart = flightStart + flightDuration;
        const settlingStart = landingStart + landingDuration;
        let stretch = 1;
        let lift = 0;

        if (targetRatio !== null && time >= flightStart) {
            const progress = Math.min(1, (time - flightStart) / flightDuration);
            const easedProgress = progress * progress * (3 - 2 * progress);
            positionRatio.x = hopFromRatio.x + (hopToRatio.x - hopFromRatio.x) * easedProgress;
            positionRatio.y = hopFromRatio.y + (hopToRatio.y - hopFromRatio.y) * easedProgress;
            pose.x = positionRatio.x * width;
            pose.y = positionRatio.y * height + 60 * scale - 60 * pose.scaleY;
        }

        if (time < anticipationDuration) {
            const progress = time / anticipationDuration;
            stretch = 1 - 0.2 * progress * progress * (3 - 2 * progress);
        } else if (time < flightStart) {
            const progress = (time - anticipationDuration) / takeoffDuration;
            stretch = 0.8 + 0.36 * progress * progress * (3 - 2 * progress);
        } else if (time < landingStart) {
            const progress = (time - flightStart) / flightDuration;

            // Limit the arc to the available headroom, including the stretched body.
            const highestPosition = targetRatio === null ? positionRatio.y : Math.min(hopFromRatio.y, hopToRatio.y);
            const headroom = Math.max(0, highestPosition * height - 100 * scale - 12);
            const jumpHeight = Math.min(52 * scale, headroom);
            lift = 4 * jumpHeight * progress * (1 - progress);
            stretch = 1 + 0.16 * (1 - progress) ** 2 + 0.06 * progress ** 4;
        } else if (time < settlingStart) {
            const progress = (time - landingStart) / landingDuration;
            stretch = 1.06 - 0.28 * Math.sin(progress * Math.PI / 2);
        } else if (time < settlingStart + settlingDuration) {
            const progress = (time - settlingStart) / settlingDuration;
            stretch = 1 - 0.22 * (1 - progress) ** 2 * Math.cos(progress * Math.PI * 3);
        } else {
            bounceStarted = null;
            settleMovement();
            return;
        }

        pose.scaleX /= Math.sqrt(stretch);
        pose.scaleY *= stretch;

        // Keep the bottom of the body on the same baseline during squash and stretch.
        pose.y = positionRatio.y * height + 60 * scale - 60 * pose.scaleY - lift;
    }

    // endregion

    // region ----- Movement -----------------------------------------------------------------------------------------------
    let positionRatio: LumiPoint = {x: 0.5, y: 0.5};
    let targetRatio: LumiPoint | null = null;
    let hopFromRatio: LumiPoint = {x: 0.5, y: 0.5};
    let hopToRatio: LumiPoint = {x: 0.5, y: 0.5};
    let nextHopAt = 0;
    const hopDistance = 120;
    const hopPause = 0.24;

    function startMovement(x: number, y: number): boolean {
        if (destroyed) return false;

        if (typeof x !== 'number' || !Number.isFinite(x)) {
            throw new TypeError(`moveTo: 'x' must be a finite number in host CSS pixels.`);
        }

        if (typeof y !== 'number' || !Number.isFinite(y)) {
            throw new TypeError(`moveTo: 'y' must be a finite number in host CSS pixels.`);
        }

        if (status !== 'ready' || reducedMotion || ownerDocument.hidden || width === 0 || height === 0
            || (bounceStarted !== null && targetRatio === null)) {
            return false;
        }

        const destination = clampPositionRatio({x: x / width, y: y / height});

        if ((targetRatio !== null && getPositionDistance(destination, targetRatio) < 0.001)
            || (targetRatio === null && getPositionDistance(destination, positionRatio) < 0.001)) {
            return false;
        }

        const wasMoving = targetRatio !== null;
        targetRatio = destination;

        if (!wasMoving) {
            nextHopAt = elapsed;
            syncMovement();
        }

        notify();
        return true;
    }

    function syncMovement(): void {
        if (targetRatio === null || bounceStarted !== null || elapsed < nextHopAt
            || reducedMotion || ownerDocument.hidden || width === 0 || height === 0) return;

        const remaining = getPositionDistance(targetRatio, positionRatio);

        if (remaining < 0.001) {
            positionRatio = {...targetRatio};
            targetRatio = null;
            return;
        }

        const fraction = Math.min(1, hopDistance * scale / remaining);
        hopFromRatio = {...positionRatio};
        hopToRatio = {
            x: positionRatio.x + (targetRatio.x - positionRatio.x) * fraction,
            y: positionRatio.y + (targetRatio.y - positionRatio.y) * fraction,
        };
        bounceStarted = elapsed;
    }

    function settleMovement(): void {
        if (targetRatio === null) return;

        if (getPositionDistance(targetRatio, positionRatio) < 0.001) {
            positionRatio = {...targetRatio};
            targetRatio = null;
        } else {
            nextHopAt = elapsed + hopPause;
        }
    }

    function getPositionDistance(first: LumiPoint, second: LumiPoint): number {
        return Math.hypot((first.x - second.x) * width, (first.y - second.y) * height);
    }

    function clampPositionRatio(value: LumiPoint): LumiPoint {
        const horizontalMargin = Math.min(0.5, (88 * scale + 8) / width);
        const topMargin = Math.min(0.5, (100 * scale + 12) / height);
        const bottomMargin = Math.min(0.5, (60 * scale + 12) / height);
        return {
            x: Math.max(horizontalMargin, Math.min(1 - horizontalMargin, value.x)),
            y: Math.max(topMargin, Math.min(1 - bottomMargin, value.y)),
        };
    }

    function syncMovementBounds(): void {
        if (width === 0 || height === 0) return;
        positionRatio = clampPositionRatio(positionRatio);
        hopFromRatio = clampPositionRatio(hopFromRatio);
        hopToRatio = clampPositionRatio(hopToRatio);

        if (targetRatio !== null) {
            targetRatio = clampPositionRatio(targetRatio);
        }
    }

    function clearMovement(): void {
        bounceStarted = null;
        targetRatio = null;
        nextHopAt = 0;
    }

    // endregion

    // region ----- Expressions --------------------------------------------------------------------------------------------
    let expression: LumiExpression = 'neutral';
    let curiosity = 0;
    let happiness = 0;
    let expressionTime = 0;

    function setExpression(value: LumiExpression): boolean {
        if (destroyed) return false;

        if (value !== 'neutral' && value !== 'curious' && value !== 'happy') {
            throw new TypeError(`setExpression: 'expression' must be neutral, curious, or happy.`);
        }

        if (status !== 'ready' || expression === value) {
            return false;
        }

        expression = value;
        if (reducedMotion) syncAnimation();
        notify();
        return true;
    }

    function applyExpression(openness: number): void {
        const delta = Math.max(0, elapsed - expressionTime);
        expressionTime = elapsed;
        const blend = reducedMotion ? 1 : 1 - Math.exp(-delta / 0.16);
        curiosity += ((expression === 'curious' ? 1 : 0) - curiosity) * blend;
        happiness += ((expression === 'happy' ? 1 : 0) - happiness) * blend;

        for (const eye of eyes) {
            eye.radiusX = 5.5 + curiosity * 1.2 + happiness * 1.5;
            eye.radiusY = (9 + curiosity * 2.7 - happiness * 7.5) * openness;
        }

        if (!reducedMotion) {
            const baseline = pose.y + 60 * pose.scaleY;
            pose.scaleX *= 1 - happiness * 0.015;
            pose.scaleY *= 1 + happiness * 0.045;
            pose.y = baseline - 60 * pose.scaleY;
            pose.rotation = curiosity * 0.055 * (bounceStarted === null ? 1 : 0.35);
        }
    }

    function applyEyeContours(openness: number): void {
        for (let index = 0; index < eyes.length; index++) {
            const eye = eyes[index];
            const contour = eyeContours[index];
            contour.length = 0;

            for (let step = 0; step < 48; step++) {
                const angle = step / 48 * Math.PI * 2;
                const horizontal = Math.cos(angle);
                const curve = happiness * 5 * openness * (horizontal * horizontal - 1);
                contour.push(eye.x + horizontal * eye.radiusX, eye.y + Math.sin(angle) * eye.radiusY + curve);
            }
        }
    }

    // endregion

    // region ----- Attention ----------------------------------------------------------------------------------------------
    let attentionTarget: LumiPoint | null = null;
    let gazeX = 0;
    let gazeY = 0;
    let lean = 0;
    let attentionTime = 0;

    function setAttention(x: number, y: number): boolean {
        if (destroyed) return false;

        if (typeof x !== 'number' || !Number.isFinite(x)) {
            throw new TypeError(`lookAt: 'x' must be a finite number in host CSS pixels.`);
        }

        if (typeof y !== 'number' || !Number.isFinite(y)) {
            throw new TypeError(`lookAt: 'y' must be a finite number in host CSS pixels.`);
        }

        if (status !== 'ready' || ownerDocument.hidden || width === 0 || height === 0) {
            return false;
        }

        if (attentionTarget?.x === x && attentionTarget.y === y) {
            return false;
        }

        attentionTarget = {x: x, y: y};
        if (reducedMotion) syncAnimation();
        notify();
        return true;
    }

    function clearAttention(): void {
        if (destroyed || attentionTarget === null) return;
        attentionTarget = null;
        if (reducedMotion) syncAnimation();
        notify();
    }

    function applyAttention(): void {
        let desiredX = 0;
        let desiredY = 0;
        let desiredLean = 0;

        if (attentionTarget) {
            const dx = attentionTarget.x - pose.x;
            const dy = attentionTarget.y - (pose.y - 10 * pose.scaleY);
            const distance = Math.hypot(dx, dy);
            const angle = Math.atan2(dy, dx);
            const strength = Math.min(1, distance / Math.max(100 * scale, 1));
            const proximity = Math.max(0, 1 - distance / Math.max(300 * scale, 1));
            const hopInfluence = bounceStarted === null ? 1 : 0.25;
            desiredX = Math.cos(angle) * strength * 7 * hopInfluence;
            desiredY = Math.sin(angle) * strength * 5 * hopInfluence;
            desiredLean = Math.cos(angle) * strength * proximity * 0.07 * hopInfluence;
        }

        const delta = Math.max(0, elapsed - attentionTime);
        attentionTime = elapsed;
        const blend = reducedMotion ? 1 : 1 - Math.exp(-delta / 0.12);
        gazeX += (desiredX - gazeX) * blend;
        gazeY += (desiredY - gazeY) * blend;
        lean = reducedMotion ? 0 : lean + (desiredLean - lean) * blend;
        if (Math.abs(gazeX) < 0.0001) gazeX = 0;
        if (Math.abs(gazeY) < 0.0001) gazeY = 0;
        if (Math.abs(lean) < 0.0001) lean = 0;
        eyes[0].x = -19 + gazeX;
        eyes[1].x = 19 + gazeX;
        for (const eye of eyes) eye.y = -10 + gazeY;
        pose.rotation += lean;

        // Rotate around the feet so attention does not slide the character along its path.
        pose.x += 60 * pose.scaleY * Math.sin(pose.rotation);
        pose.y += 60 * pose.scaleY * (1 - Math.cos(pose.rotation));
    }

    function resetAttention(): void {
        attentionTarget = null;
        gazeX = 0;
        gazeY = 0;
        lean = 0;
        attentionTime = elapsed;
    }

    // endregion

    // region ----- Destroy ------------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;
        destroyed = true;
        status = 'destroyed';
        clearMovement();
        resetAttention();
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
        bounce: startBounce,
        moveTo: startMovement,
        lookAt: setAttention,
        clearAttention: clearAttention,
        setExpression: setExpression,
        destroy: destroy,
    };
}
