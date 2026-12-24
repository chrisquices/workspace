import { callConsumer, createNotifier } from "#headless/core/index.js";
import { getPartigenParticleDestinations } from "#headless/partigen/geometry.js";
import { applyPartigenParticleMotion, getPartigenParticleMotion } from "#headless/partigen/motion.js";
import { getPartigenBlendedFrame, parsePartigenDefinition } from "#headless/partigen/character.js";
import { getPartigenMatrixProduct, getPartigenPartBounds, getPartigenSceneFrame, getPartigenSceneParticles } from "#headless/partigen/scene.js";
import type { PartigenBounds, PartigenMatrix, PartigenPreparedScene, PartigenRenderPart, PartigenEllipse, PartigenExpression, PartigenGrain, PartigenMorph, PartigenObjectRuntimeOptions, PartigenObjectRuntime, PartigenParticle, PartigenPoint, PartigenRenderFrame, PartigenState } from "#headless/partigen/types.js";

/** One object's simulation. Its scene supplies the environment, clock, and rendering. */
export function getPartigenObjectRuntime(options: PartigenObjectRuntimeOptions): PartigenObjectRuntime {
    const { environment: environment, id: id, onChange: onChange, invalidate: invalidate } = options;
    let initialDefinition: PartigenPreparedScene | null = options.definition;
    let backgroundColor = environment.backgroundColor;
    let characterColor = environment.characterColor;
    let layer = options.layer;
    let destroyed = false;
    let status: PartigenState["status"] = "ready";

    function init(): void {
        createBody();

        activeScene = initialDefinition!;
        initialDefinition = null;
        activeBounds = activeScene.bounds;
        shape = "custom";
        shapeBaseScale = scale;
        characterPose = activeScene.character?.base ?? [];
        pose.outline = [];
        pose.eyes = [];
        pose.surfaceBounds = activeBounds;
        const initialProgress = reducedMotion ? 1 : 0;

        pose.parts = activeScene.character ? characterPose : getPartigenSceneFrame(activeScene, initialProgress);
        playback = activeScene.animation ? "playing" : "none";

        setParticleCount(Math.round(7000 * activeScene.factor * activeScene.factor));
        setNextBlink();
        syncSize();
    }

    // region --- State ------------------------------------------------------------------------------------------------
    const notifier = createNotifier<PartigenState, number>(getState);
    const subscribers = new Map<(state: PartigenState) => void, () => void>();
    let lastEmittedState: PartigenState | null = null;

    function subscribe(listener: (state: PartigenState) => void): () => void {
        if (destroyed) return function unsubscribe() {};

        if (typeof listener !== "function") {
            throw new TypeError(`createPartigen: 'listener' must be a function.`);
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
        if (destroyed) return;

        const state = getState();
        const previous = lastEmittedState;

        if (previous && state.layer === previous.layer && state.label === previous.label && state.status === previous.status && state.width === previous.width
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
            && state.expressions.every(function (entry, index) { return entry.id === previous.expressions[index].id && entry.label === previous.expressions[index].label; })
            && state.movementFitsViewport === previous.movementFitsViewport) {
            return;
        }

        lastEmittedState = state;

        notifier.notify();

        if (!destroyed) onChange();
    }

    function getState(): PartigenState {
        const target = targetRatio;

        return {
            id: id,
            label: getCharacter()?.label ?? "Shape",
            layer: layer,
            bounds: getBounds(),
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
            size: morph?.scene.size ?? activeScene?.size ?? "base",
            particleCount: particles.length,
            partCount: (morph?.scene ?? activeScene)?.parts.length ?? 1,
            playback: playback,
            fitsViewport: fitsViewport,
            movementFitsViewport: hasViewportRoom(getMovementBounds()),
            x: positionRatio.x * width,
            y: positionRatio.y * height,
            targetX: target === null ? null : target.x * width,
            targetY: target === null ? null : target.y * height,
            attentionX: attentionTarget?.x ?? null,
            attentionY: attentionTarget?.y ?? null,
            expression: expression,
            expressing: expressionFrom !== null,
            blinking: blinkStarted !== null,
            character: getCharacter()
                ? {
                        id: getCharacter()!.id,
                        label: getCharacter()!.label,
                    }
                : null,
            expressions: getCharacter()?.expressions.map(function (entry) {
                return {
                    id: entry.id,
                    label: entry.label,
                };
            })
            ?? (shape === "body" && !morph
                ? [
                        {
                            id: "curious",
                            label: "Curious",
                        },
                        {
                            id: "happy",
                            label: "Happy",
                        },
                    ]
                : []),
            abilities: getAbilities(),
        };
    }

    // endregion

    // region --- Rendering --------------------------------------------------------------------------------------------
    let width = environment.width;
    let height = environment.height;
    let scale = Math.min(1, Math.min(width, height) / 280);

    function syncEnvironment(): void {
        if (destroyed) return;

        backgroundColor = environment.backgroundColor;
        characterColor = environment.characterColor;

        if (reducedMotion !== environment.reducedMotion) {
            reducedMotion = environment.reducedMotion;

            if (reducedMotion) {
                clearMovement();
            }

            blinkStarted = null;
            followupBlink = false;

            setNextBlink();
        }

        syncSize();
    }

    function syncSize(): void {
        if (destroyed) return;

        width = environment.width;
        height = environment.height;
        scale = activeScene || morph ? shapeBaseScale : Math.min(1, Math.min(width, height) / 280);
        fitsViewport = activeScene || morph ? hasViewportRoom(activeBounds) : width > 0 && height > 0;

        if (!fitsViewport && width > 0 && height > 0) {
            clearMovement();
        }

        syncMovementBounds();
        syncAnimation();
    }

    function syncFrame(): boolean {
        if (destroyed || status !== "ready") return false;

        pose.backgroundColor = backgroundColor;
        pose.characterColor = characterColor;

        invalidate();

        return !destroyed;
    }

    function getFrame(): PartigenRenderFrame {
        return pose;
    }

    function isAnimating(): boolean {
        return animating;
    }

    function getBounds(): PartigenBounds {
        const local = {
            left: pose.surfaceBounds.left,
            top: pose.surfaceBounds.top,
            right: pose.surfaceBounds.right,
            bottom: pose.surfaceBounds.bottom,
        };

        if (pose.solidity < 1) {
            for (const particle of particles) {
                local.left = Math.min(local.left, particle.x - particle.radius);
                local.right = Math.max(local.right, particle.x + particle.radius);
                local.top = Math.min(local.top, particle.y - particle.radius);
                local.bottom = Math.max(local.bottom, particle.y + particle.radius);
            }
        }

        const cosine = Math.cos(pose.rotation);
        const sine = Math.sin(pose.rotation);
        const bounds = {
            left: Infinity,
            top: Infinity,
            right: -Infinity,
            bottom: -Infinity,
        };

        for (const x of [local.left, local.right]) {
            for (const y of [local.top, local.bottom]) {
                const worldX = pose.x + x * pose.scaleX * cosine - y * pose.scaleY * sine;
                const worldY = pose.y + x * pose.scaleX * sine + y * pose.scaleY * cosine;

                bounds.left = Math.min(bounds.left, worldX);
                bounds.right = Math.max(bounds.right, worldX);
                bounds.top = Math.min(bounds.top, worldY);
                bounds.bottom = Math.max(bounds.bottom, worldY);
            }
        }

        return bounds;
    }

    function setLayer(value: number): boolean {
        if (destroyed) return false;

        if (!Number.isSafeInteger(value)) {
            throw new TypeError(`layer must be a safe integer.`);
        }

        if (layer === value) return false;

        layer = value;

        notify();
        invalidate();

        return true;
    }

    // endregion

    // region --- Body Geometry ----------------------------------------------------------------------------------------
    const outline: number[] = [];
    const particles: PartigenParticle[] = [];
    const grains: PartigenGrain[] = [];
    const bodyParticles: PartigenPoint[] = [];
    const eyes: PartigenEllipse[] = [
        {
            x: -19,
            y: -10,
            radiusX: 5.5,
            radiusY: 9,
        },
        {
            x: 19,
            y: -10,
            radiusX: 5.5,
            radiusY: 9,
        },
    ];
    const eyeContours: number[][] = [
        [],
        [],
    ];
    const pose: PartigenRenderFrame = {
        backgroundColor: backgroundColor,
        characterColor: characterColor,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        outline: outline,
        parts: [],
        surfaceBounds: {
            left: -72,
            top: -68,
            right: 72,
            bottom: 60,
        },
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
            const particle: PartigenParticle = {
                x: point.x,
                y: point.y,
                radius: 0.665 + Math.random() * 0.63,
                alpha: edge ? 0.35 + Math.random() * 0.5 : 0.7 + Math.random() * 0.3,
            };

            particles.push(particle);
            bodyParticles.push({
                x: point.x,
                y: point.y,
            });
            grains.push({
                particle: particle,
                x: point.x,
                y: point.y,
                phase: Math.random() * Math.PI * 2,
                drift: edge ? 1.4 : 0.45,
            });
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

    // region --- Shape Transformation ---------------------------------------------------------------------------------
    let shape: PartigenState["shape"] = "body";
    let morph: PartigenMorph | null = null;
    let activeScene: PartigenPreparedScene | null = null;
    let shapeBaseScale = 1;
    let activeBounds: PartigenBounds = {
        left: -72,
        top: -68,
        right: 72,
        bottom: 60,
    };
    let fitsViewport = true;
    let playback: PartigenState["playback"] = "none";
    let animationTime = 0;
    let animationPrevious = 0;
    let renderedProgress = -1;

    function applyShape(instruction: unknown): boolean {
        if (destroyed) return false;

        const prepared = parsePartigenDefinition(instruction);

        if (status !== "ready" || environment.hidden || width === 0 || height === 0
            || morph !== null || bounceStarted !== null || targetRatio !== null) {
            return false;
        }

        const nextScale = Math.min(1, Math.min(width, height) / 280);
        const bounds = prepared.bounds;
        const x = positionRatio.x * width;
        const y = positionRatio.y * height;

        if (x + bounds.left * nextScale < 8 || x + bounds.right * nextScale > width - 8
            || y + bounds.top * nextScale < 8 || y + bounds.bottom * nextScale > height - 8) {
            throw new TypeError(`The requested size and animation need more room at Partigen's position. Move toward the center, enlarge the viewport, or request a smaller size.`);
        }

        const targetCount = Math.round(7000 * prepared.factor * prepared.factor);
        const count = Math.max(particles.length, targetCount);
        const sourceMatrix = getPoseMatrix(nextScale);
        const sourceParts: PartigenRenderPart[] = pose.parts.length
            ? pose.parts.map(function (part) {
                    return {
                        paths: part.paths,
                        matrix: getPartigenMatrixProduct(sourceMatrix, part.matrix),
                    };
                })
            : [
                    {
                        matrix: sourceMatrix,
                        paths: [
                            {
                                paint: "body",
                                points: getContourPoints(pose.outline),
                            },
                            ...pose.eyes.map(function (eye) {
                                return {
                                    paint: "cutout" as const,
                                    points: getContourPoints(eye),
                                };
                            }),
                        ],
                    },
                ];
        const targetParts = getPartigenSceneFrame(prepared, reducedMotion ? 1 : 0);
        const from = getPartigenSceneParticles(sourceParts, count);
        const to = getPartigenParticleDestinations(from, getPartigenSceneParticles(targetParts, count));
        const motion = getPartigenParticleMotion(from, prepared.transition.durationMs);
        const sourceBounds = getPartigenPartBounds(sourceParts);
        const sourceScale = shapeBaseScale;

        // All geometry, fitting, and visible-area sampling must succeed before changing the current scene.
        resetAttention();
        clearCharacterPose();

        playback = "none";
        shapeBaseScale = nextScale;
        scale = nextScale;
        activeBounds = {
            left: Math.min(sourceBounds.left, bounds.left),
            top: Math.min(sourceBounds.top, bounds.top),
            right: Math.max(sourceBounds.right, bounds.right),
            bottom: Math.max(sourceBounds.bottom, bounds.bottom),
        };
        fitsViewport = true;
        pose.outline = [];
        pose.eyes = [];
        pose.parts = sourceParts;
        pose.surfaceBounds = sourceBounds;

        setParticleCount(count);

        morph = {
            started: elapsed,
            sourceScale: sourceScale,
            transition: prepared.transition,
            scene: prepared,
            parts: targetParts,
            targetCount: targetCount,
            from: from,
            to: to,
            motion: motion,
        };

        syncAnimation();

        return true;
    }

    function getPoseMatrix(unitScale: number): PartigenMatrix {
        const cosine = Math.cos(pose.rotation);
        const sine = Math.sin(pose.rotation);

        return [
            pose.scaleX * cosine / unitScale,
            pose.scaleX * sine / unitScale,
            -pose.scaleY * sine / unitScale,
            pose.scaleY * cosine / unitScale,
            (pose.x - positionRatio.x * width) / unitScale,
            (pose.y - positionRatio.y * height) / unitScale,
        ];
    }

    function getContourPoints(contour: readonly number[]): PartigenPoint[] {
        const points: PartigenPoint[] = [];

        for (let index = 0; index < contour.length; index += 2) points.push({
            x: contour[index],
            y: contour[index + 1],
        });

        return points;
    }

    function setParticleCount(count: number): void {
        while (particles.length < count) {
            particles.push({
                x: 0,
                y: 0,
                radius: 0.665 + Math.random() * 0.63,
                alpha: 0.7 + Math.random() * 0.3,
            });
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
            shape = "custom";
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
            playback = activeScene.animation ? "playing" : "none";
            morph = null;

            syncAuthoredAnimation();

            return;
        }

        const dissolving = progress < transition.dissolveEnd;
        const assembling = progress < transition.assembleEnd;
        let phase;

        if (dissolving) {
            phase = progress / transition.dissolveEnd;
        } else if (assembling) {
            phase = (progress - transition.dissolveEnd) / (transition.assembleEnd - transition.dissolveEnd);
        } else {
            phase = 1;
        }

        if (dissolving) {
            pose.solidity = 1 - phase;
        } else if (assembling) {
            pose.solidity = 0;
        } else {
            pose.solidity = (progress - transition.assembleEnd) / (1 - transition.assembleEnd);
        }

        if (!assembling) {
            pose.parts = current.parts;
            pose.surfaceBounds = current.scene.bounds;
        }

        const base = parseInt(characterColor.slice(1), 16);
        const blend = Math.max(0, Math.min(1, (progress - transition.dissolveEnd) / (transition.assembleEnd - transition.dissolveEnd)));

        for (let i = 0; i < particles.length; i++) {
            const source = current.from[i].color ?? base;
            const target = current.to[i].color ?? base;
            const r = Math.round((source >>> 16) * (1 - blend) + (target >>> 16) * blend);
            const g = Math.round(((source >>> 8) & 255) * (1 - blend) + ((target >>> 8) & 255) * blend);
            const b = Math.round((source & 255) * (1 - blend) + (target & 255) * blend);

            particles[i].color = (r << 16) | (g << 8) | b;
        }

        const safeScale = Math.max(scale, 0.000001);
        const padding = Math.min(2 * scale, width / 2, height / 2);
        const minimumX = (padding - pose.x) / safeScale;
        const maximumX = (width - padding - pose.x) / safeScale;
        const minimumY = (padding - pose.y) / safeScale;
        const maximumY = (height - padding - pose.y) / safeScale;

        applyPartigenParticleMotion(current, particles, progress,
            {
                left: minimumX,
                top: minimumY,
                right: maximumX,
                bottom: maximumY,
            });
    }

    function syncAuthoredAnimation(): void {
        if (!activeScene) return;

        const animation = activeScene.animation;
        const delta = Math.max(0, elapsed - animationPrevious) * 1000;

        animationPrevious = elapsed;
        let progress = 0;

        if (animation) {
            const total = animation.durationMs * animation.iterations;

            if (playback === "playing") {
                animationTime += delta;
            }

            if (reducedMotion) animationTime = total;

            if (animationTime >= total) {
                animationTime = total;
                playback = "finished";
                progress = 1;
            } else {
                progress = (animationTime % animation.durationMs) / animation.durationMs;
            }
        }

        if (progress !== renderedProgress) {
            pose.parts = getPartigenSceneFrame(activeScene, progress);
            renderedProgress = progress;
        }
    }

    function startAuthoredAnimation(): boolean {
        if (destroyed || status !== "ready" || morph || !activeScene?.animation || reducedMotion || !fitsViewport) {
            return false;
        }

        animationTime = 0;
        animationPrevious = elapsed;
        playback = "playing";
        renderedProgress = -1;

        syncAnimation();

        return true;
    }

    function setAnimationPaused(): boolean {
        if (destroyed || morph || playback !== "playing") {
            return false;
        }

        playback = "paused";

        notify();

        return true;
    }

    function resumeAnimation(): boolean {
        if (destroyed || morph || playback !== "paused" || reducedMotion || !fitsViewport) {
            return false;
        }

        animationPrevious = elapsed;
        playback = "playing";

        notify();

        return true;
    }

    function resetShape(): boolean {
        if (destroyed || status !== "ready" || (shape === "body" && morph === null)) {
            return false;
        }

        if (activeScene?.character) {
            shapeBaseScale = morph?.sourceScale ?? shapeBaseScale;
            morph = null;

            clearCharacterPose();
            clearMovement();
            resetAttention();

            shape = "custom";
            characterPose = activeScene.character.base;
            activeBounds = activeScene.bounds;
            pose.parts = characterPose;
            pose.surfaceBounds = activeBounds;
            pose.solidity = 1;
            playback = "none";

            setParticleCount(Math.round(7000 * activeScene.factor * activeScene.factor));
            setNextBlink();
            syncSize();

            return true;
        }

        morph = null;
        activeScene = null;

        clearCharacterPose();

        shape = "body";
        playback = "none";
        renderedProgress = -1;

        clearMovement();
        resetAttention();

        pose.outline = outline;
        pose.parts = [];
        pose.eyes = eyeContours;
        activeBounds = {
            left: -72,
            top: -68,
            right: 72,
            bottom: 60,
        };
        pose.surfaceBounds = activeBounds;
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

    function hasViewportRoom(bounds: PartigenBounds): boolean {
        return width > 0 && height > 0
            && Math.max(0, 8 - bounds.left * scale) <= Math.min(width, width - 8 - bounds.right * scale)
            && Math.max(0, 8 - bounds.top * scale) <= Math.min(height, height - 8 - bounds.bottom * scale);
    }

    function getMovementBounds(): PartigenBounds {
        if (!activeScene && !morph) {
            return {
                left: -88,
                top: -100,
                right: 88,
                bottom: 88,
            };
        }

        const baseline = Math.max(0, activeBounds.bottom);

        return {
            left: Math.min(0, activeBounds.left * 1.14),
            right: Math.max(0, activeBounds.right * 1.14),
            top: baseline + (Math.min(0, activeBounds.top) - baseline) * 1.16 - 4,
            bottom: baseline + 4,
        };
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

    // region --- Idle Animation ---------------------------------------------------------------------------------------
    let reducedMotion = environment.reducedMotion;
    let animating = false;
    let elapsed = 0;
    let nextBlink = 1.8 + Math.random() * 1.4;
    let blinkStarted: number | null = null;
    let followupBlink = false;

    function syncAnimation(): void {
        if (destroyed || status !== "ready") return;

        animating = !environment.hidden && !reducedMotion && fitsViewport && width > 0 && height > 0;
        if (width > 0 && height > 0) applyPose();

        syncFrame();
        notify();
    }

    function applyFrame(delta: number): void {
        if (destroyed || !animating) return;

        const wasBouncing = bounceStarted !== null;
        const wasMoving = targetRatio !== null;

        const wasMorphing = morph !== null;
        const wasPlayback = playback;
        const wasExpressing = expressionFrom !== null;
        const wasBlinking = blinkStarted !== null;

        elapsed += delta;

        applyPose();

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

        if (shape === "custom") {
            if (!activeScene?.character) {
                syncAuthoredAnimation();
            }

            syncMovement();

            pose.x = positionRatio.x * width;
            pose.y = positionRatio.y * height;
            pose.scaleX = scale;
            pose.scaleY = scale;
            pose.rotation = 0;

            if (activeScene?.character) {
                applyCharacterPose();
            }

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
        const automatic = getCharacter() ? authored?.automatic === true : shape === "body";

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
        animating = false;
    }

    // endregion

    // region --- Bounce -----------------------------------------------------------------------------------------------
    let bounceStarted: number | null = null;
    const anticipationDuration = 0.18;
    const takeoffDuration = 0.1;
    const flightDuration = 0.54;
    const landingDuration = 0.1;
    const settlingDuration = 0.38;

    function startBounce(): boolean {
        if (destroyed || !getAbilities().bounce || status !== "ready" || reducedMotion || environment.hidden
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
        const baseline = shape === "body" ? 60 : Math.max(0, activeBounds.bottom);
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

    // region --- Movement ---------------------------------------------------------------------------------------------
    let positionRatio: PartigenPoint = {
        x: options.x / width,
        y: options.y / height,
    };
    let targetRatio: PartigenPoint | null = null;
    let hopFromRatio: PartigenPoint = {
        x: 0.5,
        y: 0.5,
    };
    let hopToRatio: PartigenPoint = {
        x: 0.5,
        y: 0.5,
    };
    let nextHopAt = 0;
    const hopDistance = 120;
    const hopPause = 0.24;

    function startMovement(x: number, y: number): boolean {
        if (destroyed) return false;

        if (typeof x !== "number" || !Number.isFinite(x)) {
            throw new TypeError(`moveTo: 'x' must be a finite number in host CSS pixels.`);
        }

        if (typeof y !== "number" || !Number.isFinite(y)) {
            throw new TypeError(`moveTo: 'y' must be a finite number in host CSS pixels.`);
        }

        if (status !== "ready" || !getAbilities().move || reducedMotion || environment.hidden || width === 0 || height === 0
            || (bounceStarted !== null && targetRatio === null) || morph !== null || !fitsViewport || !hasViewportRoom(getMovementBounds())) {
            return false;
        }

        const destination = clampPositionRatio({
            x: x / width,
            y: y / height,
        });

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
            || reducedMotion || environment.hidden || width === 0 || height === 0) {
            return;
        }

        const remaining = getPositionDistance(targetRatio, positionRatio);

        if (remaining < 0.001) {
            positionRatio = {
                x: targetRatio.x,
                y: targetRatio.y,
            };
            targetRatio = null;
            return;
        }

        const fraction = Math.min(1, hopDistance * scale / remaining);

        hopFromRatio = {
            x: positionRatio.x,
            y: positionRatio.y,
        };
        hopToRatio = {
            x: positionRatio.x + (targetRatio.x - positionRatio.x) * fraction,
            y: positionRatio.y + (targetRatio.y - positionRatio.y) * fraction,
        };
        bounceStarted = elapsed;
    }

    function settleMovement(): void {
        if (targetRatio === null) return;

        if (getPositionDistance(targetRatio, positionRatio) < 0.001) {
            positionRatio = {
                x: targetRatio.x,
                y: targetRatio.y,
            };
            targetRatio = null;
        } else {
            nextHopAt = elapsed + hopPause;
        }
    }

    function getPositionDistance(first: PartigenPoint, second: PartigenPoint): number {
        return Math.hypot((first.x - second.x) * width, (first.y - second.y) * height);
    }

    function clampPositionRatio(value: PartigenPoint): PartigenPoint {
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

    // region --- Expressions ------------------------------------------------------------------------------------------
    let expression: PartigenExpression = null;
    let curiosity = 0;
    let happiness = 0;
    let expressionTime = 0;

    function setExpression(value: PartigenExpression): boolean {
        if (destroyed) return false;

        const character = activeScene?.character;

        if (character) {
            const target = value === null ? null : character.expressions.find(function (entry) { return entry.id === value; });

            if (value !== null && !target) {
                throw new TypeError(`setExpression: choose an expression declared by this character, or null for its base pose.`);
            }

            if (status !== "ready" || morph || expression === value || !fitsViewport) {
                return false;
            }

            expressionFrom = characterPose;
            expressionTarget = target?.frame ?? character.base;
            expressionDuration = (target?.durationMs ?? 260) / 1000;
            expressionEasing = target?.easing ?? "smoothstep";
            expressionStarted = elapsed;
            expression = value;

            syncAnimation();

            return true;
        }

        if (value !== null && value !== "curious" && value !== "happy") {
            throw new TypeError(`setExpression: the original body supports curious, happy, or null for its base pose.`);
        }

        if (status !== "ready" || expression === value || morph !== null || shape !== "body") {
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

        curiosity += ((expression === "curious" ? 1 : 0) - curiosity) * blend;
        happiness += ((expression === "happy" ? 1 : 0) - happiness) * blend;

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

    // region --- Attention --------------------------------------------------------------------------------------------
    let attentionTarget: PartigenPoint | null = null;
    let gazeX = 0;
    let gazeY = 0;
    let lean = 0;
    let attentionTime = 0;

    function setAttention(x: number, y: number): boolean {
        if (destroyed) return false;

        if (typeof x !== "number" || !Number.isFinite(x)) {
            throw new TypeError(`lookAt: 'x' must be a finite number in host CSS pixels.`);
        }

        if (typeof y !== "number" || !Number.isFinite(y)) {
            throw new TypeError(`lookAt: 'y' must be a finite number in host CSS pixels.`);
        }

        if (status !== "ready" || environment.hidden || width === 0 || height === 0 || morph !== null || !getAbilities().attention) {
            return false;
        }

        if (attentionTarget?.x === x && attentionTarget.y === y) {
            return false;
        }

        attentionTarget = {
            x: x,
            y: y,
        };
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
        const baseline = shape === "body" ? 60 : Math.max(0, activeBounds.bottom);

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

    // region --- Character Poses --------------------------------------------------------------------------------------
    let characterPose: PartigenRenderPart[] = [];
    let expressionFrom: PartigenRenderPart[] | null = null;
    let expressionTarget: PartigenRenderPart[] = [];
    let expressionStarted = 0;
    let expressionDuration = 0.26;
    let expressionEasing = "smoothstep";

    function getCharacter() {
        return (morph?.scene ?? activeScene)?.character ?? null;
    }

    function getAbilities(): PartigenState["abilities"] {
        const character = getCharacter();

        if (character) {
            return {
                move: character.abilities.move,
                bounce: character.abilities.bounce,
                blink: Boolean(character.abilities.blink),
                attention: Boolean(character.abilities.attention),
            };
        }

        return {
            move: true,
            bounce: true,
            blink: shape === "body" && !morph,
            attention: shape === "body" && !morph,
        };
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
        if (destroyed || status !== "ready" || morph || reducedMotion || environment.hidden || !fitsViewport
            || !getAbilities().blink || blinkStarted !== null) {
            return false;
        }

        blinkStarted = elapsed;

        notify();

        return true;
    }

    function applyCharacterPose(): void {
        const character = activeScene?.character;

        if (!character || !activeScene) return;

        if (expressionFrom) {
            const time = reducedMotion ? 1 : Math.min(1, (elapsed - expressionStarted) / expressionDuration);
            const eased = expressionEasing === "smoothstep" ? time * time * (3 - 2 * time) : time;

            characterPose = getPartigenBlendedFrame(expressionFrom, expressionTarget, eased);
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

            const matrix = getPartigenMatrixProduct(part.matrix, [1, 0, 0, closes, 0, definition.pivot.y * (1 - closes)]);

            if (follows && attention) {
                matrix[4] += gazeX / 7 * attention.range[0] * 1.44 * activeScene!.factor;
                matrix[5] += gazeY / 5 * attention.range[1] * 1.44 * activeScene!.factor;
            }

            return {
                paths: part.paths,
                matrix: matrix,
            };
        });
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true;
        status = "destroyed";
        morph = null;
        activeScene = null;

        clearCharacterPose();

        playback = "none";

        clearMovement();
        resetAttention();
        stop();
        notifier.destroy();
        subscribers.clear();

        lastEmittedState = null;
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
        engine: {
            id: id,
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
            setLayer: setLayer,
        },
        advance: applyFrame,
        syncEnvironment: syncEnvironment,
        getFrame: getFrame,
        isAnimating: isAnimating,
        destroy: destroy,
    };
}
