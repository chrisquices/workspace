import { callConsumer, createErrorReporter, createNotifier, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { TextToSpeechReactiveConfig } from "#headless/text-to-speech/types.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { TextToSpeechAdmission, TextToSpeechBoundary, TextToSpeechDiscovery, TextToSpeechFailure, TextToSpeechEngine, TextToSpeechEntry, TextToSpeechFailureId, TextToSpeechHostOptions, TextToSpeechNativeAccess, TextToSpeechOptions, TextToSpeechConfigFields, TextToSpeechRequestSnapshot, TextToSpeechSettings, TextToSpeechSpeakOptions, TextToSpeechState, TextToSpeechVoice, TextToSpeechVoiceSelection, TextToSpeechVoicesStatus } from "#headless/text-to-speech/types.js";

export type { TextToSpeechConfigSnapshot, TextToSpeechBoundary, TextToSpeechConfig, TextToSpeechEngine, TextToSpeechError, TextToSpeechId, TextToSpeechOptions, TextToSpeechReactiveConfig, TextToSpeechRequestSnapshot, TextToSpeechSettings, TextToSpeechSpeakOptions, TextToSpeechState, TextToSpeechVoice, TextToSpeechVoicesStatus } from "#headless/text-to-speech/types.js";

/**
 * One controller owns the host synthesizer and submits only the head of its private FIFO.
 * Native dispatch stays synchronous; discovery never delays a default-voice request.
 * Native contract: https://webaudio.github.io/web-speech-api/#tts-section
 * The public types describe ownership, activation, failure, and teardown guarantees.
 */
export function createTextToSpeech(options: TextToSpeechOptions): TextToSpeechEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: element, config: config } = options;
    let {
        voice: {
            uri: voiceURI = null,
            lang: lang = null,
            loadTimeoutMs: voiceLoadTimeoutMs = 5000,
        } = {},
        speech: {
            rate: rate = 1,
            pitch: pitch = 1,
            volume: volume = 1,
        } = {},
        events: {
            onChange: onChange,
            onBoundary: onBoundary,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions(): void {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createTextToSpeech: 'options' must be an object.`);
        }

        const capturedElement = options.element;
        const capturedDocument = capturedElement?.ownerDocument;
        const capturedWindow = capturedDocument?.defaultView;

        options = {
            element: capturedElement,
            config: options.config,
        };

        if (!options.element || options.element.nodeType !== 1 || !capturedWindow) {
            throw new TypeError(`createTextToSpeech: 'element' must be an element with an owner document and window.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createTextToSpeech: 'config' must be an options object.`);
        }

        // Own the initial capture so caller containers and replaced callbacks are never retained.
        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
            hostDocument: capturedDocument,
            hostWindow: capturedWindow,
        } as TextToSpeechHostOptions;
    }

    function validateConfig(update?: ConfigUpdate<keyof TextToSpeechConfigFields>): boolean | void {
        if (update) {

            if (destroyed || hostLost) return false;

            const values = Object.assign({
                voiceURI: configValues.voiceURI,
                lang: configValues.lang,
                rate: configValues.rate,
                pitch: configValues.pitch,
                volume: configValues.volume,
                voiceLoadTimeoutMs: configValues.voiceLoadTimeoutMs,
                onChange: configValues.onChange,
                onBoundary: configValues.onBoundary,
                onError: configValues.onError,
            }, update.values as Partial<TextToSpeechConfigFields>, {
                [update.key]: update.value,
            });

            validateSpeechSettings(values);

            if (!Number.isInteger(values.voiceLoadTimeoutMs) || values.voiceLoadTimeoutMs < 1 || values.voiceLoadTimeoutMs > 2147483647) {
                throw new TypeError(`voice.loadTimeoutMs must be integer milliseconds from 1 through 2147483647.`);
            }

            for (const key of ["onChange", "onBoundary", "onError"] as const) {
                if (values[key] !== undefined && typeof values[key] !== "function") {
                    throw new TypeError(`${key} must be a function when provided.`);
                }
            }

            return !destroyed && !hostLost;
        }

        if (voiceURI !== null && (typeof voiceURI !== "string" || voiceURI.trim().length === 0)) {
            throw new TypeError(`voice.uri must be null or a nonempty voice URI string.`);
        }

        if (lang !== null && (typeof lang !== "string" || lang.length === 0 || /\s/u.test(lang))) {
            throw new TypeError(`voice.lang must be null or a nonempty language tag without whitespace.`);
        }

        if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0.1 || rate > 10) {
            throw new TypeError(`speech.rate must be a finite number from 0.1 through 10.`);
        }

        if (typeof pitch !== "number" || !Number.isFinite(pitch) || pitch < 0 || pitch > 2) {
            throw new TypeError(`speech.pitch must be a finite number from 0 through 2.`);
        }

        if (typeof volume !== "number" || !Number.isFinite(volume) || volume < 0 || volume > 1) {
            throw new TypeError(`speech.volume must be a finite number from 0 through 1.`);
        }

        if (!Number.isInteger(voiceLoadTimeoutMs) || voiceLoadTimeoutMs < 1 || voiceLoadTimeoutMs > 2147483647) {
            throw new TypeError(`voice.loadTimeoutMs must be integer milliseconds from 1 through 2147483647.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onBoundary !== undefined && typeof onBoundary !== "function") {
            throw new TypeError(`events.onBoundary must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const ownerDocument = (options as TextToSpeechHostOptions).hostDocument;
    const defaultView = (options as TextToSpeechHostOptions).hostWindow;
    const configValues: TextToSpeechConfigFields = {
        voiceURI: voiceURI,
        lang: lang,
        rate: rate,
        pitch: pitch,
        volume: volume,
        voiceLoadTimeoutMs: voiceLoadTimeoutMs,
        onChange: onChange,
        onBoundary: onBoundary,
        onError: onError,
    };
    let destroyed = false;
    let mutationDepth = 0;

    function init(): void {

        // The destructured callback bindings now own the capture; empty the temporary config object.
        for (const key of Object.keys(options.config)) Reflect.deleteProperty(options.config, key);

        options = {
            element: element,
            config: {},
        };
        mutationDepth++;
        try {
            notifier.subscribe(function () {
                if (!destroyed && onChange) {
                    callConsumer(onChange, getState());
                }
            });
            getNativeAccess();
            registerAllEventListeners();

            void loadVoices();
        } catch {
            handleHostLoss();
        } finally {
            mutationDepth--;
        }

        notify();
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = [];
    const listenerCleanups = new Set<() => void>();

    function registerEventListener(target: EventTarget, event: string, handler: EventListener, entry?: TextToSpeechEntry): void {
        if (destroyed || hostLost || !isHostCurrent() || entry?.settled) {
            return;
        }

        const addListener = target.addEventListener;

        if (destroyed || hostLost || !isHostCurrent() || entry?.settled) {
            return;
        }

        const removeListener = target.removeEventListener;

        if (destroyed || hostLost || !isHostCurrent() || entry?.settled) {
            return;
        }

        let disposed = false;
        let registering = true;

        cleanups.push(clearListener);
        listenerCleanups.add(clearListener);
        entry?.cleanups.push(clearListener);

        try {
            Reflect.apply(addListener, target, [event, handler]);
        } catch (error) {
            clearListener();

            throw error;
        } finally {
            registering = false;

            if (disposed) {
                removeNativeListener();
            } else if (destroyed || hostLost || !isHostCurrent() || entry?.settled) {
                clearListener();
            }
        }

        function removeNativeListener(): void {
            try {
                if (target !== defaultView || isOriginalRealmCurrent()) {
                    Reflect.apply(removeListener, target, [event, handler]);
                }
            } catch {

                // A detached/inaccessible native target cannot keep engine ownership alive.
            }
        }

        function clearListener(): void {
            if (disposed) return;

            disposed = true;

            listenerCleanups.delete(clearListener);

            const index = cleanups.indexOf(clearListener);

            if (index !== -1) cleanups.splice(index, 1);

            const scopedIndex = entry?.cleanups.indexOf(clearListener) ?? -1;

            if (scopedIndex !== -1) {
                entry!.cleanups.splice(scopedIndex, 1);
            }

            if (!registering) removeNativeListener();
        }
    }

    function registerAllEventListeners(): void {
        if (!nativeAccess || destroyed || hostLost) return;

        // Voice catalog changes remain observable after a discovery pass has completed.
        registerEventListener(nativeAccess.synthesis, "voiceschanged", handleVoicesChanged);

        // A pagehide, including bfcache entry, ends this controller's original host lifetime.
        registerEventListener(defaultView, "pagehide", handleHostLoss);
    }

    function registerUtteranceEventListeners(entry: TextToSpeechEntry): void {
        const utterance = entry.utterance!;

        // Each native event belongs to this exact request; cancellation detaches all handlers first.
        registerEventListener(utterance, "start", function () { handleSpeechStart(entry); }, entry);
        registerEventListener(utterance, "end", function () { handleSpeechEnd(entry); }, entry);
        registerEventListener(utterance, "error", function (event) { handleSpeechError(entry, event as SpeechSynthesisErrorEvent); }, entry);
        registerEventListener(utterance, "pause", function () { handleSpeechPause(entry); }, entry);
        registerEventListener(utterance, "resume", function () { handleSpeechResume(entry); }, entry);
        registerEventListener(utterance, "boundary", function (event) { handleSpeechBoundary(entry, event as SpeechSynthesisEvent); }, entry);
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const notifier = createNotifier<TextToSpeechState, number>(getState);
    const subscribers = new Map<(state: TextToSpeechState) => void, () => void>();
    let lastEmittedState: TextToSpeechState | null = null;

    function subscribe(listener: (state: TextToSpeechState) => void): () => void {
        if (destroyed) return function unsubscribe() {};

        if (typeof listener !== "function") {
            throw new TypeError(`createTextToSpeech: 'listener' must be a function.`);
        }

        const existing = subscribers.get(listener);

        if (existing) return existing;

        const unsubscribeNotifier = notifier.subscribe(callListener);
        let subscribed = true;

        subscribers.set(listener, unsubscribe);

        return unsubscribe;

        function callListener(): void {
            if (!destroyed) {
                callConsumer(listener, getState());
            }
        }

        function unsubscribe(): void {
            if (!subscribed) return;

            subscribed = false;

            unsubscribeNotifier();
            subscribers.delete(listener);
        }
    }

    function notify(): void {
        if (configuration.isApplying()) return;
        if (destroyed || mutationDepth > 0) return;

        configuration.sync();

        const configChanged = configuration.hasChanges();

        if (destroyed) return;

        while (pendingFailures.length && !destroyed) {
            const failure = pendingFailures.shift()!;

            reportError(failure.id, failure.message, failure.metadata);
        }
        if (destroyed) return;

        const state = getState();
        const previous = lastEmittedState;

        if (!configChanged && previous && state.supported === previous.supported && state.voicesStatus === previous.voicesStatus
            && state.speaking === previous.speaking && state.paused === previous.paused && state.destroyed === previous.destroyed
            && isSameSpeechRequest(state.active, previous.active) && isSameSpeechBoundary(state.boundary, previous.boundary)
            && state.voices.length === previous.voices.length && state.voices.every(function (voice, index) { return isSameSpeechVoice(voice, previous.voices[index]); })
            && state.queued.length === previous.queued.length && state.queued.every(function (request, index) { return isSameSpeechRequest(request, previous.queued[index]); })) {
            return;
        }

        lastEmittedState = state;

        notifier.notify();
    }

    function getState(): TextToSpeechState {
        return {
            config: configuration.getSnapshot(),
            supported: supported,
            voicesStatus: voicesStatus,
            voices: getVoices(),
            active: active
                ? {
                        voiceURI: active.snapshot.voiceURI,
                        lang: active.snapshot.lang,
                        rate: active.snapshot.rate,
                        pitch: active.snapshot.pitch,
                        volume: active.snapshot.volume,
                        id: active.snapshot.id,
                        text: active.snapshot.text,
                    }
                : null,
            queued: queue.map(function (entry) {
                return {
                    voiceURI: entry.snapshot.voiceURI,
                    lang: entry.snapshot.lang,
                    rate: entry.snapshot.rate,
                    pitch: entry.snapshot.pitch,
                    volume: entry.snapshot.volume,
                    id: entry.snapshot.id,
                    text: entry.snapshot.text,
                };
            }),
            speaking: speaking,
            paused: paused,
            boundary: boundary
                ? {
                        id: boundary.id,
                        charIndex: boundary.charIndex,
                        charLength: boundary.charLength,
                        elapsedTime: boundary.elapsedTime,
                        name: boundary.name,
                    }
                : null,
            destroyed: destroyed,
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<TextToSpeechConfigFields, TextToSpeechReactiveConfig>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed && !hostLost; },

        isOpaque: function () { return destroyed; },

        apply: {
            voiceURI: setVoiceURI,
            lang: setLang,
            rate: setRate,
            pitch: setPitch,
            volume: setVolume,
            voiceLoadTimeoutMs: setVoiceLoadTimeoutMs,
            onChange: setOnChange,
            onBoundary: setOnBoundary,
            onError: setOnError,
        },
        notify: notify,

        reportFailure: function (update) {
            if (destroyed) return;

            reportError("config-update-failed", "A speech setting could not be updated.", {
                key: update.key,
            });
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    function setVoiceURI(value: TextToSpeechConfigFields["voiceURI"]): void {
        voiceURI = value;
        configValues.voiceURI = value;
    }

    function setLang(value: TextToSpeechConfigFields["lang"]): void {
        lang = value;
        configValues.lang = value;
    }

    function setRate(value: TextToSpeechConfigFields["rate"]): void {
        rate = value;
        configValues.rate = value;
    }

    function setPitch(value: TextToSpeechConfigFields["pitch"]): void {
        pitch = value;
        configValues.pitch = value;
    }

    function setVolume(value: TextToSpeechConfigFields["volume"]): void {
        volume = value;
        configValues.volume = value;
    }

    function setVoiceLoadTimeoutMs(value: number): void {
        voiceLoadTimeoutMs = value;
        configValues.voiceLoadTimeoutMs = value;
    }

    function setOnChange(value: TextToSpeechConfigFields["onChange"]): void {
        onChange = value;
        configValues.onChange = value;
    }

    function setOnBoundary(value: TextToSpeechConfigFields["onBoundary"]): void {
        onBoundary = value;
        configValues.onBoundary = value;
    }

    function setOnError(value: TextToSpeechConfigFields["onError"]): void {
        onError = value;
        configValues.onError = value;
        reportError = createErrorReporter(value);
    }

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);
    const pendingFailures: TextToSpeechFailure[] = [];

    function handleFailure(id: TextToSpeechFailureId, entry?: TextToSpeechEntry, nativeCode?: string): void {
        if (destroyed || entry?.settled) return;

        const requestId = entry?.snapshot.id;

        if (entry) settleSpeech(entry, false);
        if (destroyed) return;

        const messages: Record<TextToSpeechFailureId, string> = {
            'speech-unavailable': "Speech synthesis is unavailable in this document.",
            'speech-busy': "The browser speech synthesizer is already in use.",
            'speech-voice-unavailable': "The requested speech voice is unavailable or ambiguous.",
            'speech-language-mismatch': "The requested language does not match the speech voice.",
            'speech-failed': "The browser could not complete the speech request.",
            'speech-control-failed': "The browser could not apply the speech control.",
            'voices-timeout': "Speech voices were not available before discovery timed out.",
            'voices-load-failed': "The browser speech voices could not be read.",
        };

        const metadata: TextToSpeechFailure["metadata"] = requestId === undefined
            ? null
            : {
                    requestId: requestId,
                };

        if (metadata && nativeCode !== undefined) {
            metadata.nativeCode = nativeCode;
        }

        pendingFailures.push({
            id: id,
            message: messages[id],
            metadata: metadata,
        });
        notify();
    }

    // endregion

    // region --- Host and Native Access -------------------------------------------------------------------------------
    let nativeAccess: TextToSpeechNativeAccess | null = null;
    let supported = false;
    let hostLost = false;

    function isHostCurrent(): boolean {
        if (destroyed || hostLost) return false;

        try {
            return element.ownerDocument === ownerDocument && isOriginalRealmCurrent() && !destroyed && !hostLost;
        } catch {
            return false;
        }
    }

    function isOriginalRealmCurrent(): boolean {
        try {
            return defaultView.document === ownerDocument;
        } catch {
            return false;
        }
    }

    function getNativeAccess(): TextToSpeechNativeAccess | null {
        if (destroyed || hostLost) return null;

        if (!isHostCurrent()) {
            handleHostLoss();

            return null;
        }

        if (nativeAccess) return nativeAccess;

        try {
            const synthesis = defaultView.speechSynthesis;

            if (!isHostCurrent()) {
                handleHostLoss();

                return null;
            }

            const utteranceConstructor = (defaultView as Window & typeof globalThis).SpeechSynthesisUtterance;

            if (!isHostCurrent()) {
                handleHostLoss();

                return null;
            }

            const performance = defaultView.performance;

            if (!isHostCurrent()) {
                handleHostLoss();

                return null;
            }

            const now = performance?.now;

            if (!isHostCurrent()) {
                handleHostLoss();

                return null;
            }

            const setTimeout = defaultView.setTimeout;

            if (!isHostCurrent()) {
                handleHostLoss();

                return null;
            }

            const clearTimeout = defaultView.clearTimeout;

            if (!isHostCurrent()) {
                handleHostLoss();

                return null;
            }

            if (!synthesis || typeof utteranceConstructor !== "function" || typeof now !== "function"
                || typeof setTimeout !== "function" || typeof clearTimeout !== "function") {
                return null;
            }

            const methods = {
                getVoices: synthesis.getVoices,
                speak: synthesis.speak,
                cancel: synthesis.cancel,
                pause: synthesis.pause,
                resume: synthesis.resume,
            };

            if (!isHostCurrent()) {
                handleHostLoss();

                return null;
            }

            const listenersAvailable = typeof synthesis.addEventListener === "function" && typeof synthesis.removeEventListener === "function"
                && typeof defaultView.addEventListener === "function" && typeof defaultView.removeEventListener === "function";

            if (!isHostCurrent()) {
                handleHostLoss();

                return null;
            }

            if (!listenersAvailable || Object
                .values(methods)
                .some(function (method) { return typeof method !== "function"; })) {
                return null;
            }

            nativeAccess = {
                synthesis: synthesis,
                utteranceConstructor: utteranceConstructor,
                getVoices: methods.getVoices,
                speak: methods.speak,
                cancel: methods.cancel,
                pause: methods.pause,
                resume: methods.resume,
                performance: performance,
                now: now,
                setTimeout: setTimeout,
                clearTimeout: clearTimeout,
            };
            supported = true;
            return nativeAccess;
        } catch {
            if (!isHostCurrent()) handleHostLoss();

            return null;
        }
    }

    function handleHostLoss(): void {
        if (destroyed || hostLost) return;

        hostLost = true;
        mutationDepth++;
        try {
            clearOwnedSpeech();

            if (discovery) settleDiscovery(discovery, []);

            for (const cleanup of Array.from(listenerCleanups)) cleanup();

            nativeAccess = null;
            nativeVoices = [];
            voiceDescriptions = [];
            supported = false;
            voicesStatus = "unsupported";

            handleFailure("speech-unavailable");
        } finally {
            mutationDepth--;
        }

        notify();
    }

    // endregion

    // region --- Voice Discovery --------------------------------------------------------------------------------------
    const voicePollIntervalMs = 250;
    let voicesStatus: TextToSpeechVoicesStatus = "unsupported";
    let nativeVoices: SpeechSynthesisVoice[] = [];
    let voiceDescriptions: TextToSpeechVoice[] = [];
    let discovery: TextToSpeechDiscovery | null = null;

    function getVoices(): TextToSpeechVoice[] {
        return getVoiceCopies(voiceDescriptions);
    }

    function loadVoices(): Promise<TextToSpeechVoice[]> {
        if (destroyed || hostLost) {
            return Promise.resolve([]);
        }

        const access = getNativeAccess();

        if (!access) {
            if (!destroyed && !hostLost) {
                handleFailure("speech-unavailable");
            }

            return Promise.resolve([]);
        }

        if (discovery) {
            return discovery.promise.then(getVoiceCopies);
        }

        let resolve: ((voices: TextToSpeechVoice[]) => void) | null = null;
        const promise = new Promise<TextToSpeechVoice[]>(function (settle) { resolve = settle; });
        const pass: TextToSpeechDiscovery = {
            deadline: 0,
            timer: null,
            promise: promise,
            settle: resolve,
        };

        discovery = pass;
        voicesStatus = "loading";
        mutationDepth++;
        try {
            const timeout = voiceLoadTimeoutMs;

            pass.deadline = Reflect.apply(access.now, access.performance, []) + timeout;

            if (!Number.isFinite(pass.deadline)) {
                throw new Error(`The host clock is unavailable.`);
            }

            if (!isDiscoveryCurrent(pass)) {
                return promise.then(getVoiceCopies);
            }

            if (!readVoices()) {
                settleDiscovery(pass, []);

                if (!destroyed && !hostLost) {
                    handleFailure("voices-load-failed");
                }
            } else if (voiceDescriptions.length) {
                settleDiscovery(pass, getVoices());
            } else if (discovery === pass) {
                setDiscoveryTimer(pass);
            }
        } catch {
            if (discovery === pass) {
                settleDiscovery(pass, []);
                handleFailure("voices-load-failed");
            }
        } finally {
            mutationDepth--;

            notify();
        }
        return promise.then(getVoiceCopies);
    }

    function readVoices(): boolean {
        const access = getNativeAccess();

        if (!access) return false;

        const passAtRead = discovery;
        let succeeded = false;

        try {
            const result = Reflect.apply(access.getVoices, access.synthesis, []);

            if (!isHostCurrent()) {
                handleHostLoss();

                return false;
            }

            const nextNative: SpeechSynthesisVoice[] = [];
            const nextDescriptions: TextToSpeechVoice[] = [];

            for (const voice of result) {
                const description = {
                    voiceURI: voice.voiceURI,
                    name: voice.name,
                    lang: voice.lang,
                    localService: voice.localService,
                    default: voice.default,
                };

                if (!isHostCurrent()) {
                    handleHostLoss();

                    return false;
                }

                if (typeof description.voiceURI !== "string" || typeof description.name !== "string" || typeof description.lang !== "string"
                    || typeof description.localService !== "boolean" || typeof description.default !== "boolean") {
                    return false;
                }

                nextNative.push(voice);
                nextDescriptions.push(description);
            }

            if (!isHostCurrent()) {
                handleHostLoss();

                return false;
            }

            nativeVoices = nextNative;
            voiceDescriptions = nextDescriptions;

            if (nextDescriptions.length) {
                voicesStatus = "ready";
            } else if (discovery) {
                voicesStatus = "loading";
            } else {
                voicesStatus = "empty";
            }

            if (discovery) {
                const pass = discovery;
                const now = Reflect.apply(access.now, access.performance, []);

                if (!isDiscoveryCurrent(pass)) {
                    return !destroyed && !hostLost;
                }

                if (!Number.isFinite(now)) return false;

                if (now >= pass.deadline) {
                    settleDiscovery(pass, []);
                    handleFailure("voices-timeout");
                } else if (nextDescriptions.length) {
                    settleDiscovery(pass, getVoices());
                }
            }

            succeeded = true;
            return true;
        } catch {
            if (!isHostCurrent()) handleHostLoss();

            return false;
        } finally {
            if (!succeeded && passAtRead && discovery === passAtRead) {
                settleDiscovery(passAtRead, []);
            }
        }
    }

    function handleVoicesChanged(): void {
        if (destroyed || hostLost) return;

        if (!readVoices()) {
            if (discovery) settleDiscovery(discovery, []);

            if (!destroyed && !hostLost) {
                handleFailure("voices-load-failed");
            }
        }

        notify();
    }

    function isDiscoveryCurrent(pass: TextToSpeechDiscovery): boolean {
        if (destroyed || hostLost || discovery !== pass) {
            return false;
        }

        if (!isHostCurrent()) {
            handleHostLoss();

            return false;
        }

        return !destroyed && !hostLost && discovery === pass;
    }

    function setDiscoveryTimer(pass: TextToSpeechDiscovery): void {
        if (!isDiscoveryCurrent(pass)) return;

        const access = nativeAccess!;
        const remaining = pass.deadline - Reflect.apply(access.now, access.performance, []);

        if (!isDiscoveryCurrent(pass)) return;

        if (!Number.isFinite(remaining)) {
            throw new Error(`The host clock is unavailable.`);
        }

        if (remaining <= 0) {
            settleDiscovery(pass, []);
            handleFailure("voices-timeout");

            return;
        }

        const timer = Reflect.apply(access.setTimeout, defaultView, [function () { handleDiscoveryTimer(pass); }, Math.min(voicePollIntervalMs, remaining)]);

        if (isDiscoveryCurrent(pass)) {
            pass.timer = timer;
        } else if (isOriginalRealmCurrent()) {
            Reflect.apply(access.clearTimeout, defaultView, [timer]);
        }
    }

    function handleDiscoveryTimer(pass: TextToSpeechDiscovery): void {
        if (!isDiscoveryCurrent(pass)) return;

        pass.timer = null;
        try {
            if (!readVoices()) {
                if (discovery === pass) {
                    settleDiscovery(pass, []);
                }

                if (!destroyed && !hostLost) {
                    handleFailure("voices-load-failed");
                }
            } else if (discovery === pass) {
                setDiscoveryTimer(pass);
            }
        } catch {
            if (discovery === pass) {
                settleDiscovery(pass, []);
                handleFailure("voices-load-failed");
            }
        }

        notify();
    }

    function settleDiscovery(pass: TextToSpeechDiscovery, voices: TextToSpeechVoice[]): void {
        if (!pass.settle) return;

        const resolve = pass.settle;
        const timer = pass.timer;
        const access = nativeAccess;

        pass.settle = null;
        pass.timer = null;

        if (discovery === pass) {
            discovery = null;

            if (destroyed || hostLost || !supported) {
                voicesStatus = "unsupported";
            } else if (voiceDescriptions.length) {
                voicesStatus = "ready";
            } else {
                voicesStatus = "empty";
            }
        }

        resolve(getVoiceCopies(voices));

        try {
            if (timer !== null && access && isOriginalRealmCurrent()) {
                Reflect.apply(access.clearTimeout, defaultView, [timer]);
            }
        } catch {

            // The pass is already settled; a late timer is inert by identity.
        }
    }

    function resolveVoice(settings: TextToSpeechSettings): TextToSpeechVoiceSelection {
        if (settings.voiceURI === null) {
            return {
                ok: true,
                voice: null,
                lang: settings.lang,
            };
        }

        if (!readVoices()) {
            return {
                ok: false,
                failure: destroyed || hostLost ? "speech-unavailable" : "voices-load-failed",
            };
        }

        const matches = voiceDescriptions.flatMap(function (voice, index) { return voice.voiceURI === settings.voiceURI ? [index] : []; });

        if (matches.length !== 1) {
            return {
                ok: false,
                failure: "speech-voice-unavailable",
            };
        }

        const index = matches[0];
        const voice = voiceDescriptions[index];

        if (settings.lang !== null && settings.lang.toLowerCase() !== voice.lang.toLowerCase()) {
            return {
                ok: false,
                failure: "speech-language-mismatch",
            };
        }

        return {
            ok: true,
            voice: nativeVoices[index],
            lang: settings.lang ?? voice.lang,
        };
    }

    // endregion

    // region --- Request Admission and Queue --------------------------------------------------------------------------
    const queue: TextToSpeechEntry[] = [];
    let active: TextToSpeechEntry | null = null;
    let nextId = 1;
    let queueRevision = 0;
    let dispatching = false;
    let nativeCleanupDepth = 0;

    // A failed cancellation stays owned until an explicit control retries cleanup.
    let nativeCancelOwned = false;

    function getSpeechAdmission(text: string, overrides?: TextToSpeechSpeakOptions): TextToSpeechAdmission {
        if (typeof text !== "string" || text.trim().length === 0) {
            throw new TypeError(`Speech text must be a nonempty string containing non-whitespace characters.`);
        }

        if (overrides !== undefined && (!overrides || typeof overrides !== "object" || Array.isArray(overrides))) {
            throw new TypeError(`Speech options must be an object when provided.`);
        }

        const defaults: TextToSpeechSettings = {
            voiceURI: voiceURI,
            lang: lang,
            rate: rate,
            pitch: pitch,
            volume: volume,
        };

        if (overrides === undefined) {
            return {
                text: text,
                settings: defaults,
                interrupt: false,
            };
        }

        for (const key of Reflect.ownKeys(overrides)) {
            if (typeof key !== "string" || !["voiceURI", "lang", "rate", "pitch", "volume", "interrupt"].includes(key)) {
                throw new TypeError(`Speech options contain an unknown property.`);
            }
        }

        const { voiceURI: nextVoiceURI, lang: nextLang, rate: nextRate, pitch: nextPitch, volume: nextVolume, interrupt: interrupt = false } = overrides;
        const settings: TextToSpeechSettings = {
            voiceURI: nextVoiceURI === undefined ? defaults.voiceURI : nextVoiceURI,
            lang: nextLang === undefined ? defaults.lang : nextLang,
            rate: nextRate === undefined ? defaults.rate : nextRate,
            pitch: nextPitch === undefined ? defaults.pitch : nextPitch,
            volume: nextVolume === undefined ? defaults.volume : nextVolume,
        };

        validateSpeechSettings(settings);

        if (typeof interrupt !== "boolean") {
            throw new TypeError(`interrupt must be a boolean when provided.`);
        }

        return {
            text: text,
            settings: settings,
            interrupt: interrupt,
        };
    }

    function startSpeech(text: string, overrides?: TextToSpeechSpeakOptions): Promise<boolean> {
        if (destroyed || hostLost) {
            return Promise.resolve(false);
        }

        const access = getNativeAccess();

        if (destroyed || hostLost) {
            return Promise.resolve(false);
        }

        mutationDepth++;
        try {
            let admission: TextToSpeechAdmission;

            try {
                admission = getSpeechAdmission(text, overrides);
            } catch (error) {
                if (destroyed || hostLost) {
                    return Promise.resolve(false);
                }

                if (!isHostCurrent()) {
                    handleHostLoss();

                    return Promise.resolve(false);
                }

                throw error;
            }

            if (!isHostCurrent()) {
                handleHostLoss();

                return Promise.resolve(false);
            }

            if (!access) {
                handleFailure("speech-unavailable");

                return Promise.resolve(false);
            }

            const selection = resolveVoice(admission.settings);

            if (!isHostCurrent()) {
                handleHostLoss();

                return Promise.resolve(false);
            }

            if (!selection.ok) {
                handleFailure(selection.failure);

                return Promise.resolve(false);
            }

            if (nativeCancelOwned && !active && !admission.interrupt) {
                handleFailure("speech-control-failed");

                return Promise.resolve(false);
            }

            let resolve: ((completed: boolean) => void) | null = null;
            const result = new Promise<boolean>(function (settle) { resolve = settle; });
            const entry: TextToSpeechEntry = {
                snapshot: {
                    id: String(nextId++),
                    text: admission.text,
                    voiceURI: admission.settings.voiceURI,
                    lang: admission.settings.lang,
                    rate: admission.settings.rate,
                    pitch: admission.settings.pitch,
                    volume: admission.settings.volume,
                },
                utterance: null,
                settle: resolve,
                cleanups: [],
                settled: false,
                submitted: false,
            };

            if (admission.interrupt) {
                clearOwnedSpeech(entry);
            } else {
                queue.push(entry);
            }

            if (!destroyed && !hostLost) startNextSpeech();

            return result;
        } finally {
            mutationDepth--;

            notify();
        }
    }

    function startNextSpeech(): void {
        if (destroyed || hostLost || dispatching || nativeCleanupDepth > 0 || nativeCancelOwned || active || paused) {
            return;
        }

        dispatching = true;
        mutationDepth++;
        try {
            while (!destroyed && !hostLost && !active && !paused && !nativeCancelOwned && nativeCleanupDepth === 0 && queue.length) {
                const entry = queue[0];
                const revision = queueRevision;
                const access = getNativeAccess();

                if (!access) break;

                try {
                    const busy = access.synthesis.speaking || access.synthesis.pending || access.synthesis.paused;

                    if (!isQueueHeadCurrent(entry, revision)) {
                        continue;
                    }

                    if (busy) {
                        handleBusySpeech();

                        continue;
                    }

                    const selection = resolveVoice(entry.snapshot);

                    if (!isQueueHeadCurrent(entry, revision)) {
                        continue;
                    }

                    if (!selection.ok) {
                        handleFailure(selection.failure, entry);

                        continue;
                    }

                    const utterance = new access.utteranceConstructor(entry.snapshot.text);

                    if (!isQueueHeadCurrent(entry, revision)) {
                        continue;
                    }

                    entry.utterance = utterance;

                    if (selection.voice !== null) {
                        utterance.voice = selection.voice;
                    }

                    if (!isQueueHeadCurrent(entry, revision)) {
                        clearEntryNative(entry);

                        continue;
                    }

                    if (selection.lang !== null) {
                        utterance.lang = selection.lang;
                    }

                    if (!isQueueHeadCurrent(entry, revision)) {
                        clearEntryNative(entry);

                        continue;
                    }

                    utterance.rate = entry.snapshot.rate;

                    if (!isQueueHeadCurrent(entry, revision)) {
                        clearEntryNative(entry);

                        continue;
                    }

                    utterance.pitch = entry.snapshot.pitch;

                    if (!isQueueHeadCurrent(entry, revision)) {
                        clearEntryNative(entry);

                        continue;
                    }

                    utterance.volume = entry.snapshot.volume;

                    if (!isQueueHeadCurrent(entry, revision)) {
                        clearEntryNative(entry);

                        continue;
                    }

                    registerUtteranceEventListeners(entry);

                    if (!isQueueHeadCurrent(entry, revision)) {
                        clearEntryNative(entry);

                        continue;
                    }

                    const occupied = access.synthesis.speaking || access.synthesis.pending || access.synthesis.paused;

                    if (!isQueueHeadCurrent(entry, revision)) {
                        clearEntryNative(entry);

                        continue;
                    }

                    if (occupied) {
                        handleBusySpeech();

                        continue;
                    }

                    queue.shift();

                    active = entry;
                    speaking = false;
                    boundary = null;
                    entry.submitted = true;
                    nativeCancelOwned = true;

                    // No consumer callback or await occurs between the final identity check and native dispatch.
                    if (!isEntryCurrent(entry)) continue;

                    Reflect.apply(access.speak, access.synthesis, [utterance]);
                } catch {
                    if (!destroyed && !hostLost && !entry.settled) {
                        if (!isHostCurrent()) {
                            handleHostLoss();
                        } else {
                            handleFailure("speech-failed", entry);
                        }
                    }
                }
            }
        } finally {
            dispatching = false;
            mutationDepth--;

            notify();
        }
    }

    function handleBusySpeech(): void {
        const rejected = queue.splice(0);

        for (const pending of rejected) settleSpeech(pending, false);

        handleFailure("speech-busy");
    }

    function isQueueHeadCurrent(entry: TextToSpeechEntry, revision: number): boolean {
        if (destroyed || hostLost || entry.settled || queueRevision !== revision || queue[0] !== entry) {
            return false;
        }

        if (!isHostCurrent()) {
            handleHostLoss();

            return false;
        }

        return !destroyed && !hostLost && !entry.settled && queueRevision === revision && queue[0] === entry && !active && !paused;
    }

    function isEntryCurrent(entry: TextToSpeechEntry): boolean {
        if (destroyed || hostLost || active !== entry || entry.settled) {
            return false;
        }

        if (!isHostCurrent()) {
            handleHostLoss();

            return false;
        }

        return !destroyed && !hostLost && active === entry && !entry.settled;
    }

    function clearEntryNative(entry: TextToSpeechEntry): void {
        entry.utterance = null;

        for (const cleanup of entry.cleanups.splice(0)) cleanup();
    }

    function settleSpeech(entry: TextToSpeechEntry, completed: boolean): void {
        if (entry.settled) return;

        entry.settled = true;
        const resolve = entry.settle;

        entry.settle = null;

        if (active === entry) {
            nativeCancelOwned = false;
            active = null;
            speaking = false;
            boundary = null;
        }

        const index = queue.indexOf(entry);

        if (index !== -1) queue.splice(index, 1);

        entry.snapshot.text = "";
        entry.snapshot.voiceURI = null;
        entry.snapshot.lang = null;
        entry.submitted = false;

        resolve?.(completed);
        clearEntryNative(entry);
    }

    function clearOwnedSpeech(replacement?: TextToSpeechEntry): boolean {
        const entries = active ? [active, ...queue] : [...queue];
        const cancelNative = nativeCancelOwned || active?.submitted === true;
        const releasePause = nativePauseOwned;
        const changed = entries.length > 0 || paused || releasePause || cancelNative;
        const access = nativeAccess;

        queueRevision++;
        controlRevision++;
        active = null;
        nativeCancelOwned = false;
        queue.length = 0;
        if (replacement) queue.push(replacement);

        speaking = false;
        paused = false;
        nativePauseOwned = false;
        boundary = null;
        nativeCleanupDepth++;
        mutationDepth++;
        let failed = false;

        try {
            for (const entry of entries) settleSpeech(entry, false);

            try {
                if (cancelNative && access && isOriginalRealmCurrent()) {
                    Reflect.apply(access.cancel, access.synthesis, []);
                }
            } catch {
                failed = true;

                if (!destroyed && !hostLost) {
                    nativeCancelOwned = true;

                    if (releasePause) {
                        nativePauseOwned = true;
                        paused = true;
                    }
                }
            }
            try {

                // Failed cancellation must leave surviving speech paused; navigation also blocks native release.
                if (releasePause && !failed && access && isOriginalRealmCurrent()) {
                    Reflect.apply(access.resume, access.synthesis, []);
                }
            } catch {
                failed = true;

                if (!destroyed && !hostLost) {
                    nativePauseOwned = true;
                    paused = true;
                }
            }

            if (failed && !destroyed && !hostLost) {
                const blocked = queue.splice(0);

                for (const entry of blocked) settleSpeech(entry, false);

                handleFailure("speech-control-failed");
            }
        } finally {
            nativeCleanupDepth--;
            mutationDepth--;
        }
        return changed;
    }

    // endregion

    // region --- Playback and Native Events ---------------------------------------------------------------------------
    let speaking = false;
    let paused = false;
    let nativePauseOwned = false;
    let boundary: TextToSpeechBoundary | null = null;
    let controlRevision = 0;

    function handleSpeechStart(entry: TextToSpeechEntry): void {
        if (!isEntryCurrent(entry)) return;

        speaking = true;

        notify();
    }

    function handleSpeechEnd(entry: TextToSpeechEntry): void {
        if (!isEntryCurrent(entry)) return;

        settleSpeech(entry, true);
        notify();
        startNextSpeech();
    }

    function handleSpeechError(entry: TextToSpeechEntry, event: SpeechSynthesisErrorEvent): void {
        if (!isEntryCurrent(entry)) return;

        let code: string | undefined;

        try {
            const value = event.error;

            if (typeof value === "string") code = value;
        } catch {

            // Error getters and unknown native event shapes do not prevent settlement.
        }
        if (!isEntryCurrent(entry)) return;

        handleFailure("speech-failed", entry, code);
        startNextSpeech();
    }

    function handleSpeechPause(entry: TextToSpeechEntry): void {
        if (!isEntryCurrent(entry) || !paused) return;

        // The latest control intent is authoritative; delayed native events cannot reverse it.
        notify();
    }

    function handleSpeechResume(entry: TextToSpeechEntry): void {
        if (!isEntryCurrent(entry) || paused) return;

        notify();
    }

    function handleSpeechBoundary(entry: TextToSpeechEntry, event: SpeechSynthesisEvent): void {
        if (!isEntryCurrent(entry)) return;

        let next: TextToSpeechBoundary;

        try {
            const { charIndex: charIndex, charLength: charLength, elapsedTime: elapsedTime, name: name } = event;
            const length = entry.snapshot.text.length;

            if (!Number.isInteger(charIndex) || charIndex < 0 || charIndex > length) {
                return;
            }

            next = {
                id: entry.snapshot.id,
                charIndex: charIndex,
                charLength: Number.isInteger(charLength) && charLength > 0 && charLength <= length - charIndex ? charLength : null,
                elapsedTime: typeof elapsedTime === "number" && Number.isFinite(elapsedTime) && elapsedTime >= 0 ? elapsedTime : null,
                name: typeof name === "string" ? name : "",
            };
        } catch {
            return;
        }
        if (!isEntryCurrent(entry)) return;

        boundary = next;

        notify();

        if (isEntryCurrent(entry) && boundary === next && onBoundary) {
            callConsumer(onBoundary, {
                id: next.id,
                charIndex: next.charIndex,
                charLength: next.charLength,
                elapsedTime: next.elapsedTime,
                name: next.name,
            });
        }
    }

    function pause(): boolean {
        if (destroyed || hostLost || paused) return false;

        const access = getNativeAccess();

        if (!access || (!active && queue.length === 0)) {
            return false;
        }

        const revision = ++controlRevision;

        paused = true;

        if (active?.submitted) {
            nativePauseOwned = true;
            try {
                if (!isHostCurrent()) {
                    handleHostLoss();

                    return false;
                }

                Reflect.apply(access.pause, access.synthesis, []);
            } catch {
                if (destroyed || hostLost || revision !== controlRevision) {
                    return false;
                }

                paused = false;
                nativePauseOwned = false;

                handleFailure("speech-control-failed");
                startNextSpeech();

                return false;
            }
        }

        if (!isHostCurrent()) {
            handleHostLoss();

            return false;
        }

        notify();

        return !destroyed && !hostLost && revision === controlRevision && paused;
    }

    function resume(): boolean {
        if (destroyed || hostLost || !paused) return false;

        const access = getNativeAccess();

        if (!access) return false;

        if (nativeCancelOwned && !active) {
            const revision = controlRevision + 1;

            clearOwnedSpeech();
            startNextSpeech();
            notify();

            return !destroyed && !hostLost && revision === controlRevision && !nativeCancelOwned && !paused;
        }

        const revision = ++controlRevision;
        const releasePause = nativePauseOwned;

        paused = false;
        nativePauseOwned = false;

        if (releasePause) {
            try {
                if (!isHostCurrent()) {
                    handleHostLoss();

                    return false;
                }

                Reflect.apply(access.resume, access.synthesis, []);
            } catch {
                if (destroyed || hostLost || revision !== controlRevision) {
                    return false;
                }

                paused = true;
                nativePauseOwned = true;

                handleFailure("speech-control-failed");

                return false;
            }
        }

        if (!isHostCurrent()) {
            handleHostLoss();

            return false;
        }

        if (revision !== controlRevision) return false;

        startNextSpeech();
        notify();

        return !destroyed && !hostLost && revision === controlRevision && !paused;
    }

    function stop(): boolean {
        if (destroyed || hostLost) return false;
        if (!getNativeAccess()) return false;

        const changed = clearOwnedSpeech();

        startNextSpeech();
        notify();

        return changed;
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true;

        notifier.destroy();
        subscribers.clear();

        lastEmittedState = null;
        pendingFailures.length = 0;
        onChange = undefined;
        onBoundary = undefined;
        onError = undefined;
        configValues.onChange = undefined;
        configValues.onBoundary = undefined;
        configValues.onError = undefined;
        voiceURI = null;
        lang = null;
        configValues.voiceURI = null;
        configValues.lang = null;
        reportError = createErrorReporter(undefined);

        clearOwnedSpeech();

        if (discovery) settleDiscovery(discovery, []);

        for (const cleanup of cleanups.splice(0)) {
            try { cleanup(); } catch { /* Release every remaining resource even when one native removal fails. */ }
        }

        listenerCleanups.clear();

        nativeAccess = null;
        nativeCancelOwned = false;
        nativeVoices = [];
        voiceDescriptions = [];
        supported = false;
        voicesStatus = "unsupported";
        options = {
            element: element,
            config: {},
        };
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        getVoices: getVoices,
        loadVoices: loadVoices,
        speak: startSpeech,
        pause: pause,
        resume: resume,
        stop: stop,
        destroy: destroy,
    };
}

function validateSpeechSettings(settings: TextToSpeechSettings): void {
    if (settings.voiceURI !== null && (typeof settings.voiceURI !== "string" || settings.voiceURI.trim().length === 0)) {
        throw new TypeError(`voice.uri must be null or a nonempty voice URI string.`);
    }

    if (settings.lang !== null && (typeof settings.lang !== "string" || settings.lang.length === 0 || /\s/u.test(settings.lang))) {
        throw new TypeError(`voice.lang must be null or a nonempty language tag without whitespace.`);
    }

    if (typeof settings.rate !== "number" || !Number.isFinite(settings.rate) || settings.rate < 0.1 || settings.rate > 10) {
        throw new TypeError(`speech.rate must be a finite number from 0.1 through 10.`);
    }

    if (typeof settings.pitch !== "number" || !Number.isFinite(settings.pitch) || settings.pitch < 0 || settings.pitch > 2) {
        throw new TypeError(`speech.pitch must be a finite number from 0 through 2.`);
    }

    if (typeof settings.volume !== "number" || !Number.isFinite(settings.volume) || settings.volume < 0 || settings.volume > 1) {
        throw new TypeError(`speech.volume must be a finite number from 0 through 1.`);
    }
}

function getVoiceCopies(voices: TextToSpeechVoice[]): TextToSpeechVoice[] {
    return voices.map(function (voice) {
        return {
            voiceURI: voice.voiceURI,
            name: voice.name,
            lang: voice.lang,
            localService: voice.localService,
            default: voice.default,
        };
    });
}

function isSameSpeechVoice(left: TextToSpeechVoice, right: TextToSpeechVoice): boolean {
    return left.voiceURI === right.voiceURI && left.name === right.name && left.lang === right.lang
        && left.localService === right.localService && left.default === right.default;
}

function isSameSpeechRequest(left: TextToSpeechRequestSnapshot | null, right: TextToSpeechRequestSnapshot | null): boolean {
    return left === right || (left !== null && right !== null && left.id === right.id && left.text === right.text
        && left.voiceURI === right.voiceURI && left.lang === right.lang && left.rate === right.rate && left.pitch === right.pitch && left.volume === right.volume);
}

function isSameSpeechBoundary(left: TextToSpeechBoundary | null, right: TextToSpeechBoundary | null): boolean {
    return left === right || (left !== null && right !== null && left.id === right.id && left.charIndex === right.charIndex
        && left.charLength === right.charLength && left.elapsedTime === right.elapsedTime && left.name === right.name);
}

const configurationLayout = {
    voiceURI: {
        path: ["voice", "uri"],
    },
    lang: {
        path: ["voice", "lang"],
    },
    rate: {
        path: ["speech", "rate"],
    },
    pitch: {
        path: ["speech", "pitch"],
    },
    volume: {
        path: ["speech", "volume"],
    },
    voiceLoadTimeoutMs: {
        path: ["voice", "loadTimeoutMs"],
    },
    onChange: {
        path: ["events", "onChange"],
        optional: true,
    },
    onBoundary: {
        path: ["events", "onBoundary"],
        optional: true,
    },
    onError: {
        path: ["events", "onError"],
        optional: true,
    },
} as const;
