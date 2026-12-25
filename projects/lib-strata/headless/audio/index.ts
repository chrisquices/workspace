import { createMediaSessionSnapshot } from "#headless/core/media.js";
import SignalsmithStretch from "signalsmith-stretch";
import { callConsumer, createErrorReporter, createNotifier, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { AudioConfigFields, AudioConfigValues, AudioReactiveConfig, AudioSource, AudioMediaSession, AudioState, AudioOptions, AudioEngine, StretchNode, AudioWindow } from "#headless/audio/types.js";

export type { AudioConfigSnapshot, AudioReactiveConfig, AudioSource, AudioArtwork, AudioMediaSession, AudioError, AudioState, AudioConfig, AudioOptions, AudioEngine } from "#headless/audio/types.js";

export const AUDIO_WAVEFORM_SIZE = 2048;

export function createAudio(options: AudioOptions): AudioEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: audio, config: config } = options;
    const {
        audioId: audioId,
        playerContainer: playerContainer = audio,
        sources: initialSources = [],
        playback: {
            volume: initialVolume = audio.volume,
            muted: initialMuted = audio.muted,
            rate: initialPlaybackRate = audio.playbackRate,
            autoplay: {
                enabled: autoplayEnabled = false,
            } = {},
            loop: {
                enabled: initialLoop = audio.loop,
            } = {},
        } = {},
        shortcuts: {
            enabled: keyboardShortcutsEnabled = true,
            seekStep: keyboardSeekStep = 5,
            volumeStep: keyboardVolumeStep = 0.05,
        } = {},
        mediaSession: mediaSession = null,
        pitch: {
            enabled: pitchShiftEnabled = false,
            semitones: initialPitchSemitones = 0,
        } = {},
        waveform: {
            enabled: waveformEnabled = false,
        } = {},
        watchProgress: {
            enabled: watchProgressEnabled = false,
            saveInterval: watchProgressSaveInterval = 1000,
        } = {},
        persistSettings: {
            enabled: persistSettingsEnabled = false,
        } = {},
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createAudio: 'options' must be an object.`);
        }

        if (!options.element || typeof options.element.addEventListener !== "function" || typeof options.element.removeEventListener !== "function" || typeof options.element.play !== "function" || typeof options.element.pause !== "function" || typeof options.element.ownerDocument?.createElement !== "function") {
            throw new TypeError(`createAudio: 'element' must be a media element with an owner document.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createAudio: 'config' must be an options object.`);
        }

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof AudioConfigFields>) {
        if (update) {
            if (destroyed) return false;

            const values = Object.assign({
                audioId: configValues.audioId,
                onChange: configValues.onChange,
                onError: configValues.onError,
                playerContainer: configValues.playerContainer,
                autoplayEnabled: configValues.autoplayEnabled,
                keyboardShortcutsEnabled: configValues.keyboardShortcutsEnabled,
                keyboardSeekStep: configValues.keyboardSeekStep,
                keyboardVolumeStep: configValues.keyboardVolumeStep,
                mediaSession: configValues.mediaSession,
                pitchShiftEnabled: configValues.pitchShiftEnabled,
                waveformEnabled: configValues.waveformEnabled,
                watchProgressEnabled: configValues.watchProgressEnabled,
                watchProgressSaveInterval: configValues.watchProgressSaveInterval,
                persistSettingsEnabled: configValues.persistSettingsEnabled,
                sources: getSources(),
                volume: getVolume(),
                muted: isMuted(),
                playbackRate: getPlaybackRate(),
                loopEnabled: isLoopEnabled(),
                pitchSemitones: getPitchSemitones(),
            }, update.values as Partial<AudioConfigFields>, {
                [update.key]: update.value,
            });

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            if (values.audioId !== undefined && typeof values.audioId !== "string") {
                throw new TypeError(`audioId must be a string when provided.`);
            }

            if (!values.playerContainer || typeof values.playerContainer.addEventListener !== "function" || typeof values.playerContainer.removeEventListener !== "function") {
                throw new TypeError(`playerContainer must be a DOM element.`);
            }

            for (const key of ["autoplayEnabled", "loopEnabled", "keyboardShortcutsEnabled", "pitchShiftEnabled", "waveformEnabled", "watchProgressEnabled", "persistSettingsEnabled", "muted"] as const) {
                if (typeof values[key] !== "boolean") {
                    throw new TypeError(`${key} must be a boolean.`);
                }
            }

            if (typeof values.volume !== "number" || !Number.isFinite(values.volume) || values.volume < 0 || values.volume > 1) {
                throw new TypeError(`playback.volume must be a number from 0 to 1.`);
            }

            if (typeof values.playbackRate !== "number" || !Number.isFinite(values.playbackRate) || values.playbackRate < 0.5 || values.playbackRate > 2) {
                throw new TypeError(`playback.rate must be a number from 0.5 to 2.`);
            }

            if (typeof values.pitchSemitones !== "number" || !Number.isFinite(values.pitchSemitones)) {
                throw new TypeError(`pitch.semitones must be a finite number.`);
            }

            if (typeof values.keyboardSeekStep !== "number" || !Number.isFinite(values.keyboardSeekStep) || values.keyboardSeekStep <= 0) {
                throw new TypeError(`shortcuts.seekStep must be a positive number.`);
            }

            if (typeof values.keyboardVolumeStep !== "number" || !Number.isFinite(values.keyboardVolumeStep) || values.keyboardVolumeStep <= 0 || values.keyboardVolumeStep > 1) {
                throw new TypeError(`shortcuts.volumeStep must be greater than 0 and at most 1.`);
            }

            if (typeof values.watchProgressSaveInterval !== "number" || !Number.isFinite(values.watchProgressSaveInterval) || values.watchProgressSaveInterval < 0) {
                throw new TypeError(`watchProgress.saveInterval must be a non-negative number.`);
            }

            if (values.watchProgressEnabled && (typeof values.audioId !== "string" || !values.audioId.trim())) {
                throw new TypeError(`createAudio: 'audioId' must be a non-empty string when 'watchProgress.enabled' is true.`);
            }

            validateSources(values.sources);

            if (values.mediaSession !== null && (!values.mediaSession || typeof values.mediaSession !== "object" || Array.isArray(values.mediaSession))) {
                throw new TypeError(`createAudio: mediaSession must be a metadata object or null.`);
            }

            validateMediaSession(values.mediaSession);

            return !destroyed;
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }

        if (audioId !== undefined && typeof audioId !== "string") {
            throw new TypeError(`audioId must be a string when provided.`);
        }

        if (!playerContainer || typeof playerContainer.addEventListener !== "function" || typeof playerContainer.removeEventListener !== "function") {
            throw new TypeError(`playerContainer must be a DOM element.`);
        }

        if (!Array.isArray(initialSources)) {
            throw new TypeError(`sources must be an array.`);
        }

        if (typeof initialVolume !== "number" || !Number.isFinite(initialVolume) || initialVolume < 0 || initialVolume > 1) {
            throw new TypeError(`playback.volume must be a number from 0 to 1.`);
        }

        if (typeof initialMuted !== "boolean") {
            throw new TypeError(`playback.muted must be a boolean.`);
        }

        if (typeof initialPlaybackRate !== "number" || !Number.isFinite(initialPlaybackRate) || initialPlaybackRate < 0.5 || initialPlaybackRate > 2) {
            throw new TypeError(`playback.rate must be a number from 0.5 to 2.`);
        }

        if (typeof autoplayEnabled !== "boolean") {
            throw new TypeError(`playback.autoplay.enabled must be a boolean.`);
        }

        if (typeof initialLoop !== "boolean") {
            throw new TypeError(`playback.loop.enabled must be a boolean.`);
        }

        if (typeof keyboardShortcutsEnabled !== "boolean") {
            throw new TypeError(`shortcuts.enabled must be a boolean.`);
        }

        if (typeof pitchShiftEnabled !== "boolean") {
            throw new TypeError(`pitch.enabled must be a boolean.`);
        }

        if (typeof waveformEnabled !== "boolean") {
            throw new TypeError(`waveform.enabled must be a boolean.`);
        }

        if (typeof watchProgressEnabled !== "boolean") {
            throw new TypeError(`watchProgress.enabled must be a boolean.`);
        }

        if (typeof persistSettingsEnabled !== "boolean") {
            throw new TypeError(`persistSettings.enabled must be a boolean.`);
        }

        if (typeof keyboardSeekStep !== "number" || !Number.isFinite(keyboardSeekStep) || keyboardSeekStep <= 0) {
            throw new TypeError(`shortcuts.seekStep must be a positive number.`);
        }

        if (typeof keyboardVolumeStep !== "number" || !Number.isFinite(keyboardVolumeStep) || keyboardVolumeStep <= 0 || keyboardVolumeStep > 1) {
            throw new TypeError(`shortcuts.volumeStep must be greater than 0 and at most 1.`);
        }

        if (mediaSession !== null && (typeof mediaSession !== "object" || Array.isArray(mediaSession))) {
            throw new TypeError(`mediaSession must be a metadata object.`);
        }

        if (typeof initialPitchSemitones !== "number" || !Number.isFinite(initialPitchSemitones)) {
            throw new TypeError(`pitch.semitones must be a finite number.`);
        }

        if (typeof watchProgressSaveInterval !== "number" || !Number.isFinite(watchProgressSaveInterval) || watchProgressSaveInterval < 0) {
            throw new TypeError(`watchProgress.saveInterval must be a non-negative number.`);
        }

        if (watchProgressEnabled && (typeof audioId !== "string" || !audioId.trim())) {
            throw new TypeError(`createAudio: 'audioId' must be a non-empty string when 'watchProgress.enabled' is true.`);
        }

        validateSources(initialSources);
        validateMediaSession(mediaSession);
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const ownerDocument = audio.ownerDocument;
    const browserNavigator = ownerDocument.defaultView?.navigator ?? null;
    let destroyed = false;
    const configValues: AudioConfigValues = {
        audioId: audioId,
        playerContainer: playerContainer,
        autoplayEnabled: autoplayEnabled,
        keyboardShortcutsEnabled: keyboardShortcutsEnabled,
        keyboardSeekStep: keyboardSeekStep,
        keyboardVolumeStep: keyboardVolumeStep,
        mediaSession: createMediaSessionSnapshot(mediaSession),
        pitchShiftEnabled: pitchShiftEnabled,
        waveformEnabled: waveformEnabled,
        watchProgressEnabled: watchProgressEnabled,
        watchProgressSaveInterval: watchProgressSaveInterval,
        persistSettingsEnabled: persistSettingsEnabled,
        onChange: onChange,
        onError: onError,
    };

    function init() {
        observedMedia = getMediaObservation();

        subscribe(function (state) {
            if (configValues.onChange) {
                callConsumer(configValues.onChange, state);
            }
        });
        registerAllEventListeners();

        if (initialSources.length) {
            applySources(initialSources);
        }

        if (destroyed) return;

        audio.volume = initialVolume;
        audio.muted = initialMuted;
        audio.playbackRate = initialPlaybackRate;
        audio.loop = initialLoop;

        if (configValues.pitchShiftEnabled) {
            applyPreservesPitch();
        }

        if (initialPitchSemitones) {
            void setPitch(initialPitchSemitones);
        }

        applyPersistedSettings();
        applyMediaSession();

        if (configValues.waveformEnabled && isPlaying()) {
            createPlaybackAudio();
        }

        if (configValues.autoplayEnabled) {
            void startAutoplay();
        }

        if (!hasNotified) {
            observedMedia = getMediaObservation();

            configuration.hasChanges();
        }
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = []; // teardown functions, collected so everything can be undone at once

    let playerCleanup: (() => void) | null = null;

    function registerEventListener<K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, handler: (event: HTMLElementEventMap[K]) => void) {
        function handleEvent(event: Event) {
            if (!destroyed) {
                handler(event as HTMLElementEventMap[K]);
            }
        }

        target.addEventListener(type, handleEvent);
        cleanups.push(removeEventListener);

        function removeEventListener() {
            target.removeEventListener(type, handleEvent);
        }

        return removeEventListener;
    }

    function registerAllEventListeners() {

        // Playback State
        registerEventListener(
            audio,
            "play",
            function () {
                createPlaybackAudio();
                notify();
            },
        );

        // AB Loop Controls / Watch Progress
        registerEventListener(
            audio,
            "timeupdate",
            function () {
                syncAbLoop();

                if (destroyed) return;

                saveWatchProgress(false);
                notify();
            },
        );

        // Playback Controls
        registerEventListener(
            audio,
            "progress",
            function () {
                notify();
            },
        );
        registerEventListener(
            audio,
            "durationchange",
            function () {
                notify();
            },
        );
        registerEventListener(
            audio,
            "seeking",
            function () {
                removeWaveformConnection();
                notify();
            },
        );

        // Watch Progress / State
        registerEventListener(
            audio,
            "seeked",
            function () {
                syncPlaybackAudio();
                saveWatchProgress(true);
                notify();
            },
        );
        registerEventListener(
            audio,
            "pause",
            function () {
                removeWaveformConnection();
                setBuffering(false);
                saveWatchProgress(true);
                notify();
            },
        );
        registerEventListener(
            audio,
            "ended",
            function () {
                removeWaveformConnection();
                setBuffering(false);
                saveWatchProgress(true);
                notify();
            },
        );
        registerEventListener(
            audio,
            "loadedmetadata",
            function () {
                syncPlaybackAudio();
                notify();
            },
        );

        // State
        registerEventListener(
            audio,
            "waiting",
            function () {
                removeWaveformConnection();
                setBuffering(true);
                notify();
            },
        );
        registerEventListener(
            audio,
            "stalled",
            function () {
                removeWaveformConnection();
                setBuffering(true);
                notify();
            },
        );
        registerEventListener(
            audio,
            "playing",
            function () {
                setBuffering(false);
                syncPlaybackAudio();
                notify();
            },
        );
        registerEventListener(
            audio,
            "canplay",
            function () {
                setBuffering(false);
                syncPlaybackAudio();
                notify();
            },
        );
        registerEventListener(audio, "emptied", resetWaveformSource);

        // Persisted Settings — no saves here: persistence rides the setters, so engine/browser-caused

        // changes (a native load() rate reset) never masquerade as user preference.
        registerEventListener(
            audio,
            "volumechange",
            function () {
                notify();
            },
        );
        registerEventListener(
            audio,
            "ratechange",
            function () {
                notify();
            },
        );

        // Keyboard Shortcuts
        registerPlayerEventListeners();

        // Error Handling
        registerEventListener(
            audio,
            "error",
            function () {
                removeWaveformConnection();
                reportMediaError();
            },
        );
    }

    function registerPlayerEventListeners() {
        if (playerCleanup) {
            playerCleanup();

            const index = cleanups.indexOf(playerCleanup);

            if (index !== -1) cleanups.splice(index, 1);

            playerCleanup = null;
        }

        // Keyboard Shortcuts
        const detach = registerEventListener(configValues.playerContainer, "keydown", handleKeyboardShortcut);

        playerCleanup = detach;
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    let stateChanged = false; // engine-owned primitives mark changes at their mutation sites
    let hasNotified = false;
    let observedMedia: ReturnType<typeof getMediaObservation>;
    let notifiedPitchSemitones = 0;
    let notifiedPitchActive = false;
    const subscriptions = new WeakMap<(state: AudioState) => void, (state: AudioState) => void>();
    const notifier = createNotifier(function () {
        const state = getState();

        syncMediaSessionState(state);

        return state;
    });

    // Subscription is silent. Stable wrappers preserve Set identity while each consumer owns its nested snapshots.
    function subscribe(listener: (state: AudioState) => void): () => void {
        if (typeof listener !== "function") {
            throw new TypeError(`createNotifier: 'listener' must be a function.`);
        }

        if (destroyed) return function unsubscribe() {};

        let wrapped = subscriptions.get(listener);

        if (!wrapped) {
            function callListener(state: AudioState) {
                listener({
                    config: state.config,
                    source: state.source,
                    paused: state.paused,
                    ended: state.ended,
                    playing: state.playing,
                    buffering: state.buffering,
                    seeking: state.seeking,
                    live: state.live,
                    currentTime: state.currentTime,
                    currentTimeFormatted: state.currentTimeFormatted,
                    duration: state.duration,
                    durationFormatted: state.durationFormatted,
                    remainingTime: state.remainingTime,
                    remainingTimeFormatted: state.remainingTimeFormatted,
                    volume: state.volume,
                    volumeFormatted: state.volumeFormatted,
                    muted: state.muted,
                    playbackRate: state.playbackRate,
                    loop: state.loop,
                    abLoopStart: state.abLoopStart,
                    abLoopEnd: state.abLoopEnd,
                    abLoopStartFormatted: state.abLoopStartFormatted,
                    abLoopEndFormatted: state.abLoopEndFormatted,
                    abLoopReady: state.abLoopReady,
                    abLoopPhase: state.abLoopPhase,
                    autoplay: state.autoplay,
                    autoplayAttempted: state.autoplayAttempted,
                    autoplayBlocked: state.autoplayBlocked,
                    keyboardShortcuts: state.keyboardShortcuts,
                    persistSettings: state.persistSettings,
                    sources: state.sources.map(function (source) {
                        return {
                            src: source.src,
                            type: source.type,
                        };
                    }),
                    bufferedRanges: state.bufferedRanges.map(function (range) {
                        return {
                            startPercent: range.startPercent,
                            endPercent: range.endPercent,
                        };
                    }),
                    pitchShift: {
                        supported: state.pitchShift.supported,
                        enabled: state.pitchShift.enabled,
                        active: state.pitchShift.active,
                        semitones: state.pitchShift.semitones,
                    },
                    watchProgress: {
                        enabled: state.watchProgress.enabled,
                        restored: state.watchProgress.restored,
                        savedTime: state.watchProgress.savedTime,
                        savedTimeFormatted: state.watchProgress.savedTimeFormatted,
                        watchedPercent: state.watchProgress.watchedPercent,
                    },
                });
            }

            wrapped = callListener;

            subscriptions.set(listener, wrapped);
        }

        return notifier.subscribe(wrapped);
    }

    function notify() {
        if (configuration.isApplying()) return;
        if (destroyed) return;

        configuration.sync();

        const configChanged = configuration.hasChanges();

        if (destroyed) return;

        const next = getMediaObservation();
        const previous = observedMedia;
        const pitchActive = isPitchShiftActive();
        const changed = configChanged || stateChanged
            || pitchSemitones !== notifiedPitchSemitones || pitchActive !== notifiedPitchActive
            || next.source !== previous.source || next.paused !== previous.paused || next.ended !== previous.ended
            || next.seeking !== previous.seeking || next.live !== previous.live || next.currentTime !== previous.currentTime
            || next.duration !== previous.duration || next.volume !== previous.volume || next.muted !== previous.muted
            || next.playbackRate !== previous.playbackRate || next.loop !== previous.loop
            || next.pitchSupported !== previous.pitchSupported || next.savedTime !== previous.savedTime
            || next.sources.length !== previous.sources.length
            || next.sources.some(function (source, index) {
                return source.src !== previous.sources[index].src || source.type !== previous.sources[index].type;
            })
            || next.bufferedRanges.length !== previous.bufferedRanges.length
            || next.bufferedRanges.some(function (range, index) {
                return range.startPercent !== previous.bufferedRanges[index].startPercent
                    || range.endPercent !== previous.bufferedRanges[index].endPercent;
            });

        observedMedia = next;
        notifiedPitchSemitones = pitchSemitones;
        notifiedPitchActive = pitchActive;
        stateChanged = false;

        if (changed) {
            hasNotified = true;

            notifier.notify();
        }
    }

    // A snapshot of the media element's current playback state — consumers render from this.
    function getState(): AudioState {
        const source = getSource();
        const sources = getSources();
        const paused = isPaused();
        const ended = hasEnded();
        const playing = isPlaying();
        const buffering = isBuffering();
        const seeking = isSeeking();
        const live = isLive();
        const currentTime = getCurrentTime();
        const currentTimeFormatted = getCurrentTimeFormatted();
        const duration = getDuration();
        const durationFormatted = getDurationFormatted();
        const bufferedRanges = getBufferedRanges(duration);
        const remainingTime = getRemainingTime(currentTime, duration);
        const remainingTimeFormatted = getRemainingTimeFormatted();
        const volume = getVolume();
        const volumeFormatted = getVolumeFormatted();
        const muted = isMuted();
        const playbackRate = getPlaybackRate();
        const loop = isLoopEnabled();
        const abLoopStart = getAbLoopStart();
        const abLoopEnd = getAbLoopEnd();
        const abLoopStartFormatted = getAbLoopStartFormatted();
        const abLoopEndFormatted = getAbLoopEndFormatted();
        const abLoopReady = isAbLoopReady();
        const abLoopPhase = getAbLoopPhase();
        const autoplay = isAutoplayEnabled();
        const autoplayAttempted = isAutoplayAttempted();
        const autoplayBlocked = isAutoplayBlocked();
        const keyboardShortcuts = isKeyboardShortcutsEnabled();
        const persistSettings = isPersistSettingsEnabled();
        const pitchShift = getPitchShiftState();
        const watchProgress = getWatchProgressState(currentTime, duration);

        return {
            config: configuration.getSnapshot(),
            source: source,
            sources: sources,
            paused: paused,
            ended: ended,
            playing: playing,
            buffering: buffering,
            seeking: seeking,
            live: live,
            currentTime: currentTime,
            currentTimeFormatted: currentTimeFormatted,
            duration: duration,
            durationFormatted: durationFormatted,
            bufferedRanges: bufferedRanges,
            remainingTime: remainingTime,
            remainingTimeFormatted: remainingTimeFormatted,
            volume: volume,
            volumeFormatted: volumeFormatted,
            muted: muted,
            playbackRate: playbackRate,
            loop: loop,
            abLoopStart: abLoopStart,
            abLoopEnd: abLoopEnd,
            abLoopStartFormatted: abLoopStartFormatted,
            abLoopEndFormatted: abLoopEndFormatted,
            abLoopReady: abLoopReady,
            abLoopPhase: abLoopPhase,
            autoplay: autoplay,
            autoplayAttempted: autoplayAttempted,
            autoplayBlocked: autoplayBlocked,
            keyboardShortcuts: keyboardShortcuts,
            persistSettings: persistSettings,
            pitchShift: pitchShift,
            watchProgress: watchProgress,
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<AudioConfigFields, AudioReactiveConfig>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        read: {
            sources: getSources,
            volume: getVolume,
            muted: isMuted,
            playbackRate: getPlaybackRate,
            loopEnabled: isLoopEnabled,
            pitchSemitones: getPitchSemitones,
        },
        apply: {
            audioId: setAudioId,
            playerContainer: setPlayerContainer,
            sources: setSources,
            volume: setVolume,
            muted: setMuted,
            playbackRate: setPlaybackRate,

            autoplayEnabled: function (value) { void setAutoplay(value); },

            loopEnabled: setLoop,
            keyboardShortcutsEnabled: setKeyboardShortcuts,
            mediaSession: setMediaSession,
            pitchShiftEnabled: setPitchShiftEnabled,

            pitchSemitones: function (value) { void setPitch(value); },

            waveformEnabled: setWaveformEnabled,
            watchProgressEnabled: setWatchProgressEnabled,
            persistSettingsEnabled: setPersistSettingsEnabled,

            onChange: function (value) { configValues.onChange = value; },

            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter(value);
            },
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (destroyed) return;

            reportError("config-update-failed", "An audio setting could not be updated.", {
                key: update.key,
                error: error,
            });
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    function reportMediaError(playbackError: unknown = null) {
        const mediaError = audio.error;

        if (mediaError) {
            if (mediaError.code === 1) {
                return reportError("loading-aborted", "Audio loading was interrupted.");
            }

            if (mediaError.code === 2) {
                return reportError("network-error", "The audio could not be loaded because of a network error.");
            }

            if (mediaError.code === 3) {
                return reportError("decode-error", "The audio could not be decoded.");
            }

            if (mediaError.code === 4) {
                return reportError("unsupported-source", "This audio source is not supported.");
            }

            return reportError("media-error", "The audio could not be loaded.");
        }

        if (playbackError && (playbackError as { name?: unknown }).name === "NotAllowedError") {
            return reportError("playback-blocked", "Playback was blocked by the browser.");
        }

        if (playbackError) {
            return reportError("playback-failed", "Playback could not start.");
        }

        return reportError("media-error", "The audio could not be loaded.");
    }

    // endregion

    // region --- State Readings ---------------------------------------------------------------------------------------
    // Native media properties and storage can change outside this engine. Observe their published

    // primitives without formatting or serializing the full state; public reads always remain live.
    function getMediaObservation() {
        return {
            source: getSource(),
            sources: getSources(),
            paused: isPaused(),
            ended: hasEnded(),
            seeking: isSeeking(),
            live: isLive(),
            currentTime: getCurrentTime(),
            duration: getDuration(),
            bufferedRanges: getBufferedRanges(getDuration()),
            volume: getVolume(),
            muted: isMuted(),
            playbackRate: getPlaybackRate(),
            loop: isLoopEnabled(),
            pitchSupported: isPitchShiftSupported(),
            savedTime: getSavedWatchTime(),
        };
    }

    function getSource() {
        return audio.currentSrc || audio.src || "";
    }

    function getSources() {
        const sources = [];

        if (audio.src) {
            sources.push({
                src: audio.src,
                type: "",
            });
        }

        audio
            .querySelectorAll("source")
            .forEach(function (source) {
                sources.push({
                    src: source.src,
                    type: source.type || "",
                });
            });

        return sources;
    }

    function isPaused() {
        return audio.paused;
    }

    function hasEnded() {
        return audio.ended;
    }

    function isPlaying() {
        return !audio.paused && !audio.ended;
    }

    function isBuffering() {
        return buffering;
    }

    function getBufferedRanges(duration: number) {
        const ranges: { startPercent: number, endPercent: number }[] = [];

        if (!duration || !audio.buffered) return ranges;

        for (let index = 0; index < audio.buffered.length; index++) {
            const start = audio.buffered.start(index);
            const end = audio.buffered.end(index);

            ranges.push({
                startPercent: start / duration * 100,
                endPercent: end / duration * 100,
            });
        }

        return ranges;
    }

    function isSeeking() {
        return audio.seeking;
    }

    function isLive() {
        return audio.duration === Infinity; // a live stream reports an infinite duration
    }

    function getCurrentTime() {
        if (!Number.isFinite(audio.currentTime)) return 0;

        return audio.currentTime;
    }

    function getCurrentTimeFormatted() {
        return formatTime(getCurrentTime());
    }

    function getDuration() {
        if (!Number.isFinite(audio.duration)) return 0;

        return audio.duration;
    }

    function getDurationFormatted() {
        return formatTime(getDuration());
    }

    function getRemainingTime(currentTime: number, duration: number) {
        if (!duration) return 0;

        return Math.max(0, duration - currentTime);
    }

    function getRemainingTimeFormatted() {
        return `-${formatTime(getRemainingTime(getCurrentTime(), getDuration()))}`;
    }

    function getVolume() {
        return audio.volume;
    }

    function getVolumeFormatted() {
        return formatVolume(getVolume());
    }

    function isMuted() {
        return audio.muted;
    }

    function getPlaybackRate() {
        return audio.playbackRate;
    }

    function isLoopEnabled() {
        return audio.loop;
    }

    function getAbLoopStart() {
        return abLoopStart ?? 0;
    }

    function getAbLoopEnd() {
        return abLoopEnd;
    }

    function getAbLoopStartFormatted() {
        return formatTime(getAbLoopStart());
    }

    function getAbLoopEndFormatted() {
        return formatTime(getAbLoopEnd());
    }

    function isAbLoopReady() {
        return getAbLoopEnd() > getAbLoopStart();
    }

    function getAbLoopPhase() {
        if (isAbLoopReady()) return "looping";
        if (abLoopStart !== null) return "pending";

        return "idle";
    }

    function isAutoplayEnabled() {
        return configValues.autoplayEnabled;
    }

    function isAutoplayAttempted() {
        return autoplayAttempted;
    }

    function isAutoplayBlocked() {
        return autoplayBlocked;
    }

    function isKeyboardShortcutsEnabled() {
        return configValues.keyboardShortcutsEnabled;
    }

    function isPersistSettingsEnabled() {
        return configValues.persistSettingsEnabled;
    }

    function getWatchProgressState(currentTime: number, duration: number) {
        const safeSavedTime = getSavedWatchTime();

        return {
            enabled: configValues.watchProgressEnabled,
            restored: watchProgressRestored,
            savedTime: safeSavedTime,
            savedTimeFormatted: formatTime(safeSavedTime),
            watchedPercent: duration ? Math.max(0, Math.min(currentTime / duration * 100, 100)) : 0,
        };
    }

    // endregion

    // region --- Settings ---------------------------------------------------------------------------------------------
    function setAudioId(value: string | undefined) {
        if (configValues.audioId === value) return;

        saveWatchProgress(true);

        configValues.audioId = value;
        watchProgressRestored = false;
        lastWatchProgressSaveTime = 0;
        stateChanged = true;

        notify();
    }

    function setPlayerContainer(value: HTMLElement) {
        if (configValues.playerContainer === value) return;

        const previous = configValues.playerContainer;

        configValues.playerContainer = value;

        try {
            registerPlayerEventListeners();
        } catch (error) {
            configValues.playerContainer = previous;

            registerPlayerEventListeners();

            throw error;
        }
    }

    function setPitchShiftEnabled(value: boolean) {
        if (configValues.pitchShiftEnabled === value) {
            return;
        }

        configValues.pitchShiftEnabled = value;
        stateChanged = true;

        if (value) {
            applyPreservesPitch();

            void setPitch(pitchSemitones);
        } else {
            applyPitchSemitones();
        }

        notify();
    }

    function setWatchProgressEnabled(value: boolean) {
        if (configValues.watchProgressEnabled === value) {
            return;
        }

        if (!value) saveWatchProgress(true);

        configValues.watchProgressEnabled = value;
        watchProgressRestored = false;
        lastWatchProgressSaveTime = 0;
        stateChanged = true;

        notify();
    }

    function setPersistSettingsEnabled(value: boolean) {
        if (configValues.persistSettingsEnabled === value) {
            return;
        }

        configValues.persistSettingsEnabled = value;
        stateChanged = true;
        if (value) applyPersistedSettings();

        notify();
    }

    // endregion

    // region --- Sources ----------------------------------------------------------------------------------------------
    let sourceRevision = 0;

    function load(revision = ++sourceRevision): boolean {
        if (destroyed) return false;

        autoplayAttempt++;

        resetWaveformSource();

        // Clear transient media state
        stateChanged ||= buffering || abLoopStart !== null || abLoopEnd !== 0 || watchProgressRestored;
        buffering = false;
        abLoopStart = null;
        abLoopEnd = 0;
        watchProgressRestored = false;
        lastWatchProgressSaveTime = 0;

        audio.load();

        if (destroyed || revision !== sourceRevision) {
            return false;
        }

        notify();

        return true;
    }

    function applySources(sources: AudioSource[], revision = ++sourceRevision) {
        audio.pause();

        if (destroyed || revision !== sourceRevision) {
            return false;
        }

        audio.removeAttribute("src");

        audio
            .querySelectorAll("source")
            .forEach(function (source) {
                source.remove();
            });

        sources.forEach(function (source: AudioSource) {
            const sourceElement = ownerDocument.createElement("source");

            sourceElement.src = source.src;

            if (source.type) {
                sourceElement.type = source.type;
            }

            audio.appendChild(sourceElement);
        });

        return load(revision);
    }

    function setSources(nextSources: AudioSource[]): boolean {
        if (destroyed) return false;

        const revision = ++sourceRevision;
        const playbackRate = getPlaybackRate();
        const rateRevision = playbackRateRevision;
        const loaded = applySources(nextSources, revision);

        if (destroyed || revision !== sourceRevision) {
            return false;
        }

        if (rateRevision === playbackRateRevision && getPlaybackRate() !== playbackRate) {
            audio.playbackRate = playbackRate;
        }

        if (configValues.pitchShiftEnabled) {
            applyPreservesPitch();
        }

        applyMediaSession();
        notify();

        return loaded;
    }

    // endregion

    // region --- Playback Controls ------------------------------------------------------------------------------------
    let buffering = false;

    function setBuffering(enabled: boolean) {
        if (buffering === enabled) return;

        buffering = enabled;
        stateChanged = true;
    }

    function setCurrentTime(time: number) {
        const nextTime = clampSeekTime(time);

        if (getCurrentTime() === nextTime) return false;

        audio.currentTime = nextTime;

        return true;
    }

    async function play(): Promise<boolean> {
        if (destroyed) return false;

        const revision = sourceRevision;

        createPlaybackAudio();

        if (destroyed || revision !== sourceRevision) {
            return false;
        }

        if (isPlaying()) return true;

        try {
            await audio.play();
        } catch (error) {
            if (destroyed || revision !== sourceRevision) {
                return false;
            }

            if (error && (error as { name?: unknown }).name === "AbortError") {
                return false;
            } // superseded by a competing load — not a failure worth reporting

            reportMediaError(error);

            return false;
        }

        if (destroyed || revision !== sourceRevision) {
            return false;
        }

        syncPlaybackAudio();
        notify();

        return true;
    }

    function pause(): boolean {
        if (destroyed) return false;
        if (audio.paused) return true;

        audio.pause();
        notify();

        return true;
    }

    function stop(): boolean {
        if (destroyed) return false;

        const wasPlaying = isPlaying();
        const changed = setCurrentTime(0);

        if (wasPlaying) audio.pause();
        if (wasPlaying || changed) notify();

        return true;
    }

    async function retry(): Promise<boolean> {
        if (destroyed) return false;

        audio.load();

        return play();
    }

    function seek(value: number): boolean {
        if (destroyed) return false;

        const time = parseSeekTime(value);
        const changed = setCurrentTime(time);

        if (changed) notify();

        return changed;
    }

    function seekForward(seconds: number = 10): boolean {
        if (destroyed) return false;

        const changed = setCurrentTime(getCurrentTime() + parseSeekStep(seconds));

        if (changed) notify();

        return changed;
    }

    function seekBackward(seconds: number = 10): boolean {
        if (destroyed) return false;

        const changed = setCurrentTime(getCurrentTime() - parseSeekStep(seconds));

        if (changed) notify();

        return changed;
    }

    function seekToPercent(value: number): boolean {
        if (destroyed) return false;

        const percent = parseSeekPercent(value);
        const changed = setCurrentTime(getSeekTimeAtPercent(percent));

        if (changed) notify();

        return changed;
    }

    function parseSeekTime(value: number) {
        const time = Number(value);

        if (!Number.isFinite(time) || time < 0) {
            throw new TypeError(`createAudio: seek time must be a non-negative number of seconds.`);
        }

        return time;
    }

    function parseSeekStep(seconds: number) {
        const offset = Number(seconds);

        if (!Number.isFinite(offset) || offset <= 0) {
            throw new TypeError(`createAudio: the seek offset must be a positive number of seconds.`);
        }

        return offset;
    }

    function parseSeekPercent(value: number) {
        const percent = Number(value);

        if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
            throw new TypeError(`createAudio: the seek percent must be a number from 0 to 100.`);
        }

        return percent;
    }

    function getSeekTimeAtPercent(value: number): number {
        const percent = parseSeekPercent(value);

        if (isLive()) return getCurrentTime(); // live has no fixed length, so percent maps to no move

        return getDuration() * percent / 100;
    }

    function getSeekPreviewAtPercent(value: number): {
        percent: number
        time: number
        timeFormatted: string
        remainingTime: number
        remainingTimeFormatted: string
    } {
        const percent = parseSeekPercent(value);
        const time = getSeekTimeAtPercent(percent);
        const duration = getDuration();
        const remainingTime = getRemainingTime(time, duration);

        return {
            percent: percent,
            time: time,
            timeFormatted: formatTime(time),
            remainingTime: remainingTime,
            remainingTimeFormatted: `-${formatTime(remainingTime)}`,
        };
    }

    function getSeekPreviewAtPosition(position: number, width: number): {
        percent: number
        time: number
        timeFormatted: string
        remainingTime: number
        remainingTimeFormatted: string
    } {
        const seekPosition = Number(position);
        const seekWidth = Number(width);

        if (!Number.isFinite(seekPosition)) {
            throw new TypeError(`createAudio: the seek preview position must be a finite number.`);
        }

        if (!Number.isFinite(seekWidth) || seekWidth <= 0) {
            throw new TypeError(`createAudio: the seek preview width must be a positive number.`);
        }

        return getSeekPreviewAtPercent(Math.max(0, Math.min(seekPosition / seekWidth * 100, 100)));
    }

    function clampSeekTime(time: number) {
        const duration = getDuration();

        if (!duration) return Math.max(0, time); // duration unknown — only the lower bound is knowable

        return Math.max(0, Math.min(time, duration)); // relative seeks can overshoot either end; hold the target inside [0, duration]
    }

    function togglePlayback(): void {
        if (isPlaying()) {
            pause();
        } else {
            void play();
        }
    }

    // endregion

    // region --- Playback Rate Controls -------------------------------------------------------------------------------
    const minimumPlaybackRate = 0.5;
    const maximumPlaybackRate = 2;
    let playbackRateRevision = 0;

    function setPlaybackRate(value: number): boolean {
        if (destroyed) return false;

        const rate = Number(value);

        if (!Number.isFinite(rate) || rate < minimumPlaybackRate || rate > maximumPlaybackRate) {
            throw new TypeError(`createAudio: playback rate must be a number from ${minimumPlaybackRate} to ${maximumPlaybackRate}.`);
        }

        playbackRateRevision++; // a reentrant explicit choice owns the rate, even if native load already reset it there
        if (getPlaybackRate() === rate) return false;

        audio.playbackRate = rate;

        savePersistedSettings();
        notify();

        return true;
    }

    function increasePlaybackRate(step: number = 0.05): boolean {
        if (destroyed) return false;

        const amount = Number(step);

        if (!Number.isFinite(amount) || amount <= 0) {
            throw new TypeError(`createAudio: playback rate step must be a positive number.`);
        }

        return setPlaybackRate(Math.min(getPlaybackRate() + amount, maximumPlaybackRate));
    }

    function decreasePlaybackRate(step: number = 0.05): boolean {
        if (destroyed) return false;

        const amount = Number(step);

        if (!Number.isFinite(amount) || amount <= 0) {
            throw new TypeError(`createAudio: playback rate step must be a positive number.`);
        }

        return setPlaybackRate(Math.max(getPlaybackRate() - amount, minimumPlaybackRate));
    }

    function resetPlaybackRate(): boolean {
        if (destroyed) return false;

        return setPlaybackRate(1);
    }

    // endregion

    // region --- Loop Controls ----------------------------------------------------------------------------------------
    function setLoop(enabled: boolean): boolean {
        if (destroyed) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createAudio: loop must be a boolean.`);
        }

        if (isLoopEnabled() === enabled) return true;

        audio.loop = enabled;

        savePersistedSettings();
        notify();

        return true;
    }

    function toggleLoop(): boolean {
        if (destroyed) return false;

        return setLoop(!isLoopEnabled());
    }

    // endregion

    // region --- AB Loop Controls -------------------------------------------------------------------------------------
    let abLoopStart: number | null = null;
    let abLoopEnd = 0;

    function setAbLoopStart(value: number = getCurrentTime()): boolean {
        if (destroyed) return false;

        // The numeric setter historically uses zero to reset A.
        return syncAbLoopStart(parseAbLoopTime(value) || null);
    }

    function toggleAbLoop(): boolean {
        if (destroyed) return false;
        if (isAbLoopReady()) return clearAbLoop();
        if (abLoopStart !== null) return setAbLoopEnd();

        return syncAbLoopStart(parseAbLoopTime(getCurrentTime()));
    }

    function syncAbLoopStart(time: number | null) {
        if (abLoopStart === time) return true;

        abLoopStart = time;
        stateChanged = true;

        if (getAbLoopEnd() && getAbLoopEnd() <= getAbLoopStart()) {
            abLoopEnd = 0;
        }

        notify();

        return true;
    }

    function setAbLoopEnd(value: number = getCurrentTime()): boolean {
        if (destroyed) return false;

        const time = parseAbLoopTime(value);

        if (time <= getAbLoopStart()) return false;
        if (getAbLoopEnd() === time) return true;

        abLoopEnd = time;
        stateChanged = true;

        notify();

        return true;
    }

    function clearAbLoop(): boolean {
        if (destroyed) return false;

        if (abLoopStart === null && !getAbLoopEnd()) {
            return true;
        }

        abLoopStart = null;
        abLoopEnd = 0;
        stateChanged = true;

        notify();

        return true;
    }

    function syncAbLoop() {
        if (!isAbLoopReady()) return false;
        if (getCurrentTime() < getAbLoopEnd()) return false;

        setCurrentTime(getAbLoopStart());
        notify();

        return true;
    }

    function parseAbLoopTime(value: number) {
        const time = Number(value);

        if (!Number.isFinite(time) || time < 0) {
            throw new TypeError(`createAudio: AB loop time must be a non-negative number of seconds.`);
        }

        return clampSeekTime(time);
    }

    // endregion

    // region --- Volume Controls --------------------------------------------------------------------------------------
    function setVolume(value: number): boolean {
        if (destroyed) return false;

        const volume = parseVolume(value);
        let changed = audio.volume !== volume;

        if (changed) audio.volume = volume;

        // Raising the volume above zero implies intent to hear audio, so clear any mute to match.
        if (volume > 0 && isMuted()) {
            audio.muted = false;
            changed = true;
        }

        if (changed) {
            savePersistedSettings();
            notify();
        }

        return changed;
    }

    function increaseVolume(step: number = 0.05): boolean {
        if (destroyed) return false;

        const volumeStep = parseVolume(step);

        if (volumeStep === 0) return false;

        return setVolume(Math.min(getVolume() + volumeStep, 1));
    }

    function decreaseVolume(step: number = 0.05): boolean {
        if (destroyed) return false;

        const volumeStep = parseVolume(step);

        if (volumeStep === 0) return false;

        return setVolume(Math.max(getVolume() - volumeStep, 0));
    }

    function setMuted(enabled: boolean): boolean {
        if (destroyed) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createAudio: playback.muted must be a boolean.`);
        }

        if (isMuted() === enabled) return true;

        audio.muted = enabled;

        savePersistedSettings();
        notify();

        return true;
    }

    function toggleMuted(): boolean {
        if (destroyed) return false;

        return setMuted(!isMuted());
    }

    function parseVolume(value: number) {
        const volume = Number(value);

        if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
            throw new TypeError(`createAudio: playback.volume must be a number from 0 to 1.`);
        }

        return volume;
    }

    function formatVolume(value: number) {
        return `${Math.round(value * 100)}%`;
    }

    // endregion

    // region --- Autoplay Controls ------------------------------------------------------------------------------------
    let autoplayAttempted = false;
    let autoplayBlocked = false;
    let autoplayAttempt = 0;

    async function setAutoplay(enabled: boolean): Promise<boolean> {
        if (destroyed) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createAudio: autoplay must be a boolean.`);
        }

        if (!enabled) {
            autoplayAttempt++; // an older play rejection cannot re-block disabled autoplay

            if (!isAutoplayEnabled() && !isAutoplayBlocked()) {
                return true;
            }

            configValues.autoplayEnabled = false;
            autoplayBlocked = false;
            stateChanged = true;

            notify();

            return true;
        }

        if (!configValues.autoplayEnabled) {
            stateChanged = true;
        }

        configValues.autoplayEnabled = true;
        return startAutoplay();
    }

    async function startAutoplay() {
        if (destroyed) return false;

        const attempt = ++autoplayAttempt;

        stateChanged ||= !autoplayAttempted || autoplayBlocked;
        autoplayAttempted = true;
        autoplayBlocked = false;

        notify();

        if (destroyed || attempt !== autoplayAttempt) {
            return false;
        }

        createPlaybackAudio();

        if (destroyed || attempt !== autoplayAttempt) {
            return false;
        }

        try {
            await audio.play();
        } catch (error) {
            if (destroyed || attempt !== autoplayAttempt) {
                return false;
            }

            if (error && (error as { name?: unknown }).name === "AbortError") {
                return false;
            } // superseded by a competing load — not an autoplay policy block

            if (!autoplayBlocked) stateChanged = true;

            autoplayBlocked = true;

            notify();

            return false;
        }

        if (destroyed || attempt !== autoplayAttempt) {
            return false;
        }

        syncPlaybackAudio();
        notify();

        return true;
    }

    // endregion

    // region --- Keyboard Shortcuts -----------------------------------------------------------------------------------
    function setKeyboardShortcuts(enabled: boolean): boolean {
        if (destroyed) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createAudio: keyboard shortcuts must be a boolean.`);
        }

        if (isKeyboardShortcutsEnabled() === enabled) {
            return true;
        }

        configValues.keyboardShortcutsEnabled = enabled;
        stateChanged = true;

        notify();

        return true;
    }

    function listKeyboardShortcuts(): Array<{ id: string, keys: string[], message: string }> {
        return [
            {
                id: "toggle-play",
                keys: ["Space"],
                message: "Play or pause",
            },
            {
                id: "seek-backward",
                keys: ["ArrowLeft"],
                message: `Seek backward ${configValues.keyboardSeekStep} seconds`,
            },
            {
                id: "seek-forward",
                keys: ["ArrowRight"],
                message: `Seek forward ${configValues.keyboardSeekStep} seconds`,
            },
            {
                id: "increase-volume",
                keys: ["ArrowUp"],
                message: "Increase volume",
            },
            {
                id: "decrease-volume",
                keys: ["ArrowDown"],
                message: "Decrease volume",
            },
            {
                id: "toggle-mute",
                keys: ["M"],
                message: "Mute or unmute",
            },
            {
                id: "seek-to-start",
                keys: ["0", "Home"],
                message: "Jump to the start",
            },
            {
                id: "seek-to-percent",
                keys: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
                message: "Jump to 10%–90% of the audio",
            },
            {
                id: "seek-to-end",
                keys: ["End"],
                message: "Jump to the end",
            },
        ];
    }

    function handleKeyboardShortcut(event: KeyboardEvent) {
        if (destroyed || !isKeyboardShortcutsEnabled()) {
            return;
        }

        if (shouldIgnoreKeyboardShortcut(event)) return;

        if (event.key === " " || event.key === "Spacebar") {
            togglePlayback();
            event.preventDefault();

            return;
        }

        if (event.key === "ArrowLeft") {
            seekBackward(configValues.keyboardSeekStep);
            event.preventDefault();

            return;
        }

        if (event.key === "ArrowRight") {
            seekForward(configValues.keyboardSeekStep);
            event.preventDefault();

            return;
        }

        if (event.key === "ArrowUp") {
            increaseVolume(configValues.keyboardVolumeStep);
            event.preventDefault();

            return;
        }

        if (event.key === "ArrowDown") {
            decreaseVolume(configValues.keyboardVolumeStep);
            event.preventDefault();

            return;
        }

        if (event.key.toLowerCase() === "m") {
            toggleMuted();
            event.preventDefault();

            return;
        }

        if (event.key === "0" || event.key === "Home") {
            seek(0);
            event.preventDefault();

            return;
        }

        if (event.key >= "1" && event.key <= "9") {
            seekToPercent(Number(event.key) * 10);
            event.preventDefault();

            return;
        }

        if (event.key === "End") {
            seek(getDuration());
            event.preventDefault();
        }
    }

    function shouldIgnoreKeyboardShortcut(event: KeyboardEvent) {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
            return true;
        }

        const target = event.target as HTMLElement | null;

        if (!target || target === configValues.playerContainer || target === audio) {
            return false;
        }

        if (target.isContentEditable) return true;

        return ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName);
    }

    // endregion

    // region --- Media Session ----------------------------------------------------------------------------------------
    function getMediaSessionState() {
        const enabled = configValues.mediaSession !== undefined && configValues.mediaSession !== null;

        return {
            enabled: enabled,
            active: enabled && isMediaSessionSupported(),
            title: configValues.mediaSession && configValues.mediaSession.title ? configValues.mediaSession.title : "",
            artist: configValues.mediaSession && configValues.mediaSession.artist ? configValues.mediaSession.artist : "",
            album: configValues.mediaSession && configValues.mediaSession.album ? configValues.mediaSession.album : "",
            artwork: configValues.mediaSession && configValues.mediaSession.artwork ? configValues.mediaSession.artwork : [],
        };
    }

    function isMediaSessionSupported() {
        return Boolean(browserNavigator && browserNavigator!.mediaSession);
    }

    function applyMediaSession() {
        const mediaSessionState = getMediaSessionState();

        if (!mediaSessionState.enabled || !mediaSessionState.active) {
            return false;
        }

        applyMediaSessionMetadata();
        applyMediaSessionActionHandlers();
        syncMediaSessionState(getState());

        return true;
    }

    function setMediaSession(nextMediaSession: AudioMediaSession): boolean {
        if (destroyed) return false;

        configValues.mediaSession = nextMediaSession;

        if (!getMediaSessionState().enabled) {
            clearMediaSessionState();

            return true;
        }

        applyMediaSession();

        return true;
    }

    function applyMediaSessionMetadata() {
        if (!isMediaSessionSupported()) return false;

        const mediaSessionState = getMediaSessionState();
        const metadata = {
            title: mediaSessionState.title,
            artist: mediaSessionState.artist,
            album: mediaSessionState.album,
            artwork: mediaSessionState.artwork,
        };

        try {
            if (typeof ownerDocument.defaultView!.MediaMetadata === "function") {
                browserNavigator!.mediaSession.metadata = new ownerDocument.defaultView!.MediaMetadata(metadata);
            } else {
                browserNavigator!.mediaSession.metadata = metadata;
            }

            return true;
        } catch {
            return false;
        }
    }

    function applyMediaSessionActionHandlers() {
        if (!isMediaSessionSupported() || typeof browserNavigator!.mediaSession.setActionHandler !== "function") {
            return false;
        }

        const handlers: Partial<Record<MediaSessionAction, MediaSessionActionHandler>> = {
            play: function () {
                void play();
            },

            pause: function () {
                pause();
            },

            stop: function () {
                stop();
            },

            seekbackward: function (details: MediaSessionActionDetails) {
                seekBackward(details && details.seekOffset ? details.seekOffset : 10);
            },

            seekforward: function (details: MediaSessionActionDetails) {
                seekForward(details && details.seekOffset ? details.seekOffset : 10);
            },

            seekto: function (details) {
                if (destroyed) return;

                if (!details || !Number.isFinite(Number(details.seekTime))) {
                    return;
                }

                if (details.fastSeek && typeof audio.fastSeek === "function") {
                    audio.fastSeek(Number(details.seekTime));
                    notify();

                    return;
                }

                seek(details.seekTime!);
            },
        };

        (Object
            .keys(handlers) as MediaSessionAction[])
            .forEach(function (action) {
                try {
                    browserNavigator!.mediaSession.setActionHandler(action, handlers[action]!);
                } catch {
                }
            });

        return true;
    }

    function syncMediaSessionState(state: AudioState) {
        const mediaSessionState = getMediaSessionState();

        if (!mediaSessionState.enabled || !mediaSessionState.active) {
            return false;
        }

        // Sync the browser-level playback indicator.
        try {
            browserNavigator!.mediaSession.playbackState = state.playing ? "playing" : "paused";
        } catch {
        }

        if (typeof browserNavigator!.mediaSession.setPositionState !== "function") {
            return true;
        }

        if (!Number.isFinite(state.duration) || state.duration <= 0 || state.live) {
            return true;
        }

        // Sync lock-screen seek position when the media has a fixed duration.
        try {
            browserNavigator!.mediaSession.setPositionState({
                duration: state.duration,
                playbackRate: state.playbackRate,
                position: Math.min(state.currentTime, state.duration),
            });
        } catch {
        }

        return true;
    }

    function clearMediaSessionState() {
        if (isMediaSessionSupported()) {
            try {
                browserNavigator!.mediaSession.metadata = null;
                browserNavigator!.mediaSession.playbackState = "none";
            } catch {
            }

            // Clear browser media-session action handlers during teardown.
            if (typeof browserNavigator!.mediaSession.setActionHandler === "function") {
                (["play", "pause", "stop", "seekbackward", "seekforward", "seekto"] as const).forEach(function (action) {
                    try {
                        browserNavigator!.mediaSession.setActionHandler(action, null);
                    } catch {
                    }
                });
            }
        }
    }

    // endregion

    // region --- Persisted Settings -----------------------------------------------------------------------------------
    const persistSettingsKey = "audio-settings";

    function getPersistedSettings() {
        if (!isPersistSettingsEnabled()) return null;

        const storage = getLocalStorage(audio);

        if (!storage) return null;

        try {
            const storedSettings = storage.getItem(persistSettingsKey);

            if (!storedSettings) return null;

            const settings = JSON.parse(storedSettings);

            if (!settings || typeof settings !== "object") {
                return null;
            }

            return settings;
        } catch {
            return null;
        }
    }

    function savePersistedSettings() {
        if (!isPersistSettingsEnabled()) return false;

        const storage = getLocalStorage(audio);

        if (!storage) return false;

        try {
            storage.setItem(persistSettingsKey, JSON.stringify({
                volume: getVolume(),
                muted: isMuted(),
                playbackRate: getPlaybackRate(),
                loop: isLoopEnabled(),
                pitchSemitones: getPitchSemitones(),
            }));
        } catch {
            return false;
        }

        return true;
    }

    function applyPersistedSettings() {
        const settings = getPersistedSettings();

        if (!settings) return false;

        // Apply persisted volume.
        const volume = Number(settings.volume);

        if (Number.isFinite(volume) && volume >= 0 && volume <= 1 && audio.volume !== volume) {
            audio.volume = volume;
        }

        // Apply persisted muted state.
        if (typeof settings.muted === "boolean" && isMuted() !== settings.muted) {
            audio.muted = settings.muted;
        }

        // Apply persisted playback rate.
        const playbackRate = Number(settings.playbackRate);

        if (Number.isFinite(playbackRate) && playbackRate >= minimumPlaybackRate && playbackRate <= maximumPlaybackRate && getPlaybackRate() !== playbackRate) {
            audio.playbackRate = playbackRate;
        }

        // Apply persisted repeat.
        if (typeof settings.loop === "boolean") {
            audio.loop = settings.loop;
        }

        // Apply persisted pitch.
        const pitch = Number(settings.pitchSemitones);

        if (
            isPitchShiftEnabled()
            && isPitchShiftSupported()
            && Number.isFinite(pitch)
            && pitch >= minimumPitchSemitones
            && pitch <= maximumPitchSemitones
        ) {
            void setPitch(pitch);
        }

        return true;
    }

    function clearPersistedSettings(): boolean {
        if (destroyed) return false;
        if (!isPersistSettingsEnabled()) return false;

        const storage = getLocalStorage(audio);

        if (!storage) return false;

        try {
            storage.removeItem(persistSettingsKey);
        } catch {
            return false;
        }

        return true;
    }

    // endregion

    // region --- Watch Progress ---------------------------------------------------------------------------------------
    let watchProgressRestored = false;
    let lastWatchProgressSaveTime = 0;

    function getWatchProgressKey() {
        return `audio-watch-progress:${configValues.audioId}`;
    }

    function getSavedWatchProgress() {
        if (!configValues.watchProgressEnabled) return null;

        const storage = getLocalStorage(audio);

        if (!storage) return null;

        try {
            const storedProgress = storage.getItem(getWatchProgressKey());

            if (!storedProgress) return null;

            const progress = JSON.parse(storedProgress);

            if (!progress || typeof progress !== "object") {
                return null;
            }

            return progress;
        } catch {
            return null;
        }
    }

    function getSavedWatchTime() {
        const progress = getSavedWatchProgress();
        const time = progress ? Number(progress.currentTime) : 0;

        return Number.isFinite(time) && time >= 0 ? time : 0;
    }

    function saveWatchProgress(force = true) {
        if (!configValues.watchProgressEnabled) {
            return false;
        }

        // A snapshot without a source or duration is meaningless — refusing it also stops the browser's

        // unload-time `pause` event (fired against an already-emptied element) from clobbering a real save.
        if (!getSource() || !getDuration()) return false;

        const now = Date.now();

        if (!force && now - lastWatchProgressSaveTime < configValues.watchProgressSaveInterval) {
            return false;
        }

        const storage = getLocalStorage(audio);

        if (!storage) return false;

        lastWatchProgressSaveTime = now;
        const currentTime = getCurrentTime();
        const duration = getDuration();

        try {
            storage.setItem(getWatchProgressKey(), JSON.stringify({
                currentTime: currentTime,
                duration: duration,
                watchedPercent: Math.max(0, Math.min(currentTime / duration * 100, 100)),
                source: getSource(),
                ended: audio.ended,
                updatedAt: now,
            }));
        } catch {
            return false;
        }

        return true;
    }

    function resumeWatchProgress(): boolean {
        if (destroyed || !configValues.watchProgressEnabled || watchProgressRestored) {
            return false;
        }

        watchProgressRestored = true;
        stateChanged = true;
        const progress = getSavedWatchProgress();

        if (!progress || progress.ended) {
            notify();

            return false;
        }

        const source = getSource();

        if (progress.source && source && progress.source !== source) {
            notify();

            return false;
        }

        const duration = getDuration();
        const time = Number(progress.currentTime);

        if (!Number.isFinite(time) || time <= 0) {
            notify();

            return false;
        }

        if (duration && time >= duration - 2) {
            notify();

            return false;
        }

        const changed = setCurrentTime(time);

        notify();

        return changed;
    }

    // endregion

    // region --- Web Audio Routing ------------------------------------------------------------------------------------
    let audioContext: AudioContext | null = null;
    let mediaElementSource: MediaElementAudioSourceNode | null = null;
    let playbackOutput: AudioNode | null = null;

    function createAudioContext() {
        if (audioContext) return audioContext;

        const view = ownerDocument.defaultView as AudioWindow;
        const Context = view?.AudioContext || view?.webkitAudioContext;

        if (!Context) return null;

        try {
            audioContext = new Context();
            audioContext.onstatechange = syncPlaybackAudio;
        } catch {
            return null;
        }

        return audioContext;
    }

    function resumeAudioContext() {
        if (audioContext?.state === "suspended" || audioContext?.state === "interrupted") {

            // Browsers can defer this until the next play gesture.
            void audioContext
                .resume()
                .catch(function () {});
        }
    }

    function createPlaybackAudio() {
        if (configValues.waveformEnabled && !createAudioContext()) {
            reportWaveformError("waveform-unavailable", "Waveform analysis is unavailable in this browser.");

            return;
        }

        // Run inside the play action so the context receives the same user activation as the element.
        resumeAudioContext();
        syncPlaybackAudio();
    }

    function syncPlaybackAudio() {
        if (destroyed || audioContext?.state !== "running") {
            return;
        }

        syncPitchOutput();
        createWaveformConnection();
    }

    function isSourceCrossOrigin() {
        const source = getSource();

        if (!source) return false;

        try {
            const sourceUrl = new URL(source, ownerDocument.baseURI);

            if (sourceUrl.protocol === "data:") {
                return false;
            }

            const documentOrigin = ownerDocument.defaultView?.location?.origin ?? new URL(ownerDocument.baseURI).origin;

            return sourceUrl.origin !== documentOrigin;
        } catch {
            return true;
        }
    }

    function isSourceRoutable() {
        return Boolean(audio.crossOrigin || audio.hasAttribute?.("crossorigin")) || !isSourceCrossOrigin();
    }

    // A browser allows one source node for the lifetime of the element. Install an audible route immediately.
    function createPlaybackOutput(context: AudioContext) {
        if (playbackOutput) return playbackOutput;

        try {
            mediaElementSource ??= context.createMediaElementSource(audio);

            mediaElementSource.connect(context.destination);

            playbackOutput = mediaElementSource;
        } catch {
            return null;
        }

        return playbackOutput;
    }

    function setPitchOutput(node: StretchNode | null) {
        const source = mediaElementSource;
        const context = audioContext;

        if (!source || !context || playbackOutput === (node ?? source)) {
            return true;
        }

        source.disconnect();

        if (playbackOutput !== source) {
            playbackOutput?.disconnect();
        }

        if (node) {
            try {
                node.connect(context.destination);

                if (waveformAnalyser) {
                    node.connect(waveformAnalyser);
                }

                source.connect(node);

                playbackOutput = node;
                return true;
            } catch {
                node.disconnect();
            }
        }

        source.connect(context.destination);

        if (waveformAnalyser) {
            source.connect(waveformAnalyser);
        }

        playbackOutput = source;
        return node === null;
    }

    function clearAudioGraph() {
        removeWaveformConnection();

        if (mediaElementSource) {
            mediaElementSource.disconnect();
        }

        if (pendingPitchShiftNode) {
            removePitchNode(pendingPitchShiftNode);
        }

        if (pitchShiftNode) {
            removePitchNode(pitchShiftNode);
        }

        if (audioContext) {
            audioContext.onstatechange = null;

            if (audioContext.state !== "closed") {
                void audioContext
                    .close()
                    .catch(function () {});
            }
        }

        audioContext = null;
        mediaElementSource = null;
        playbackOutput = null;
        pitchShiftNode = null;
        pendingPitchShiftNode = null;
        pitchShiftGraphPromise = null;
        bassSpectrum = null;
    }

    // endregion

    // region --- Waveform ---------------------------------------------------------------------------------------------
    let waveformAnalyser: AnalyserNode | null = null;
    let waveformError: string | null = null;
    let bassSpectrum: Float32Array<ArrayBuffer> | null = null;

    function setWaveformEnabled(enabled: boolean) {
        if (configValues.waveformEnabled === enabled) {
            return;
        }

        configValues.waveformEnabled = enabled;
        if (enabled && isPlaying()) createPlaybackAudio();
        if (!enabled) resetWaveformSource();
    }

    function reportWaveformError(id: "waveform-cross-origin" | "waveform-source-tap-failed" | "waveform-unavailable", message: string) {
        if (waveformError === id) return;

        waveformError = id;

        reportError(id, message);
    }

    function resetWaveformSource() {
        removeWaveformConnection();

        waveformError = null;
    }

    function removeWaveformConnection() {
        if (!waveformAnalyser) return;

        playbackOutput?.disconnect(waveformAnalyser);

        waveformAnalyser = null;
    }

    function isWaveformReadable() {
        if (audio.readyState < audio.HAVE_CURRENT_DATA) {
            return false;
        }

        return !destroyed && configValues.waveformEnabled && audioContext?.state === "running"
            && isPlaying() && !isSeeking() && !isBuffering() && !audio.error;
    }

    function createWaveformConnection() {
        const context = audioContext;

        if (!context || waveformAnalyser || !isWaveformReadable() || (!getSource() && !audio.srcObject)) {
            return;
        }

        if (!isSourceRoutable()) {
            reportWaveformError("waveform-cross-origin", "Waveform analysis requires CORS access to this audio source.");

            return;
        }

        try {

            // Check analyser support before committing the element to Web Audio.
            const analyser = context.createAnalyser();

            if (typeof analyser.getFloatTimeDomainData !== "function") {
                reportWaveformError("waveform-unavailable", "The browser cannot read waveform samples.");

                return;
            }

            analyser.fftSize = AUDIO_WAVEFORM_SIZE;
            analyser.smoothingTimeConstant = 0;
            const output = createPlaybackOutput(context);

            if (!output) {
                reportWaveformError("waveform-source-tap-failed", "The audio could not be connected to the waveform analyser.");

                return;
            }

            // A terminal analyser reads the same output as the speakers without adding a second audible route.
            output.connect(analyser);

            waveformAnalyser = analyser;
            waveformError = null;
        } catch {
            reportWaveformError("waveform-unavailable", "The waveform analyser could not be started.");
        }
    }

    function readWaveform(samples: Float32Array<ArrayBuffer>): boolean {
        if (!ArrayBuffer.isView(samples) || samples[Symbol.toStringTag] !== "Float32Array") {
            throw new TypeError(`createAudio: waveform samples must be a Float32Array.`);
        }

        if (!waveformAnalyser || !isWaveformReadable() || samples.length === 0) {
            samples.fill(0);

            return false;
        }

        waveformAnalyser.getFloatTimeDomainData(samples);

        if (samples.length > AUDIO_WAVEFORM_SIZE) {
            samples.fill(0, AUDIO_WAVEFORM_SIZE);
        }

        return true;
    }

    function readBassLevel(): number {
        const analyser = waveformAnalyser;

        if (!analyser || !audioContext || !isWaveformReadable() || typeof analyser.getFloatFrequencyData !== "function") {
            return 0;
        }

        const binsPerHz = analyser.fftSize / audioContext.sampleRate;
        const lowerBin = 35 * binsPerHz;
        const upperBin = 160 * binsPerHz;
        const firstBin = Math.max(1, Math.round(lowerBin));
        const binCount = Math.min(analyser.frequencyBinCount, Math.round(upperBin) + 1);

        bassSpectrum ??= new Float32Array(binCount);

        analyser.getFloatFrequencyData(bassSpectrum);

        let power = 0;

        for (let bin = firstBin; bin < binCount; bin++) {
            const overlap = Math.min(upperBin, bin + 0.5) - Math.max(lowerBin, bin - 0.5);

            power += overlap * 10 ** (bassSpectrum[bin] / 10);
        }

        // Account for the negative-frequency half and the Web Audio Blackman window's mean square.
        const rms = Math.sqrt(2 * power / 0.3046);

        return rms >= 0.001 ? Math.min(1, rms) : 0;
    }

    // endregion

    // region --- Pitch Shifter ----------------------------------------------------------------------------------------
    const minimumPitchSemitones = -12; // clamp floor — deeper than this is rarely musical
    const maximumPitchSemitones = 12; // clamp ceiling — higher than this is rarely musical
    let pitchSemitones = 0; // the requested shift in semitones (0 = no shift)
    let pitchShiftNode: StretchNode | null = null; // the Signalsmith Stretch node, once built
    let pendingPitchShiftNode: StretchNode | null = null;
    let pitchShiftGraphPromise: Promise<boolean> | null = null; // the in-flight graph build, shared so overlapping setPitch calls build only once

    // Pitch processing is independent of playback speed and waveform sampling.
    async function setPitch(semitones: number): Promise<boolean> {
        if (destroyed) return false;

        const nextSemitones = parsePitchSemitones(semitones);

        pitchSemitones = nextSemitones;

        if (!isPitchShiftEnabled()) {
            savePersistedSettings();
            notify();

            return true;
        }

        if (!isPitchShiftSupported()) {
            reportError("pitch-shift-unavailable", "Pitch shifting is not available in this browser.");
            notify();

            return false;
        }

        // A zero shift before any graph exists changes nothing audible — skip the irreversible element tap.
        if (!pitchShiftNode && nextSemitones === 0) {
            savePersistedSettings();
            notify();

            return true;
        }

        if (!pitchShiftNode) {
            let graphBuild = pitchShiftGraphPromise;

            if (!graphBuild) {
                graphBuild = createPitchShiftGraph().catch(function () {
                    if (!destroyed && configValues.pitchShiftEnabled) {
                        reportError("pitch-shift-worklet-failed", "The pitch shifter could not be started.");
                    }

                    return false;
                });

                // An error consumer may synchronously start a newer build before this call returns.
                if (!destroyed && !pitchShiftGraphPromise) {
                    pitchShiftGraphPromise = graphBuild;
                }
            }

            const graphReady = await graphBuild;

            if (destroyed) return false;

            if (!configValues.pitchShiftEnabled) {
                if (pitchShiftGraphPromise === graphBuild) {
                    pitchShiftGraphPromise = null;
                }

                return false;
            }

            if (!graphReady) {

                // Only clean up if this is still the current build: a re-entrant setPitch (from a notify() during a

                // sibling call's failure) may have replaced it, and clobbering that newer build would strand it.
                if (pitchShiftGraphPromise === graphBuild) {
                    pitchShiftGraphPromise = null; // a failed build (say, a cross-origin source) can succeed later, so let the next call retry

                    notify();
                }

                return false;
            }
        } else {
            resumeAudioContext();
        }

        applyPitchSemitones();
        savePersistedSettings();
        notify();

        return true;
    }

    function parsePitchSemitones(value: number) {
        const semitones = Number(value);

        if (!Number.isFinite(semitones)) {
            throw new TypeError(`createAudio: pitch must be a finite number of semitones.`);
        }

        return clampPitchSemitones(semitones);
    }

    function clampPitchSemitones(semitones: number) {
        return Math.max(minimumPitchSemitones, Math.min(semitones, maximumPitchSemitones));
    }

    function getPitchShiftState() {
        return {
            supported: isPitchShiftSupported(),
            enabled: isPitchShiftEnabled(),
            active: isPitchShiftActive(),
            semitones: getPitchSemitones(),
        };
    }

    function getPitchSemitones() {
        return pitchSemitones;
    }

    function isPitchShiftSupported() {
        const view = ownerDocument.defaultView as AudioWindow;

        return Boolean(view && (view.AudioContext || view.webkitAudioContext) && view.AudioWorkletNode);
    }

    function isPitchShiftEnabled() {
        return configValues.pitchShiftEnabled;
    }

    function isPitchShiftActive() {
        return isPitchShiftEnabled() && Boolean(pitchShiftNode) && getPitchSemitones() !== 0;
    }

    // Keep native speed changes pitch-neutral, so the element's playbackRate and the pitch shifter stay orthogonal.
    function applyPreservesPitch() {
        audio.preservesPitch = true;

        if ("webkitPreservesPitch" in audio) {
            audio.webkitPreservesPitch = true; // older WebKit only honors the prefixed property
        }

        if ("mozPreservesPitch" in audio) {
            audio.mozPreservesPitch = true; // older Firefox only honors the prefixed property
        }
    }

    // An omitted schedule time applies the requested shift immediately.
    function applyPitchSemitones() {
        if (!pitchShiftNode) return false;

        const node = pitchShiftNode;
        const requested = getPitchSemitones();
        const enabled = isPitchShiftEnabled();
        const semitones = enabled ? requested : 0;

        function reportScheduleFailure() {
            if (destroyed || node !== pitchShiftNode || getPitchSemitones() !== requested || isPitchShiftEnabled() !== enabled) {
                return;
            }

            handlePitchFailure(node, "pitch-shift-update-failed", "The pitch shift could not be applied.");
        }

        try {
            node
                .schedule({
                    semitones: semitones,
                })
                .catch(reportScheduleFailure);
            syncPitchOutput();
        } catch {
            reportScheduleFailure();

            return false;
        }

        return true;
    }

    function removePitchNode(node: StretchNode) {
        node.onprocessorerror = null;

        node.disconnect();
        node.port.close?.();
    }

    function handlePitchFailure(node: StretchNode, id: "pitch-shift-cross-origin" | "pitch-shift-source-tap-failed" | "pitch-shift-update-failed" | "pitch-shift-worklet-failed", message: string) {
        if (destroyed || (node !== pitchShiftNode && node !== pendingPitchShiftNode)) {
            return;
        }

        setPitchOutput(null);

        pitchShiftNode = null;
        pendingPitchShiftNode = null;
        pitchShiftGraphPromise = null;

        removePitchNode(node);
        reportError(id, message);
        notify();
    }

    function syncPitchOutput() {
        const context = audioContext;
        const node = pitchShiftNode;

        if (!node || !context || context.state !== "running") {
            return;
        }

        if (!isPitchShiftEnabled() || getPitchSemitones() === 0) {
            setPitchOutput(null);

            return;
        }

        if (!getSource() && !audio.srcObject) return;

        if (!isSourceRoutable()) {
            handlePitchFailure(node, "pitch-shift-cross-origin", "This audio cannot be pitch shifted because its source comes from another site.");
        } else if (!createPlaybackOutput(context) || !setPitchOutput(node)) {
            handlePitchFailure(node, "pitch-shift-source-tap-failed", "The audio could not be routed through the pitch shifter.");
        }
    }

    async function createPitchShiftGraph() {
        const context = createAudioContext();

        if (!context) {
            reportError("pitch-shift-unavailable", "Pitch shifting is not available in this browser.");

            return false;
        }

        if (!isSourceRoutable()) {
            reportError("pitch-shift-cross-origin", "This audio cannot be pitch shifted because its source comes from another site.");

            return false;
        }

        resumeAudioContext();

        if (context.state === "running" && (getSource() || audio.srcObject) && !createPlaybackOutput(context)) {
            reportError("pitch-shift-source-tap-failed", "The audio could not be routed through the pitch shifter.");

            return false;
        }

        const node = await SignalsmithStretch(context);

        if (destroyed) {
            removePitchNode(node);

            return false;
        }

        pendingPitchShiftNode = node;
        node.onprocessorerror = function () {
            handlePitchFailure(node, "pitch-shift-worklet-failed", "The pitch processor stopped.");
        };

        try {
            await node.schedule({
                active: true,
                semitones: isPitchShiftEnabled() ? getPitchSemitones() : 0,
            });
        } catch {
            if (pendingPitchShiftNode === node) {
                pendingPitchShiftNode = null;

                removePitchNode(node);

                if (!destroyed && isPitchShiftEnabled()) {
                    reportError("pitch-shift-worklet-failed", "The pitch shifter could not be started.");
                }
            }

            return false;
        }

        if (destroyed || pendingPitchShiftNode !== node) {
            return false;
        }

        pendingPitchShiftNode = null;
        pitchShiftNode = node;

        syncPitchOutput();

        return pitchShiftNode === node;
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true; // external cleanup cannot re-enter a live engine

        notifier.destroy();

        saveWatchProgress(true);

        clearMediaSessionState();

        clearAudioGraph();

        cleanups.forEach(function (cleanup) {
            cleanup();
        });

        cleanups.length = 0; // release references to the cleanup functions and their event targets
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        readWaveform: readWaveform,
        readBassLevel: readBassLevel,
        load: load,
        play: play,
        togglePlayback: togglePlayback,
        pause: pause,
        stop: stop,
        seek: seek,
        seekForward: seekForward,
        seekBackward: seekBackward,
        seekToPercent: seekToPercent,
        getSeekTimeAtPercent: getSeekTimeAtPercent,
        getSeekPreviewAtPercent: getSeekPreviewAtPercent,
        getSeekPreviewAtPosition: getSeekPreviewAtPosition,
        increaseVolume: increaseVolume,
        decreaseVolume: decreaseVolume,
        toggleMuted: toggleMuted,
        toggleLoop: toggleLoop,
        cycleAbLoop: toggleAbLoop,
        setAbLoopStart: setAbLoopStart,
        setAbLoopEnd: setAbLoopEnd,
        clearAbLoop: clearAbLoop,
        retry: retry,
        clearPersistedSettings: clearPersistedSettings,
        increasePlaybackRate: increasePlaybackRate,
        decreasePlaybackRate: decreasePlaybackRate,
        resetPlaybackRate: resetPlaybackRate,
        listKeyboardShortcuts: listKeyboardShortcuts,
        resumeWatchProgress: resumeWatchProgress,
        destroy: destroy,
    };
}

export function formatTime(seconds: number): string {
    const safeSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    const minutes = Math.floor(safeSeconds / 60);
    const remainingSeconds = Math
        .floor(safeSeconds % 60)
        .toString()
        .padStart(2, "0");

    return `${minutes}:${remainingSeconds}`;
}

function getLocalStorage(element: HTMLAudioElement) {
    try {
        return element.ownerDocument.defaultView!.localStorage;
    } catch {
        return null;
    }
}

function validateSources(value: AudioSource[]) {
    if (!Array.isArray(value)) {
        throw new TypeError(`createAudio: sources must be an array.`);
    }

    for (const source of value) {
        if (!source || typeof source !== "object" || Array.isArray(source)) {
            throw new TypeError(`createAudio: each source must be an object.`);
        }

        if (typeof source.src !== "string" || !source.src) {
            throw new TypeError(`createAudio: each source must include a non-empty src.`);
        }

        if (source.type !== undefined && typeof source.type !== "string") {
            throw new TypeError(`createAudio: each source's type must be a string when provided.`);
        }
    }
}

function validateMediaSession(value: AudioMediaSession | undefined) {
    if (value === undefined || value === null) return;

    if (typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError(`createAudio: mediaSession must be a metadata object.`);
    }

    (["title", "artist", "album"] as const).forEach(function (key) {
        if (value[key] !== undefined && typeof value[key] !== "string") {
            throw new TypeError(`createAudio: mediaSession.${key} must be a string when provided.`);
        }
    });

    if (value.artwork !== undefined && !Array.isArray(value.artwork)) {
        throw new TypeError(`createAudio: mediaSession.artwork must be an array when provided.`);
    }

    for (const item of value.artwork || []) {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
            throw new TypeError(`createAudio: mediaSession artwork items must be objects.`);
        }

        if (typeof item.src !== "string" || !item.src) {
            throw new TypeError(`createAudio: mediaSession artwork items must include a non-empty src.`);
        }

        if (item.sizes !== undefined && typeof item.sizes !== "string") {
            throw new TypeError(`createAudio: mediaSession artwork sizes must be a string when provided.`);
        }

        if (item.type !== undefined && typeof item.type !== "string") {
            throw new TypeError(`createAudio: mediaSession artwork type must be a string when provided.`);
        }
    }
}

const configurationLayout = {
    audioId: {
        path: ["audioId"],
        optional: true,
    },
    playerContainer: {
        path: ["playerContainer"],
    },
    sources: {
        path: ["sources"],
    },
    volume: {
        path: ["playback", "volume"],
    },
    muted: {
        path: ["playback", "muted"],
    },
    playbackRate: {
        path: ["playback", "rate"],
    },
    autoplayEnabled: {
        path: ["playback", "autoplay", "enabled"],
    },
    loopEnabled: {
        path: ["playback", "loop", "enabled"],
    },
    keyboardShortcutsEnabled: {
        path: ["shortcuts", "enabled"],
    },
    keyboardSeekStep: {
        path: ["shortcuts", "seekStep"],
    },
    keyboardVolumeStep: {
        path: ["shortcuts", "volumeStep"],
    },
    mediaSession: {
        path: ["mediaSession"],
        keys: ["title", "artist", "album", "artwork"],
        optionalKeys: ["title", "artist", "album", "artwork"],
    },
    pitchShiftEnabled: {
        path: ["pitch", "enabled"],
    },
    pitchSemitones: {
        path: ["pitch", "semitones"],
    },
    waveformEnabled: {
        path: ["waveform", "enabled"],
    },
    watchProgressEnabled: {
        path: ["watchProgress", "enabled"],
    },
    watchProgressSaveInterval: {
        path: ["watchProgress", "saveInterval"],
    },
    persistSettingsEnabled: {
        path: ["persistSettings", "enabled"],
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
