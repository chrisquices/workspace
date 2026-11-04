import {callConsumer, createErrorReporter, createNotifier} from 'workspace-packages/ui-engines/shared/core';
import {createReactiveConfig} from 'workspace-packages/ui-engines/shared/reactive-config';
import {getLumiParticleDestinations} from 'workspace-packages/ui-engines/lumi/geometry';
import {applyLumiParticleMotion, getLumiParticleMotion} from 'workspace-packages/ui-engines/lumi/motion';
import {getLumiBlendedFrame, parseLumiDefinition} from 'workspace-packages/ui-engines/lumi/character';
import {getLumiMatrixProduct, getLumiPartBounds, getLumiSceneFrame, getLumiSceneParticles} from 'workspace-packages/ui-engines/lumi/scene';
import type {ConfigUpdate} from 'workspace-packages/ui-engines/shared/types';
import type {LumiBounds, LumiMatrix, LumiPreparedScene, LumiRenderPart, LumiEllipse, LumiEngine, LumiExpression, LumiFailureId, LumiGrain, LumiMorph, LumiOptions, LumiParticle, LumiPoint, LumiReactiveConfig, LumiRenderer, LumiRenderFrame, LumiState} from 'workspace-packages/ui-engines/lumi/types';

export type {LumiConfig, LumiEllipse, LumiEngine, LumiError, LumiExpression, LumiOptions, LumiParticle, LumiReactiveConfig, LumiRenderer, LumiRendererFactory, LumiRendererOptions, LumiRenderFrame, LumiShapeCommand, LumiShapeInstruction, LumiSceneInstruction, LumiShapeAnimation, LumiShapePart, LumiShapeSize, LumiShapeTransition, LumiState} from 'workspace-packages/ui-engines/lumi/types';

export type {LumiCharacterInstruction, LumiCharacterAbilities} from 'workspace-packages/ui-engines/lumi/types';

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
            && state.expression === previous.expression && state.morphing === previous.morphing
            && state.shape === previous.shape && state.size === previous.size && state.particleCount === previous.particleCount
            && state.partCount === previous.partCount && state.playback === previous.playback && state.fitsViewport === previous.fitsViewport
            && state.expressing === previous.expressing && state.blinking === previous.blinking
            && state.character?.id === previous.character?.id && state.character?.label === previous.character?.label
            && state.abilities.move === previous.abilities.move && state.abilities.bounce === previous.abilities.bounce
            && state.abilities.blink === previous.abilities.blink && state.abilities.attention === previous.abilities.attention
            && state.expressions.length === previous.expressions.length
            && state.expressions.every(function (entry, index) {return entry.id === previous.expressions[index].id && entry.label === previous.expressions[index].label;})
            && state.movementFitsViewport === previous.movementFitsViewport) return;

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
            morphing: morph !== null,
            shape: shape,
            size: morph?.scene.size ?? activeScene?.size ?? 'base',
            particleCount: particles.length,
            partCount: (morph?.scene ?? activeScene)?.parts.length ?? 1,
            playback: playback,
            fitsViewport: fitsViewport,
            movementFitsViewport: hasViewportRoom(getMovementBounds()),
            x: positionRatio.x * width,
            y: positionRatio.y * height,
            targetX: targetRatio === null ? null : targetRatio.x * width,
            targetY: targetRatio === null ? null : targetRatio.y * height,
            attentionX: attentionTarget?.x ?? null,
            attentionY: attentionTarget?.y ?? null,
            expression: expression,
            expressing: expressionFrom !== null,
            blinking: blinkStarted !== null,
            character: getCharacter() ? {id: getCharacter()!.id, label: getCharacter()!.label} : null,
            expressions: getCharacter()?.expressions.map(function (entry) {return {id: entry.id, label: entry.label};})
                ?? (shape === 'body' && !morph ? [{id: 'curious', label: 'Curious'}, {id: 'happy', label: 'Happy'}] : []),
            abilities: getAbilities(),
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
        morph = null;
        clearCharacterPose();
        playback = 'none';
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
        scale = activeScene || morph ? shapeBaseScale : Math.min(1, Math.min(width, height) / 280);
        fitsViewport = activeScene || morph ? hasViewportRoom(activeBounds) : width > 0 && height > 0;
        if (!fitsViewport) clearMovement();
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
    const bodyParticles: LumiPoint[] = [];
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
        parts: [],
        surfaceBounds: {left: -72, top: -68, right: 72, bottom: 60},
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
            bodyParticles.push({x: point.x, y: point.y});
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

    // region ----- Shape Transformation -----------------------------------------------------------------------------------
    let shape: LumiState['shape'] = 'body';
    let morph: LumiMorph | null = null;
    let activeScene: LumiPreparedScene | null = null;
    let shapeBaseScale = 1;
    let activeBounds: LumiBounds = {left: -72, top: -68, right: 72, bottom: 60};
    let fitsViewport = true;
    let playback: LumiState['playback'] = 'none';
    let animationTime = 0;
    let animationPrevious = 0;
    let renderedProgress = -1;

    function applyShape(instruction: unknown): boolean {
        if (destroyed) return false;
        const prepared = parseLumiDefinition(instruction);

        if (status !== 'ready' || ownerDocument.hidden || width === 0 || height === 0
            || morph !== null || bounceStarted !== null || targetRatio !== null) {
            return false;
        }

        const nextScale = Math.min(1, Math.min(width, height) / 280);
        const bounds = prepared.bounds;
        const x = positionRatio.x * width;
        const y = positionRatio.y * height;

        if (x + bounds.left * nextScale < 8 || x + bounds.right * nextScale > width - 8
            || y + bounds.top * nextScale < 8 || y + bounds.bottom * nextScale > height - 8) {
            throw new TypeError(`The requested size and animation need more room at Lumi's position. Move toward the center, enlarge the viewport, or request a smaller size.`);
        }

        const targetCount = Math.round(7000 * prepared.factor * prepared.factor);
        const count = Math.max(particles.length, targetCount);
        const sourceMatrix = getPoseMatrix(nextScale);
        const sourceParts: LumiRenderPart[] = pose.parts.length
            ? pose.parts.map(function (part) {return {paths: part.paths, matrix: getLumiMatrixProduct(sourceMatrix, part.matrix)};})
            : [{matrix: sourceMatrix, paths: [{paint: 'body', points: getContourPoints(pose.outline)},
                ...pose.eyes.map(function (eye) {return {paint: 'cutout' as const, points: getContourPoints(eye)};})]}];
        const targetParts = getLumiSceneFrame(prepared, reducedMotion ? 1 : 0);
        const from = getLumiSceneParticles(sourceParts, count);
        const to = getLumiParticleDestinations(from, getLumiSceneParticles(targetParts, count));
        const motion = getLumiParticleMotion(from, prepared.transition.durationMs);
        const sourceBounds = getLumiPartBounds(sourceParts);
        const sourceScale = shapeBaseScale;

        // All geometry, fitting, and visible-area sampling must succeed before changing the current scene.
        resetAttention();
        clearCharacterPose();
        playback = 'none';
        shapeBaseScale = nextScale;
        scale = nextScale;
        activeBounds = {
            left: Math.min(sourceBounds.left, bounds.left), top: Math.min(sourceBounds.top, bounds.top),
            right: Math.max(sourceBounds.right, bounds.right), bottom: Math.max(sourceBounds.bottom, bounds.bottom),
        };
        fitsViewport = true;
        pose.outline = [];
        pose.eyes = [];
        pose.parts = sourceParts;
        pose.surfaceBounds = sourceBounds;
        setParticleCount(count);
        morph = {started: elapsed, sourceScale: sourceScale, transition: prepared.transition, scene: prepared, parts: targetParts,
            targetCount: targetCount, from: from, to: to, motion: motion};
        syncAnimation();
        return true;
    }

    function getPoseMatrix(unitScale: number): LumiMatrix {
        const cosine = Math.cos(pose.rotation);
        const sine = Math.sin(pose.rotation);
        return [pose.scaleX * cosine / unitScale, pose.scaleX * sine / unitScale,
            -pose.scaleY * sine / unitScale, pose.scaleY * cosine / unitScale,
            (pose.x - positionRatio.x * width) / unitScale, (pose.y - positionRatio.y * height) / unitScale];
    }

    function getContourPoints(contour: readonly number[]): LumiPoint[] {
        const points: LumiPoint[] = [];
        for (let index = 0; index < contour.length; index += 2) points.push({x: contour[index], y: contour[index + 1]});
        return points;
    }

    function setParticleCount(count: number): void {
        while (particles.length < count) {
            particles.push({x: 0, y: 0, radius: 0.665 + Math.random() * 0.63, alpha: 0.7 + Math.random() * 0.3});
        }

        particles.length = count;
    }

    function applyMorph(): void {
        if (morph === null) return;
        const current = morph;
        const transition = current.transition;
        const progress = reducedMotion ? 1 : Math.min(1, (elapsed - current.started) * 1000 / transition.durationMs);
        pose.x = positionRatio.x * width;
        pose.y = positionRatio.y * height;
        pose.scaleX = scale;
        pose.scaleY = scale;
        pose.rotation = 0;

        if (progress >= 1) {
            pose.parts = current.parts;
            pose.surfaceBounds = current.scene.bounds;
            pose.solidity = 1;
            shape = 'custom';
            activeScene = current.scene;
            activeBounds = current.scene.bounds;
            clearCharacterPose();
            characterPose = activeScene.character?.base ?? [];
            setNextBlink();
            setParticleCount(current.targetCount);

            for (let index = 0; index < particles.length; index++) {
                particles[index].x = current.to[index].x;
                particles[index].y = current.to[index].y;
            }

            animationTime = 0;
            animationPrevious = elapsed;
            renderedProgress = -1;
            playback = activeScene.animation ? 'playing' : 'none';
            morph = null;
            syncAuthoredAnimation();
            return;
        }

        const dissolving = progress < transition.dissolveEnd;
        const assembling = progress < transition.assembleEnd;
        const phase = dissolving ? progress / transition.dissolveEnd
            : assembling ? (progress - transition.dissolveEnd) / (transition.assembleEnd - transition.dissolveEnd) : 1;
        pose.solidity = dissolving ? 1 - phase : assembling ? 0 : (progress - transition.assembleEnd) / (1 - transition.assembleEnd);

        if (!assembling) {
            pose.parts = current.parts;
            pose.surfaceBounds = current.scene.bounds;
        }

        const safeScale = Math.max(scale, 0.000001);
        const padding = Math.min(2 * scale, width / 2, height / 2);
        const minimumX = (padding - pose.x) / safeScale;
        const maximumX = (width - padding - pose.x) / safeScale;
        const minimumY = (padding - pose.y) / safeScale;
        const maximumY = (height - padding - pose.y) / safeScale;

        applyLumiParticleMotion(current, particles, progress,
            {left: minimumX, top: minimumY, right: maximumX, bottom: maximumY});
    }

    function syncAuthoredAnimation(): void {
        if (!activeScene) return;
        const animation = activeScene.animation;
        const delta = Math.max(0, elapsed - animationPrevious) * 1000;
        animationPrevious = elapsed;
        let progress = 0;

        if (animation) {
            const total = animation.durationMs * animation.iterations;
            if (playback === 'playing') animationTime += delta;
            if (reducedMotion) animationTime = total;

            if (animationTime >= total) {
                animationTime = total;
                playback = 'finished';
                progress = 1;
            } else {
                progress = (animationTime % animation.durationMs) / animation.durationMs;
            }
        }

        if (progress !== renderedProgress) {
            pose.parts = getLumiSceneFrame(activeScene, progress);
            renderedProgress = progress;
        }
    }

    function startAuthoredAnimation(): boolean {
        if (destroyed || status !== 'ready' || morph || !activeScene?.animation || reducedMotion || !fitsViewport) {
            return false;
        }

        animationTime = 0;
        animationPrevious = elapsed;
        playback = 'playing';
        renderedProgress = -1;
        syncAnimation();
        return true;
    }

    function setAnimationPaused(): boolean {
        if (destroyed || morph || playback !== 'playing') {
            return false;
        }

        playback = 'paused';
        notify();
        return true;
    }

    function resumeAnimation(): boolean {
        if (destroyed || morph || playback !== 'paused' || reducedMotion || !fitsViewport) {
            return false;
        }

        animationPrevious = elapsed;
        playback = 'playing';
        notify();
        return true;
    }

    function resetShape(): boolean {
        if (destroyed || status !== 'ready' || (shape === 'body' && morph === null)) {
            return false;
        }

        if (activeScene?.character) {
            shapeBaseScale = morph?.sourceScale ?? shapeBaseScale;
            morph = null;
            clearCharacterPose();
            clearMovement();
            resetAttention();
            shape = 'custom';
            characterPose = activeScene.character.base;
            activeBounds = activeScene.bounds;
            pose.parts = characterPose;
            pose.surfaceBounds = activeBounds;
            pose.solidity = 1;
            playback = 'none';
            setParticleCount(Math.round(7000 * activeScene.factor * activeScene.factor));
            setNextBlink();
            syncSize();
            return true;
        }

        morph = null;
        activeScene = null;
        clearCharacterPose();
        shape = 'body';
        playback = 'none';
        renderedProgress = -1;
        clearMovement();
        resetAttention();
        pose.outline = outline;
        pose.parts = [];
        pose.eyes = eyeContours;
        pose.solidity = 1;
        particles.length = 0;

        for (let index = 0; index < grains.length; index++) {
            const grain = grains[index];
            grain.x = bodyParticles[index].x;
            grain.y = bodyParticles[index].y;
            particles.push(grain.particle);
        }

        syncSize();
        return true;
    }

    function hasViewportRoom(bounds: LumiBounds): boolean {
        return width > 0 && height > 0
            && Math.max(0, 8 - bounds.left * scale) <= Math.min(width, width - 8 - bounds.right * scale)
            && Math.max(0, 8 - bounds.top * scale) <= Math.min(height, height - 8 - bounds.bottom * scale);
    }

    function getMovementBounds(): LumiBounds {
        if (!activeScene && !morph) {
            return {left: -88, top: -100, right: 88, bottom: 88};
        }

        const baseline = Math.max(0, activeBounds.bottom);
        return {left: Math.min(0, activeBounds.left * 1.14), right: Math.max(0, activeBounds.right * 1.14),
            top: baseline + (Math.min(0, activeBounds.top) - baseline) * 1.16 - 4,
            bottom: baseline + 4};
    }

    function clampScenePose(): void {
        if (!fitsViewport) return;
        const minimumX = 8 - activeBounds.left * pose.scaleX;
        const maximumX = width - 8 - activeBounds.right * pose.scaleX;
        const minimumY = 8 - activeBounds.top * pose.scaleY;
        const maximumY = height - 8 - activeBounds.bottom * pose.scaleY;
        pose.x = Math.max(minimumX, Math.min(maximumX, pose.x));
        pose.y = Math.max(minimumY, Math.min(maximumY, pose.y));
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

        if (ownerDocument.hidden || reducedMotion || !fitsViewport || width === 0 || height === 0) {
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
        const wasMorphing = morph !== null;
        const wasPlayback = playback;
        const wasExpressing = expressionFrom !== null;
        const wasBlinking = blinkStarted !== null;

        if (previousTime !== null) {
            elapsed += Math.min(Math.max(0, time - previousTime) / 1000, 0.05);
        }

        previousTime = time;
        applyPose();
        if (!syncFrame()) return;
        frame = defaultView.requestAnimationFrame(handleFrame);

        if (wasBouncing !== (bounceStarted !== null) || wasMoving !== (targetRatio !== null)
            || wasMorphing !== (morph !== null) || wasPlayback !== playback
            || wasExpressing !== (expressionFrom !== null) || wasBlinking !== (blinkStarted !== null)) {
            notify();
        }
    }

    function applyPose(): void {
        if (morph !== null) {
            applyMorph();
            return;
        }

        if (shape === 'custom') {
            if (!activeScene?.character) syncAuthoredAnimation();
            syncMovement();
            pose.x = positionRatio.x * width;
            pose.y = positionRatio.y * height;
            pose.scaleX = scale;
            pose.scaleY = scale;
            pose.rotation = 0;
            if (activeScene?.character) applyCharacterPose();
            applyBounce();
            clampScenePose();
            return;
        }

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
        const authored = getCharacter()?.abilities.blink;
        const automatic = getCharacter() ? authored?.automatic === true : shape === 'body';

        if (blinkStarted === null && automatic && elapsed >= nextBlink) {
            blinkStarted = elapsed;
        }

        if (blinkStarted === null) return 1;
        const progress = (elapsed - blinkStarted) / ((authored?.durationMs ?? 200) / 1000);

        if (progress >= 1) {
            blinkStarted = null;

            if (!getCharacter() && !followupBlink && Math.random() < 0.18) {
                followupBlink = true;
                nextBlink = elapsed + 0.14;
            } else {
                followupBlink = false;
                setNextBlink();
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
        if (destroyed || !getAbilities().bounce || status !== 'ready' || reducedMotion || ownerDocument.hidden
            || width === 0 || height === 0 || bounceStarted !== null || targetRatio !== null || morph !== null || !fitsViewport || !hasViewportRoom(getMovementBounds())) {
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
        const baseline = shape === 'body' ? 60 : Math.max(0, activeBounds.bottom);
        let stretch = 1;
        let lift = 0;

        if (targetRatio !== null && time >= flightStart) {
            const progress = Math.min(1, (time - flightStart) / flightDuration);
            const easedProgress = progress * progress * (3 - 2 * progress);
            positionRatio.x = hopFromRatio.x + (hopToRatio.x - hopFromRatio.x) * easedProgress;
            positionRatio.y = hopFromRatio.y + (hopToRatio.y - hopFromRatio.y) * easedProgress;
            pose.x = positionRatio.x * width;
            pose.y = positionRatio.y * height + baseline * scale - baseline * pose.scaleY;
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
            const headroom = Math.max(0, highestPosition * height + getMovementBounds().top * scale - 12);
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
        pose.y = positionRatio.y * height + baseline * scale - baseline * pose.scaleY - lift;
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

        if (status !== 'ready' || !getAbilities().move || reducedMotion || ownerDocument.hidden || width === 0 || height === 0
            || (bounceStarted !== null && targetRatio === null) || morph !== null || !fitsViewport || !hasViewportRoom(getMovementBounds())) {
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
        const movementBounds = getMovementBounds();
        const bounds = (activeScene || morph) && !hasViewportRoom(movementBounds) ? activeBounds : movementBounds;
        const minimumX = Math.max(0, (8 - bounds.left * scale) / width);
        const maximumX = Math.min(1, (width - 8 - bounds.right * scale) / width);
        const minimumY = Math.max(0, (8 - bounds.top * scale) / height);
        const maximumY = Math.min(1, (height - 8 - bounds.bottom * scale) / height);
        return {
            x: minimumX > maximumX ? 0.5 : Math.max(minimumX, Math.min(maximumX, value.x)),
            y: minimumY > maximumY ? 0.5 : Math.max(minimumY, Math.min(maximumY, value.y)),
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
    let expression: LumiExpression = null;
    let curiosity = 0;
    let happiness = 0;
    let expressionTime = 0;

    function setExpression(value: LumiExpression): boolean {
        if (destroyed) return false;
        const character = activeScene?.character;

        if (character) {
            const target = value === null ? null : character.expressions.find(function (entry) {return entry.id === value;});

            if (value !== null && !target) {
                throw new TypeError(`setExpression: choose an expression declared by this character, or null for its base pose.`);
            }

            if (status !== 'ready' || morph || expression === value || !fitsViewport) {
                return false;
            }

            expressionFrom = characterPose;
            expressionTarget = target?.frame ?? character.base;
            expressionDuration = (target?.durationMs ?? 260) / 1000;
            expressionEasing = target?.easing ?? 'smoothstep';
            expressionStarted = elapsed;
            expression = value;
            syncAnimation();
            return true;
        }

        if (value !== null && value !== 'curious' && value !== 'happy') {
            throw new TypeError(`setExpression: the original body supports curious, happy, or null for its base pose.`);
        }

        if (status !== 'ready' || expression === value || morph !== null || shape !== 'body') {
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

        if (status !== 'ready' || ownerDocument.hidden || width === 0 || height === 0 || morph !== null || !getAbilities().attention) {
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
        const baseline = shape === 'body' ? 60 : Math.max(0, activeBounds.bottom);
        pose.x += baseline * pose.scaleY * Math.sin(pose.rotation);
        pose.y += baseline * pose.scaleY * (1 - Math.cos(pose.rotation));
    }

    function resetAttention(): void {
        attentionTarget = null;
        gazeX = 0;
        gazeY = 0;
        lean = 0;
        attentionTime = elapsed;
    }

    // endregion

    // region ----- Character Poses ----------------------------------------------------------------------------------------
    let characterPose: LumiRenderPart[] = [];
    let expressionFrom: LumiRenderPart[] | null = null;
    let expressionTarget: LumiRenderPart[] = [];
    let expressionStarted = 0;
    let expressionDuration = 0.26;
    let expressionEasing = 'smoothstep';

    function getCharacter() {
        return (morph?.scene ?? activeScene)?.character ?? null;
    }

    function getAbilities(): LumiState['abilities'] {
        const character = getCharacter();

        if (character) return {move: character.abilities.move, bounce: character.abilities.bounce,
            blink: Boolean(character.abilities.blink), attention: Boolean(character.abilities.attention)};

        return {move: true, bounce: true, blink: shape === 'body' && !morph, attention: shape === 'body' && !morph};
    }

    function clearCharacterPose(): void {
        expression = null;
        expressionFrom = null;
        expressionTarget = [];
        characterPose = [];
        blinkStarted = null;
        followupBlink = false;
    }

    function setNextBlink(): void {
        const interval = getCharacter()?.abilities.blink?.intervalMs ?? [2500, 6500];
        nextBlink = elapsed + (interval[0] + Math.random() * (interval[1] - interval[0])) / 1000;
    }

    function startBlink(): boolean {
        if (destroyed || status !== 'ready' || morph || reducedMotion || ownerDocument.hidden || !fitsViewport
            || !getAbilities().blink || blinkStarted !== null) return false;

        blinkStarted = elapsed;
        notify();
        return true;
    }

    function applyCharacterPose(): void {
        const character = activeScene?.character;
        if (!character || !activeScene) return;

        if (expressionFrom) {
            const time = reducedMotion ? 1 : Math.min(1, (elapsed - expressionStarted) / expressionDuration);
            const eased = expressionEasing === 'smoothstep' ? time * time * (3 - 2 * time) : time;
            characterPose = getLumiBlendedFrame(expressionFrom, expressionTarget, eased);
            if (time >= 1) expressionFrom = null;
        }

        const breathing = character.abilities.breathing;

        if (breathing && !reducedMotion) {
            const breath = Math.sin(elapsed * 1000 / breathing.periodMs * Math.PI * 2) * breathing.amplitude;
            pose.y -= activeBounds.bottom * breath * scale;
            pose.scaleX *= 1 + breath * 0.55;
            pose.scaleY *= 1 + breath;
        }

        const attention = character.abilities.attention;
        if (attention) applyAttention();
        const blink = character.abilities.blink;
        const openness = blink && !reducedMotion ? syncBlink() : 1;
        pose.parts = characterPose;

        if (openness === 1 && (!attention || (gazeX === 0 && gazeY === 0))) {
            return;
        }

        pose.parts = characterPose.map(function (part, index) {
            const definition = activeScene!.parts[index];
            const closes = blink?.parts.includes(definition.id) ? openness : 1;
            const follows = attention?.parts.includes(definition.id) ?? false;
            if (closes === 1 && !follows) return part;
            const matrix = getLumiMatrixProduct(part.matrix, [1, 0, 0, closes, 0, definition.pivot.y * (1 - closes)]);

            if (follows && attention) {
                matrix[4] += gazeX / 7 * attention.range[0] * 1.44 * activeScene!.factor;
                matrix[5] += gazeY / 5 * attention.range[1] * 1.44 * activeScene!.factor;
            }

            return {paths: part.paths, matrix: matrix};
        });
    }

    // endregion

    // region ----- Destroy ------------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;
        destroyed = true;
        status = 'destroyed';
        morph = null;
        activeScene = null;
        clearCharacterPose();
        playback = 'none';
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
        bodyParticles.length = 0;
        particles.length = 0;
        outline.length = 0;
        pose.outline = [];
        pose.parts = [];
        pose.eyes = [];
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
        blink: startBlink,
        applyShape: applyShape,
        resetShape: resetShape,
        replayAnimation: startAuthoredAnimation,
        pauseAnimation: setAnimationPaused,
        resumeAnimation: resumeAnimation,
        destroy: destroy,
    };
}
