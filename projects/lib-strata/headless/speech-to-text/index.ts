import { callConsumer, createErrorReporter, createNotifier, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { SpeechToTextReactiveConfig } from "#headless/speech-to-text/types.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { SpeechToTextEngine, SpeechToTextFailure, SpeechToTextFailureId, SpeechToTextHostOptions, SpeechToTextNativeConstructor, SpeechToTextNativeErrorEvent, SpeechToTextNativeResultEvent, SpeechToTextNativeWindow, SpeechToTextOptions, SpeechToTextConfigFields, SpeechToTextResult, SpeechToTextSession, SpeechToTextState, SpeechToTextStatus } from "#headless/speech-to-text/types.js";

export type { SpeechToTextConfigSnapshot, SpeechToTextAlternative, SpeechToTextConfig, SpeechToTextEngine, SpeechToTextError, SpeechToTextOptions, SpeechToTextReactiveConfig, SpeechToTextResult, SpeechToTextSettings, SpeechToTextState, SpeechToTextStatus } from "#headless/speech-to-text/types.js";

/**
 * One controller owns one fresh native microphone recognizer per session.
 * Indexed native results replace their changed suffix; cancellation never starts another session.
 * Native contract: https://webaudio.github.io/web-speech-api/#speechreco-section
 * The public types define behavior; region comments define implementation ownership and ordering.
 */
export function createSpeechToText(options: SpeechToTextOptions): SpeechToTextEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: element, config: config } = options;
    let {
        recognition: {
            lang: lang = null,
            continuous: {
                enabled: continuous = false,
            } = {},
            interimResults: {
                enabled: interimResults = true,
            } = {},
            maxAlternatives: maxAlternatives = 1,
        } = {},
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions(): void {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createSpeechToText: 'options' must be an object.`);
        }

        // Capture the original host before caller-controlled config/container getters can adopt the anchor.
        const capturedElement = options.element;
        const capturedDocument = capturedElement?.ownerDocument;
        const capturedWindow = capturedDocument?.defaultView;

        options = {
            element: capturedElement,
            config: options.config,
        };

        if (!options.element || options.element.nodeType !== 1 || !capturedWindow) {
            throw new TypeError(`createSpeechToText: 'element' must be an element with an owner document and window.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createSpeechToText: 'config' must be an options object.`);
        }

        // Own scalar settings and callback captures; read each supplied getter exactly once, without native access.
        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
            hostDocument: capturedDocument,
            hostWindow: capturedWindow,
        } as SpeechToTextHostOptions;
    }

    function validateConfig(update?: ConfigUpdate<keyof SpeechToTextConfigFields>): boolean | void {
        if (update) {
            if (destroyed || hostLost) return false;

            const values = Object.assign({
                lang: configValues.lang,
                continuous: configValues.continuous,
                interimResults: configValues.interimResults,
                maxAlternatives: configValues.maxAlternatives,
                onChange: configValues.onChange,
                onError: configValues.onError,
            }, update.values as Partial<SpeechToTextConfigFields>, {
                [update.key]: update.value,
            });

            validateSpeechSettings(values);

            for (const key of ["onChange", "onError"] as const) {
                if (values[key] !== undefined && typeof values[key] !== "function") {
                    throw new TypeError(`${key} must be a function when provided.`);
                }
            }

            return !destroyed && !hostLost;
        }

        if (lang !== null && (typeof lang !== "string" || lang.length === 0 || /\s/u.test(lang))) {
            throw new TypeError(`recognition.lang must be null or a nonempty language tag without whitespace.`);
        }

        if (typeof continuous !== "boolean") {
            throw new TypeError(`recognition.continuous.enabled must be a boolean.`);
        }

        if (typeof interimResults !== "boolean") {
            throw new TypeError(`recognition.interimResults.enabled must be a boolean.`);
        }

        if (!Number.isInteger(maxAlternatives) || maxAlternatives < 1 || maxAlternatives > 4294967295) {
            throw new TypeError(`recognition.maxAlternatives must be an integer from 1 through 4294967295.`);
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
    const ownerDocument = (options as SpeechToTextHostOptions).hostDocument;
    const defaultView = (options as SpeechToTextHostOptions).hostWindow;
    const configValues: SpeechToTextConfigFields = {
        lang: lang,
        continuous: continuous,
        interimResults: interimResults,
        maxAlternatives: maxAlternatives,
        onChange: onChange,
        onError: onError,
    };
    let destroyed = false;
    let hostLost = false;
    let mutationDepth = 0;

    // Capture ownerDocument/defaultView from validated HostOptions, never recapture after configuration getters.
    // Own destroyed, hostLost and mutationDepth. All native calls run in a mutation transaction; events may be sync.
    // init(): install onChange via shared notifier; resolve standard/prefixed native constructor presence without
    // constructing/starting microphone; registerAllEventListeners(); emit exactly one initial snapshot.
    // Unsupported construction is inert, start() reports failure. No permission or media calls at construction.

    function init(): void {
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
            getNativeConstructor();
            registerAllEventListeners();
        } catch {
            handleHostLoss();
        } finally {
            mutationDepth--;
        }

        notify();
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: Array<() => void> = [];
    const listenerCleanups = new Set<() => void>();

    // Own cleanups and per-session cleanups. registerEventListener(target,event,handler,session?) records cleanup
    // BEFORE registration, tolerates synchronous disposal/reentrancy and rolls back failed registrations.
    // registerAllEventListeners(): pagehide ends host lifetime (including bfcache); no automatic pageshow restart.
    // registerRecognitionEventListeners(session): start/end/error/result and audio/speech start/end; nomatch leaves
    // the session pending until end and does not invent a transcript/error. Each handler closes over session identity.
    // Every native handler validates host at entry and again after native event/property reads before committing;
    // observed adoption/navigation routes to handleHostLoss even if the consumer never invokes another action.
    // Remove registrations on settlement; remove all remaining registrations on host loss/destroy.

    function registerEventListener(target: EventTarget, event: string, handler: EventListener, session?: SpeechToTextSession): void {
        if (destroyed || hostLost || session?.settled) {
            return;
        }

        if (!isHostCurrent()) {
            handleHostLoss();

            return;
        }

        const addListener = target.addEventListener;

        if (!isHostCurrent()) {
            handleHostLoss();

            return;
        }

        const removeListener = target.removeEventListener;

        if (!isHostCurrent()) {
            handleHostLoss();

            return;
        }

        if (session?.settled) return;

        if (typeof addListener !== "function" || typeof removeListener !== "function") {
            throw new TypeError(`The native event target must support listener registration and removal.`);
        }

        let disposed = false;
        let registering = true;

        cleanups.push(clearListener);
        listenerCleanups.add(clearListener);
        session?.cleanups.push(clearListener);

        try {
            Reflect.apply(addListener, target, [event, handler]);
        } catch (error) {
            clearListener();

            throw error;
        } finally {
            registering = false;

            if (disposed) {
                removeNativeListener();
            } else if (destroyed || hostLost || session?.settled || !isHostCurrent()) {
                clearListener();
            }
        }

        function removeNativeListener(): void {
            try {
                if (target !== defaultView || isOriginalRealmCurrent()) {
                    Reflect.apply(removeListener, target, [event, handler]);
                }
            } catch {

                // Local disposal stays final even if the browser cannot remove an inaccessible target's listener.
            }
        }

        function clearListener(): void {
            if (disposed) return;

            disposed = true;

            listenerCleanups.delete(clearListener);

            const index = cleanups.indexOf(clearListener);

            if (index !== -1) cleanups.splice(index, 1);

            const scopedIndex = session?.cleanups.indexOf(clearListener) ?? -1;

            if (scopedIndex !== -1) {
                session!.cleanups.splice(scopedIndex, 1);
            }

            if (!registering) removeNativeListener();
        }
    }

    function registerAllEventListeners(): void {
        if (destroyed || hostLost) return;

        // A pagehide, including bfcache entry, permanently ends this host lifetime.
        registerEventListener(defaultView, "pagehide", handleHostLoss);
    }

    function registerRecognitionEventListeners(session: SpeechToTextSession): void {
        const native = session.native!;

        // These events belong only to this native session; late events cannot affect a replacement session.
        registerEventListener(native, "start", function () { handleRecognitionStart(session); }, session);
        registerEventListener(
            native,
            "end",
            function () {
                if (isSessionCurrent(session)) {
                    settleRecognition(session);
                }
            },
            session,
        );
        registerEventListener(native, "error", function (event) { handleRecognitionError(session, event as SpeechToTextNativeErrorEvent); }, session);
        registerEventListener(native, "result", function (event) { handleRecognitionResult(session, event as SpeechToTextNativeResultEvent); }, session);
        registerEventListener(native, "audiostart", function () { handleActivity(session, "audio", true); }, session);
        registerEventListener(native, "audioend", function () { handleActivity(session, "audio", false); }, session);
        registerEventListener(native, "speechstart", function () { handleActivity(session, "speech", true); }, session);
        registerEventListener(native, "speechend", function () { handleActivity(session, "speech", false); }, session);
        registerEventListener(native, "nomatch", function () { isSessionCurrent(session); }, session);
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const notifier = createNotifier<SpeechToTextState, number>(getState);
    const subscribers = new Map<(state: SpeechToTextState) => void, () => void>();
    let lastEmittedState: SpeechToTextState | null = null;

    // Own shared notifier, subscriber identity map and protected lastEmittedState.
    // subscribe(): destroyed guard before validation, dedupe identity, wrapper gives each consumer a deep snapshot.
    // notify(): defer during mutationDepth; flush pending failures only after stable state; then structural comparison
    // of observable state, update saved snapshot BEFORE notifying. Reentrant callbacks may stop/abort/reset/destroy/start.
    // getState(): pure, no native getters; independent settings/results/alternatives; derived transcripts concatenate
    // best alternatives exactly. Expose status/activity/support/terminal state and active settings.

    function subscribe(listener: (state: SpeechToTextState) => void): () => void {
        if (destroyed || hostLost) {
            return function unsubscribe() {};
        }

        if (typeof listener !== "function") {
            throw new TypeError(`createSpeechToText: 'listener' must be a function.`);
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

        while (pendingFailures.length && !destroyed) {
            const failure = pendingFailures.shift()!;

            reportError(failure.id, failure.message, failure.metadata);
        }
        if (destroyed) return;

        const state = getState();
        const previous = lastEmittedState;
        const sameSession = state.session === previous?.session || (state.session !== null && previous?.session != null
            && state.session.lang === previous.session.lang && state.session.continuous === previous.session.continuous
            && state.session.interimResults === previous.session.interimResults && state.session.maxAlternatives === previous.session.maxAlternatives);

        if (configChanged || !previous || state.supported !== previous.supported || state.status !== previous.status
            || state.audioActive !== previous.audioActive || state.speechActive !== previous.speechActive
            || state.destroyed !== previous.destroyed || !sameSession || !isSameResults(state.results, previous.results)) {
            lastEmittedState = state;

            notifier.notify();
        }

        // Keep consumers alive through the terminal host snapshot, including loss observed inside a native call.
        if (hostLost && !destroyed) {
            clearConsumerResources();
        }
    }

    function getState(): SpeechToTextState {
        const copies = getResultCopies(results);
        const finalTranscript = copies
            .filter(function (result) { return result.isFinal; })
            .map(function (result) { return result.alternatives[0].transcript; })
            .join("");
        const interimTranscript = copies
            .filter(function (result) { return !result.isFinal; })
            .map(function (result) { return result.alternatives[0].transcript; })
            .join("");

        return {
            config: configuration.getSnapshot(),
            supported: supported,
            status: status,
            session: active
                ? {
                        lang: active.settings.lang,
                        continuous: active.settings.continuous,
                        interimResults: active.settings.interimResults,
                        maxAlternatives: active.settings.maxAlternatives,
                    }
                : null,
            audioActive: audioActive,
            speechActive: speechActive,
            results: copies,
            finalTranscript: finalTranscript,
            interimTranscript: interimTranscript,
            transcript: copies
                .map(function (result) { return result.alternatives[0].transcript; })
                .join(""),
            destroyed: destroyed,
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<SpeechToTextConfigFields, SpeechToTextReactiveConfig>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed && !hostLost; },

        isOpaque: function () { return destroyed || hostLost; },

        apply: {
            lang: setLang,
            continuous: setContinuous,
            interimResults: setInterimResults,
            maxAlternatives: setMaxAlternatives,
            onChange: setOnChange,
            onError: setOnError,
        },
        notify: notify,

        reportFailure: function (update) {
            if (destroyed || hostLost) return;

            reportError("config-update-failed", "A recognition setting could not be updated.", {
                key: update.key,
            });
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    function setLang(value: SpeechToTextConfigFields["lang"]): void {
        lang = value;
        configValues.lang = value;
    }

    function setContinuous(value: boolean): void {
        continuous = value;
        configValues.continuous = value;
    }

    function setInterimResults(value: boolean): void {
        interimResults = value;
        configValues.interimResults = value;
    }

    function setMaxAlternatives(value: number): void {
        maxAlternatives = value;
        configValues.maxAlternatives = value;
    }

    function setOnChange(value: SpeechToTextConfigFields["onChange"]): void {
        onChange = value;
        configValues.onChange = value;
    }

    function setOnError(value: SpeechToTextConfigFields["onError"]): void {
        onError = value;
        configValues.onError = value;
        reportError = createErrorReporter(value);
    }

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);
    const pendingFailures: SpeechToTextFailure[] = [];

    // Own createErrorReporter and pending failures. reportFailure queues stable id/message + safe scalar metadata.
    // handleRecognitionError(session,event): commit terminal state and drop interim, then report native code/message.
    // Expected 'aborted' after our abort is silent. Other errors, including permission/no-speech/network, report once.
    // Session identity prevents duplicate late error/end events. Do not claim permission state from one error.
    // Pending errors are flushed only after native operation fully returns, never during cleanup/submission.

    function reportFailure(id: SpeechToTextFailureId, metadata?: unknown): void {
        if (destroyed) return;

        const messages: Record<SpeechToTextFailureId, string> = {
            'recognition-unavailable': "Speech recognition is unavailable in this document.",
            'recognition-start-failed': "The browser could not start speech recognition.",
            'recognition-failed': "The browser could not complete speech recognition.",
            'recognition-control-failed': "The browser could not apply the recognition control.",
            'recognition-result-invalid': "The browser returned an invalid recognition result.",
        };

        pendingFailures.push({
            id: id,
            message: messages[id],
            metadata: metadata ?? null,
        });
        notify();
    }

    function handleRecognitionError(session: SpeechToTextSession, event: SpeechToTextNativeErrorEvent): void {
        if (!isSessionCurrent(session)) return;

        mutationDepth++;
        try {
            let nativeCode: string | undefined;
            let nativeMessage: string | undefined;

            try {
                const code = event.error;

                if (!isSessionCurrent(session)) return;

                if (typeof code === "string") {
                    nativeCode = code;
                }

                const message = event.message;

                if (!isSessionCurrent(session)) return;

                if (typeof message === "string") {
                    nativeMessage = message;
                }
            } catch {

                // Malformed error fields do not strand ownership; only safe strings are copied into metadata.
            }
            if (!isSessionCurrent(session)) return;

            const expectedAbort = session.abortRequested && nativeCode === "aborted";

            settleRecognition(session);

            if (!expectedAbort && !destroyed && !hostLost) {
                const metadata: { nativeCode?: string, nativeMessage?: string } = {};

                if (nativeCode !== undefined) {
                    metadata.nativeCode = nativeCode;
                }

                if (nativeMessage !== undefined) {
                    metadata.nativeMessage = nativeMessage;
                }

                reportFailure("recognition-failed", metadata);
            }
        } finally {
            mutationDepth--;

            notify();
        }
    }

    // endregion

    // region --- Host -------------------------------------------------------------------------------------------------
    let nativeConstructor: SpeechToTextNativeConstructor | null = null;

    // isOriginalRealmCurrent(): captured window.document === captured document, catch inaccessible WindowProxy.
    // isHostCurrent(): additionally anchor.ownerDocument === original and !hostLost/destroyed.
    // getNativeConstructor(): standard SpeechRecognition then prefixed webkitSpeechRecognition from captured realm.
    // Validate constructor presence; hold captured dependency only; recheck host after potentially reentrant reads.
    // handleHostLoss(): terminal unavailable, invalidate/detach active, drop interim, retain final results, best-effort
    // original-realm abort when still safe. Defer one stable unsupported snapshot until the native transaction finishes;
    // preserve existing onChange/subscribers through that flush, THEN release their callbacks/resources. Reentrant
    // actions cannot restart because hostLost was already committed; reentrant destroy suppresses remaining delivery.
    // New actions never use a replacement realm. Pure getState reports observed host state without native reads.

    function isOriginalRealmCurrent(): boolean {
        try {
            return defaultView.document === ownerDocument;
        } catch {
            return false;
        }
    }

    function isHostCurrent(): boolean {
        if (destroyed || hostLost) return false;

        try {
            return element.ownerDocument === ownerDocument && isOriginalRealmCurrent() && !destroyed && !hostLost;
        } catch {
            return false;
        }
    }

    function getNativeConstructor(): SpeechToTextNativeConstructor | null {
        if (destroyed || hostLost) return null;

        if (!isHostCurrent()) {
            handleHostLoss();

            return null;
        }

        if (nativeConstructor) return nativeConstructor;

        try {
            const standard = (defaultView as SpeechToTextNativeWindow).SpeechRecognition;

            if (!isHostCurrent()) {
                handleHostLoss();

                return null;
            }

            let candidate = standard;

            if (typeof candidate !== "function") {
                candidate = (defaultView as SpeechToTextNativeWindow).webkitSpeechRecognition;

                if (!isHostCurrent()) {
                    handleHostLoss();

                    return null;
                }
            }

            if (typeof candidate !== "function") {
                return null;
            }

            nativeConstructor = candidate;
            supported = true;
            return candidate;
        } catch {
            if (!isHostCurrent()) handleHostLoss();

            return null;
        }
    }

    function handleHostLoss(): void {
        if (destroyed || hostLost) return;

        hostLost = true;
        supported = false;
        mutationDepth++;
        try {
            clearOwnedRecognition();

            for (const cleanup of Array.from(listenerCleanups)) cleanup();

            nativeConstructor = null;

            reportFailure("recognition-unavailable");
        } finally {
            mutationDepth--;
        }

        notify();
    }

    // endregion

    // region --- Recognition ------------------------------------------------------------------------------------------
    let supported = false;
    let status: SpeechToTextStatus = "idle";
    let audioActive = false;
    let speechActive = false;
    let active: SpeechToTextSession | null = null;
    let admitting = false;
    let controlRevision = 0;

    // Own supported/status/audioActive/speechActive/active. One fresh native object per session, no global registry.
    // startRecognition(): reject busy/destroyed/hostLost/admitting; reserve an admission guard BEFORE constructor or
    // native-property access, release it in finally; snapshot config; construct/configure/register under guard;
    // set active and starting before native start, preserve old results until successful submission; sync events
    // belong to active. No consumer callback between admission and native start. Failure detaches and preserves
    // previous transcript if submission failed; native error/end may complete synchronously without reviving state.
    // Return true if native start accepted, regardless of subsequent async permission/service outcome.
    // handleRecognitionStart(): starting -> listening only; never undo stopping/aborting intent.
    // handleActivity(): observe audio/speech ending even during abort; ignore terminal events and late activity starts.
    // settleRecognition(): invalidate exact session first, detach listeners, clear active/status/activity, drop interim,
    // preserve finals, release native references. No new automatic starts, timers, or history across sessions.
    // stop(): set stopping before native stop, accept results until terminal; rollback on throw only if same active
    // session still owns that stopping transition and no newer abort intent exists. Never overwrite reentrant abort.
    // applyAbort(): set abort intent/aborting and drop interim BEFORE native abort; ignore result/start events;
    // keep active until terminal acknowledgement. On native throw retain abort intent and permit explicit retry.
    // Recheck identity/host after native getters and before every native call; callbacks run after transaction ends.

    function startRecognition(): boolean {
        if (destroyed || hostLost || admitting || mutationDepth > 0) {
            return false;
        }

        admitting = true;
        mutationDepth++;
        const previousResults = results;
        const settings = {
            lang: lang,
            continuous: continuous,
            interimResults: interimResults,
            maxAlternatives: maxAlternatives,
        };
        let session: SpeechToTextSession | null = null;
        let accepted = false;

        try {
            if (!isHostCurrent()) {
                handleHostLoss();

                return false;
            }

            if (active) return false;

            const Constructor = getNativeConstructor();

            if (!Constructor) {
                if (!destroyed && !hostLost) {
                    reportFailure("recognition-unavailable");
                }

                return false;
            }

            const native = new Constructor();

            session = {
                native: native,
                settings: settings,
                cleanups: [],
                submitted: false,
                settled: false,
                abortRequested: false,
                abortSubmitted: false,
                results: [],
                resetIndex: 0,
            };

            if (!isHostCurrent()) {
                handleHostLoss();

                return false;
            }

            if (settings.lang !== null) {
                native.lang = settings.lang;
            }

            if (!isHostCurrent()) {
                handleHostLoss();

                return false;
            }

            native.continuous = settings.continuous;

            if (!isHostCurrent()) {
                handleHostLoss();

                return false;
            }

            native.interimResults = settings.interimResults;

            if (!isHostCurrent()) {
                handleHostLoss();

                return false;
            }

            native.maxAlternatives = settings.maxAlternatives;

            if (!isHostCurrent()) {
                handleHostLoss();

                return false;
            }

            registerRecognitionEventListeners(session);

            if (!isHostCurrent()) {
                handleHostLoss();

                return false;
            }

            active = session;
            status = "starting";
            audioActive = false;
            speechActive = false;
            const start = native.start;

            if (!isSessionCurrent(session)) return false;

            if (typeof start !== "function") {
                throw new TypeError(`The native recognizer must provide start().`);
            }

            // Install ownership before dispatch for synchronous events. Do not call consumers before native start.
            session.submitted = true;
            results = [];

            Reflect.apply(start, native, []);

            accepted = true;

            if (!destroyed && !hostLost && !isHostCurrent()) {
                handleHostLoss();
            }

            return true;
        } catch {
            if (!destroyed && !hostLost && !isHostCurrent()) {
                handleHostLoss();
            }

            if (session) settleRecognition(session);

            if (!destroyed && !hostLost) {
                results = previousResults;

                reportFailure("recognition-start-failed");
            }

            return false;
        } finally {
            if (!accepted && session && !session.settled) {
                settleRecognition(session);
            }

            admitting = false;
            mutationDepth--;

            notify();
        }
    }

    function handleRecognitionStart(session: SpeechToTextSession): void {
        if (!isSessionCurrent(session) || session.abortRequested || status !== "starting") {
            return;
        }

        status = "listening";

        notify();
    }

    function handleActivity(session: SpeechToTextSession, kind: "audio" | "speech", value: boolean): void {
        if (!isSessionCurrent(session) || (session.abortRequested && value)) {
            return;
        }

        if (kind === "audio") {
            audioActive = value;
        } else {
            speechActive = value;
        }

        notify();
    }

    function settleRecognition(session: SpeechToTextSession): void {
        if (session.settled) return;

        session.settled = true;
        mutationDepth++;
        try {
            if (active === session) {
                active = null;
                status = "idle";
                audioActive = false;
                speechActive = false;
                results = results.filter(function (result) { return result.isFinal; });
            }

            session.native = null;
            session.submitted = false;
            session.results = [];

            for (const cleanup of session.cleanups.splice(0)) cleanup();
        } finally {
            mutationDepth--;
        }

        notify();
    }

    function stop(): boolean {
        if (destroyed || hostLost) return false;

        if (!isHostCurrent()) {
            handleHostLoss();

            return false;
        }

        if (!active || !active.submitted || (status !== "starting" && status !== "listening")) {
            return false;
        }

        const session = active;

        mutationDepth++;
        const previousStatus = status;
        const revision = ++controlRevision;

        try {
            if (!isSessionCurrent(session)) return false;

            status = "stopping";
            const native = session.native!;
            const stop = native.stop;

            if (!isSessionCurrent(session) || controlRevision !== revision || session.abortRequested) {
                return false;
            }

            if (typeof stop !== "function") {
                throw new TypeError(`The native recognizer must provide stop().`);
            }

            Reflect.apply(stop, native, []);

            if (!destroyed && !hostLost && !isHostCurrent()) {
                handleHostLoss();
            }

            return true;
        } catch {
            if (!destroyed && !hostLost && !isHostCurrent()) {
                handleHostLoss();
            }

            if (!destroyed && !hostLost) {
                if (active === session && !session.settled && controlRevision === revision && !session.abortRequested && status === "stopping") {
                    status = previousStatus;
                }

                reportFailure("recognition-control-failed", {
                    control: "stop",
                });
            }

            return false;
        } finally {
            mutationDepth--;

            notify();
        }
    }

    function applyAbort(): boolean {
        if (destroyed || hostLost) return false;

        if (!isHostCurrent()) {
            handleHostLoss();

            return false;
        }

        if (!active || !active.submitted || active.abortSubmitted) {
            return false;
        }

        const session = active;

        mutationDepth++;
        controlRevision++;
        try {
            if (!isSessionCurrent(session)) return false;

            session.abortRequested = true;
            session.abortSubmitted = true;
            status = "aborting";
            results = results.filter(function (result) { return result.isFinal; });
            const native = session.native!;
            const abort = native.abort;

            if (!isSessionCurrent(session)) return false;

            if (typeof abort !== "function") {
                throw new TypeError(`The native recognizer must provide abort().`);
            }

            Reflect.apply(abort, native, []);

            if (!destroyed && !hostLost && !isHostCurrent()) {
                handleHostLoss();
            }

            return true;
        } catch {
            if (!destroyed && !hostLost && !isHostCurrent()) {
                handleHostLoss();
            }

            if (!destroyed && !hostLost) {
                if (active === session && !session.settled) {
                    session.abortSubmitted = false;
                }

                reportFailure("recognition-control-failed", {
                    control: "abort",
                });
            }

            return false;
        } finally {
            mutationDepth--;

            notify();
        }
    }

    function isSessionCurrent(session: SpeechToTextSession): boolean {
        if (destroyed || hostLost) return false;

        if (!isHostCurrent()) {
            handleHostLoss();

            return false;
        }

        return active === session && !session.settled && session.native !== null && !destroyed && !hostLost;
    }

    function clearOwnedRecognition(): void {
        const session = active;
        const native = session?.native;
        const submitted = session?.submitted === true;

        if (session) settleRecognition(session);

        try {
            if (native && submitted && isOriginalRealmCurrent()) {
                const abort = native.abort;

                if (typeof abort === "function" && isOriginalRealmCurrent()) {
                    Reflect.apply(abort, native, []);
                }
            }
        } catch {

            // Teardown is unconditional local release, even if the browser refuses its best-effort abort.
        }
    }

    // endregion

    // region --- Transcripts ------------------------------------------------------------------------------------------
    let results: SpeechToTextResult[] = [];

    // Own visible results; full native result cache belongs to session. Results are copied, not native objects.
    // handleRecognitionResult(): verify exact active and !abortRequested; validate resultIndex/length and alternative
    // shapes, create replacement suffix [resultIndex,length), truncate removed interim tail, retain stable prefix.
    // Even resultIndex === length must truncate. Never append complete cumulative lists or dedupe by transcript text.
    // Commit atomically only if session AND original host remain current after every potentially reentrant read.
    // Malformed event reports recognition-result-invalid, does not
    // partially modify results. Preserve supplied text, validate confidence finite 0..1, nonempty alternatives.
    // resetTranscript(): clear visible results; move resetIndex to observed finalized prefix length; preserve hidden
    // final prefix indexing for later result events. Interim can reappear with new native hypotheses. No mic restart.
    // getResultCopies()/isSameResults(): deep copies and meaningful equality include all alternatives/confidences.

    function handleRecognitionResult(session: SpeechToTextSession, event: SpeechToTextNativeResultEvent): void {
        if (!isSessionCurrent(session) || session.abortRequested) {
            return;
        }

        mutationDepth++;
        try {
            const resultIndex = event.resultIndex;

            if (!isSessionCurrent(session) || session.abortRequested) {
                return;
            }

            const nativeResults = event.results;

            if (!isSessionCurrent(session) || session.abortRequested) {
                return;
            }

            const length = nativeResults.length;

            if (!isSessionCurrent(session) || session.abortRequested) {
                return;
            }

            if (!Number.isInteger(length) || length < 0 || length > 4294967295
                || !Number.isInteger(resultIndex) || resultIndex < 0 || resultIndex > length || resultIndex > session.results.length) {
                throw new TypeError(`Native result indices must describe a complete cumulative result list.`);
            }

            const next = session.results.slice(0, resultIndex);

            for (let index = resultIndex; index < length; index++) {
                const result = nativeResults[index];

                if (!isSessionCurrent(session) || session.abortRequested) {
                    return;
                }

                const isFinal = result.isFinal;

                if (!isSessionCurrent(session) || session.abortRequested) {
                    return;
                }

                const alternativeCount = result.length;

                if (!isSessionCurrent(session) || session.abortRequested) {
                    return;
                }

                if (typeof isFinal !== "boolean" || !Number.isInteger(alternativeCount) || alternativeCount < 1 || alternativeCount > 4294967295) {
                    throw new TypeError(`Native results must provide finality and at least one alternative.`);
                }

                const alternatives: SpeechToTextResult["alternatives"] = [];

                for (let alternativeIndex = 0; alternativeIndex < alternativeCount; alternativeIndex++) {
                    const alternative = result[alternativeIndex];

                    if (!isSessionCurrent(session) || session.abortRequested) {
                        return;
                    }

                    const transcript = alternative.transcript;

                    if (!isSessionCurrent(session) || session.abortRequested) {
                        return;
                    }

                    const confidence = alternative.confidence;

                    if (!isSessionCurrent(session) || session.abortRequested) {
                        return;
                    }

                    if (typeof transcript !== "string" || typeof confidence !== "number" || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
                        throw new TypeError(`Native alternatives must provide text and finite confidence from 0 through 1.`);
                    }

                    alternatives.push({
                        transcript: transcript,
                        confidence: confidence,
                    });
                }

                next.push({
                    index: index,
                    isFinal: isFinal,
                    alternatives: alternatives,
                });
            }

            if (!isSessionCurrent(session) || session.abortRequested) {
                return;
            }

            session.results = next;
            results = next.filter(function (result) { return result.index >= session.resetIndex; });
        } catch {
            if (isSessionCurrent(session) && !session.abortRequested) {
                reportFailure("recognition-result-invalid");
            }
        } finally {
            mutationDepth--;

            notify();
        }
    }

    function resetTranscript(): boolean {
        if (destroyed || hostLost) return false;

        if (!isHostCurrent()) {
            handleHostLoss();

            return false;
        }

        if (active) {
            let prefixLength = 0;

            while (active.results[prefixLength]?.isFinal) prefixLength++;
            active.resetIndex = prefixLength;
        }

        const changed = results.length > 0;

        results = [];

        notify();

        return changed;
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    // destroy(): destroyed first; cancel delivery/pending failures, invalidate active and detach; best-effort abort
    // owned submitted recognizer only when original realm remains current; release all listeners/references/callbacks,
    // empty transcripts, set unsupported idle. Idempotent, no consumer callbacks. No native access on later methods.

    function destroy(): void {
        if (destroyed) return;

        destroyed = true;
        supported = false;
        results = [];

        clearConsumerResources();

        mutationDepth++;
        try {
            clearOwnedRecognition();

            status = "idle";
            audioActive = false;
            speechActive = false;

            for (const cleanup of cleanups.splice(0)) {
                try { cleanup(); } catch { /* Continue releasing independent local resources. */ }
            }

            listenerCleanups.clear();

            nativeConstructor = null;
        } finally {
            mutationDepth--;
        }
    }

    function clearConsumerResources(): void {
        notifier.destroy();
        subscribers.clear();

        lastEmittedState = null;
        pendingFailures.length = 0;
        onChange = undefined;
        onError = undefined;
        configValues.onChange = undefined;
        configValues.onError = undefined;
        lang = null;
        configValues.lang = null;
        reportError = createErrorReporter(undefined);
        options = {
            element: element,
            config: {},
        };

        for (const cleanup of cleanups.splice(0)) {
            try { cleanup(); } catch { /* Release every remaining callback even if native removal fails. */ }
        }

        listenerCleanups.clear();
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        start: startRecognition,
        stop: stop,
        abort: applyAbort,
        reset: resetTranscript,
        destroy: destroy,
    };
}

function getResultCopies(results: SpeechToTextResult[]): SpeechToTextResult[] {
    return results.map(function (result) {
        return {
            index: result.index,
            isFinal: result.isFinal,
            alternatives: result.alternatives.map(function (alternative) {
                return {
                    transcript: alternative.transcript,
                    confidence: alternative.confidence,
                };
            }),
        };
    });
}

function isSameResults(left: SpeechToTextResult[], right: SpeechToTextResult[]): boolean {
    return left.length === right.length && left.every(function (result, index) {
        const previous = right[index];

        return result.index === previous.index && result.isFinal === previous.isFinal
            && result.alternatives.length === previous.alternatives.length
            && result.alternatives.every(function (alternative, alternativeIndex) {
                return alternative.transcript === previous.alternatives[alternativeIndex].transcript
                    && alternative.confidence === previous.alternatives[alternativeIndex].confidence;
            });
    });
}

function validateSpeechSettings(settings: SpeechToTextConfigFields): void {
    if (settings.lang !== null && (typeof settings.lang !== "string" || settings.lang.length === 0 || /\s/u.test(settings.lang))) {
        throw new TypeError(`recognition.lang must be null or a nonempty language tag without whitespace.`);
    }

    if (typeof settings.continuous !== "boolean") {
        throw new TypeError(`recognition.continuous.enabled must be a boolean.`);
    }

    if (typeof settings.interimResults !== "boolean") {
        throw new TypeError(`recognition.interimResults.enabled must be a boolean.`);
    }

    if (!Number.isInteger(settings.maxAlternatives) || settings.maxAlternatives < 1 || settings.maxAlternatives > 4294967295) {
        throw new TypeError(`recognition.maxAlternatives must be an integer from 1 through 4294967295.`);
    }
}

const configurationLayout = {
    lang: {
        path: ["recognition", "lang"],
    },
    continuous: {
        path: ["recognition", "continuous", "enabled"],
    },
    interimResults: {
        path: ["recognition", "interimResults", "enabled"],
    },
    maxAlternatives: {
        path: ["recognition", "maxAlternatives"],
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
