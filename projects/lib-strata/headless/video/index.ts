import { createMediaSessionSnapshot } from "#headless/core/media.js";
import { callConsumer, createErrorReporter, createNotifier, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { VideoReactiveConfig } from "#headless/video/types.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { VideoConfigFields, VideoConfigValues, VideoContainer, VideoSource, VideoCaption, VideoCaptionTrackState, VideoMediaSession, VideoState, VideoOptions, VideoEngine, VideoDocument, VideoTap, VideoSeekPreview } from "#headless/video/types.js";

export type { VideoConfigSnapshot, VideoReactiveConfig, VideoSource, VideoCaption, VideoArtwork, VideoMediaSession, VideoError, VideoCaptionTrackState, VideoState, VideoConfig, VideoOptions, VideoEngine, VideoSeekPreview } from "#headless/video/types.js";

export function createVideo(options: VideoOptions): VideoEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: video, config: config } = options;
    const {
        videoId: videoId,
        playerContainer: playerContainer = video,
        sources: initialSources = [],
        playback: {
            volume: initialVolume = video.volume,
            muted: initialMuted = video.muted,
            rate: initialPlaybackRate = video.playbackRate,
            autoplay: {
                enabled: autoplayEnabled = false,
                muted: autoplayMutedEnabled = false,
            } = {},
            loop: {
                enabled: initialLoop = video.loop,
            } = {},
        } = {},
        poster: initialPoster,
        thumbnails: {
            src: thumbnails,
            scale: thumbnailScale = 1,
        } = {},
        captions: initialCaptions = [],
        caption: initialCaption,
        shortcuts: {
            enabled: keyboardShortcutsEnabled = true,
            seekStep: keyboardSeekStep = 5,
            volumeStep: keyboardVolumeStep = 0.05,
        } = {},
        touchGestures: {
            enabled: touchGesturesEnabled = true,
        } = {},
        mediaSession: mediaSession = null,
        watchProgress: {
            enabled: watchProgressEnabled = false,
            saveInterval: watchProgressSaveInterval = 1000,
        } = {},
        persistSettings: {
            enabled: persistSettingsEnabled = false,
        } = {},
        events: {
            onSingleClick: onSingleClick,
            onDoubleClick: onDoubleClick,
            onSingleTap: onSingleTap,
            onDoubleTap: onDoubleTap,
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createVideo: 'options' must be an object.`);
        }

        if (!options.element || typeof options.element.addEventListener !== "function" || typeof options.element.removeEventListener !== "function" || typeof options.element.play !== "function" || typeof options.element.pause !== "function" || typeof options.element.ownerDocument?.createElement !== "function") {
            throw new TypeError(`createVideo: 'element' must be a media element with an owner document.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createVideo: 'config' must be an options object.`);
        }

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof VideoConfigFields>) {
        if (update) {
            if (destroyed) return false;

            const values = Object.assign({
                onChange: configValues.onChange,
                onError: configValues.onError,
                playerContainer: configValues.playerContainer,
                autoplayEnabled: configValues.autoplayEnabled,
                keyboardShortcutsEnabled: configValues.keyboardShortcutsEnabled,
                keyboardSeekStep: configValues.keyboardSeekStep,
                keyboardVolumeStep: configValues.keyboardVolumeStep,
                mediaSession: configValues.mediaSession,
                watchProgressEnabled: configValues.watchProgressEnabled,
                watchProgressSaveInterval: configValues.watchProgressSaveInterval,
                persistSettingsEnabled: configValues.persistSettingsEnabled,
                videoId: configValues.videoId,
                thumbnails: configValues.thumbnails,
                onSingleClick: configValues.onSingleClick,
                onDoubleClick: configValues.onDoubleClick,
                onSingleTap: configValues.onSingleTap,
                onDoubleTap: configValues.onDoubleTap,
                autoplayMutedEnabled: configValues.autoplayMutedEnabled,
                thumbnailScale: configValues.thumbnailScale,
                captions: configValues.captions,
                caption: configValues.caption,
                touchGesturesEnabled: configValues.touchGesturesEnabled,
                sources: getSources(),
                volume: getVolume(),
                muted: isMuted(),
                playbackRate: getPlaybackRate(),
                loopEnabled: isLoopEnabled(),
                poster: getPoster() || undefined,
            }, update.values as Partial<VideoConfigFields>, {
                [update.key]: update.value,
            });

            if (values.videoId !== undefined && typeof values.videoId !== "string") {
                throw new TypeError(`videoId must be a string when provided.`);
            }

            if (!values.playerContainer || typeof values.playerContainer.addEventListener !== "function" || typeof values.playerContainer.removeEventListener !== "function") {
                throw new TypeError(`playerContainer must be a DOM element.`);
            }

            if (!Array.isArray(values.sources)) {
                throw new TypeError(`sources must be an array.`);
            }

            if (typeof values.volume !== "number" || !Number.isFinite(values.volume) || values.volume < 0 || values.volume > 1) {
                throw new TypeError(`playback.volume must be a number from 0 to 1.`);
            }

            if (typeof values.muted !== "boolean") {
                throw new TypeError(`playback.muted must be a boolean.`);
            }

            if (typeof values.playbackRate !== "number" || !Number.isFinite(values.playbackRate) || values.playbackRate < 0.5 || values.playbackRate > 2) {
                throw new TypeError(`playback.rate must be a number from 0.5 to 2.`);
            }

            if (typeof values.autoplayEnabled !== "boolean") {
                throw new TypeError(`playback.autoplay.enabled must be a boolean.`);
            }

            if (typeof values.autoplayMutedEnabled !== "boolean") {
                throw new TypeError(`playback.autoplay.muted must be a boolean.`);
            }

            if (typeof values.loopEnabled !== "boolean") {
                throw new TypeError(`playback.loop.enabled must be a boolean.`);
            }

            if (values.poster !== undefined && (typeof values.poster !== "string" || !values.poster)) {
                throw new TypeError(`poster must be a non-empty string when provided.`);
            }

            if (values.thumbnails !== undefined && (typeof values.thumbnails !== "string" || !values.thumbnails)) {
                throw new TypeError(`thumbnails.src must be a non-empty string when provided.`);
            }

            if (typeof values.thumbnailScale !== "number" || !Number.isFinite(values.thumbnailScale) || values.thumbnailScale <= 0) {
                throw new TypeError(`thumbnails.scale must be a positive finite number.`);
            }

            if (!Array.isArray(values.captions)) {
                throw new TypeError(`captions must be an array.`);
            }

            if (values.caption !== undefined && values.caption !== null && (typeof values.caption !== "object" || Array.isArray(values.caption))) {
                throw new TypeError(`caption must be a caption object or null.`);
            }

            if (typeof values.keyboardShortcutsEnabled !== "boolean") {
                throw new TypeError(`shortcuts.enabled must be a boolean.`);
            }

            if (typeof values.keyboardSeekStep !== "number" || !Number.isFinite(values.keyboardSeekStep) || values.keyboardSeekStep <= 0) {
                throw new TypeError(`shortcuts.seekStep must be a positive number.`);
            }

            if (typeof values.keyboardVolumeStep !== "number" || !Number.isFinite(values.keyboardVolumeStep) || values.keyboardVolumeStep <= 0 || values.keyboardVolumeStep > 1) {
                throw new TypeError(`shortcuts.volumeStep must be greater than 0 and at most 1.`);
            }

            if (typeof values.touchGesturesEnabled !== "boolean") {
                throw new TypeError(`touchGestures.enabled must be a boolean.`);
            }

            if (values.mediaSession !== null && (typeof values.mediaSession !== "object" || Array.isArray(values.mediaSession))) {
                throw new TypeError(`mediaSession must be a metadata object.`);
            }

            if (typeof values.watchProgressEnabled !== "boolean") {
                throw new TypeError(`watchProgress.enabled must be a boolean.`);
            }

            if (typeof values.watchProgressSaveInterval !== "number" || !Number.isFinite(values.watchProgressSaveInterval) || values.watchProgressSaveInterval < 0) {
                throw new TypeError(`watchProgress.saveInterval must be a non-negative number.`);
            }

            if (typeof values.persistSettingsEnabled !== "boolean") {
                throw new TypeError(`persistSettings.enabled must be a boolean.`);
            }

            if (values.onSingleClick !== undefined && typeof values.onSingleClick !== "function") {
                throw new TypeError(`events.onSingleClick must be a function when provided.`);
            }

            if (values.onDoubleClick !== undefined && typeof values.onDoubleClick !== "function") {
                throw new TypeError(`events.onDoubleClick must be a function when provided.`);
            }

            if (values.onSingleTap !== undefined && typeof values.onSingleTap !== "function") {
                throw new TypeError(`events.onSingleTap must be a function when provided.`);
            }

            if (values.onDoubleTap !== undefined && typeof values.onDoubleTap !== "function") {
                throw new TypeError(`events.onDoubleTap must be a function when provided.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            if (values.caption === undefined) {
                throw new TypeError(`caption must be a caption object or null.`);
            }

            if (values.watchProgressEnabled && (typeof values.videoId !== "string" || !values.videoId.trim())) {
                throw new TypeError(`createVideo: 'videoId' must be a non-empty string when 'watchProgress.enabled' is true.`);
            }

            validateSources(values.sources);
            validateMediaSession(values.mediaSession);
            validateCaptions(values.captions);

            if (values.caption) {
                validateCaptions([values.caption as VideoCaption]);

                if (update.key === "caption" && !values.captions.some(function (caption) { return caption.src === values.caption!.src; })) {
                    throw new RangeError(`caption must identify one of the configured caption tracks.`);
                }
            }

            return !destroyed;
        }

        if (videoId !== undefined && typeof videoId !== "string") {
            throw new TypeError(`videoId must be a string when provided.`);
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

        if (typeof autoplayMutedEnabled !== "boolean") {
            throw new TypeError(`playback.autoplay.muted must be a boolean.`);
        }

        if (typeof initialLoop !== "boolean") {
            throw new TypeError(`playback.loop.enabled must be a boolean.`);
        }

        if (initialPoster !== undefined && (typeof initialPoster !== "string" || !initialPoster)) {
            throw new TypeError(`poster must be a non-empty string when provided.`);
        }

        if (thumbnails !== undefined && (typeof thumbnails !== "string" || !thumbnails)) {
            throw new TypeError(`thumbnails.src must be a non-empty string when provided.`);
        }

        if (typeof thumbnailScale !== "number" || !Number.isFinite(thumbnailScale) || thumbnailScale <= 0) {
            throw new TypeError(`thumbnails.scale must be a positive finite number.`);
        }

        if (!Array.isArray(initialCaptions)) {
            throw new TypeError(`captions must be an array.`);
        }

        if (initialCaption !== undefined && initialCaption !== null && (typeof initialCaption !== "object" || Array.isArray(initialCaption))) {
            throw new TypeError(`caption must be a caption object or null.`);
        }

        if (typeof keyboardShortcutsEnabled !== "boolean") {
            throw new TypeError(`shortcuts.enabled must be a boolean.`);
        }

        if (typeof keyboardSeekStep !== "number" || !Number.isFinite(keyboardSeekStep) || keyboardSeekStep <= 0) {
            throw new TypeError(`shortcuts.seekStep must be a positive number.`);
        }

        if (typeof keyboardVolumeStep !== "number" || !Number.isFinite(keyboardVolumeStep) || keyboardVolumeStep <= 0 || keyboardVolumeStep > 1) {
            throw new TypeError(`shortcuts.volumeStep must be greater than 0 and at most 1.`);
        }

        if (typeof touchGesturesEnabled !== "boolean") {
            throw new TypeError(`touchGestures.enabled must be a boolean.`);
        }

        if (mediaSession !== null && (typeof mediaSession !== "object" || Array.isArray(mediaSession))) {
            throw new TypeError(`mediaSession must be a metadata object.`);
        }

        if (typeof watchProgressEnabled !== "boolean") {
            throw new TypeError(`watchProgress.enabled must be a boolean.`);
        }

        if (typeof watchProgressSaveInterval !== "number" || !Number.isFinite(watchProgressSaveInterval) || watchProgressSaveInterval < 0) {
            throw new TypeError(`watchProgress.saveInterval must be a non-negative number.`);
        }

        if (typeof persistSettingsEnabled !== "boolean") {
            throw new TypeError(`persistSettings.enabled must be a boolean.`);
        }

        if (onSingleClick !== undefined && typeof onSingleClick !== "function") {
            throw new TypeError(`events.onSingleClick must be a function when provided.`);
        }

        if (onDoubleClick !== undefined && typeof onDoubleClick !== "function") {
            throw new TypeError(`events.onDoubleClick must be a function when provided.`);
        }

        if (onSingleTap !== undefined && typeof onSingleTap !== "function") {
            throw new TypeError(`events.onSingleTap must be a function when provided.`);
        }

        if (onDoubleTap !== undefined && typeof onDoubleTap !== "function") {
            throw new TypeError(`events.onDoubleTap must be a function when provided.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }

        if (watchProgressEnabled && (typeof videoId !== "string" || !videoId.trim())) {
            throw new TypeError(`createVideo: 'videoId' must be a non-empty string when 'watchProgress.enabled' is true.`);
        }

        validateSources(initialSources);
        validateMediaSession(mediaSession);
        validateCaptions(initialCaptions);

        validateCaptions(initialCaption ? [initialCaption as VideoCaption] : []);

        if (initialCaption !== undefined && initialCaption !== null && !initialCaptions.some(function (caption) { return caption.src === initialCaption.src; })) {
            throw new RangeError(`caption must identify one of the configured caption tracks.`);
        }
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const ownerDocument: VideoDocument = video.ownerDocument;
    const browserNavigator = ownerDocument.defaultView?.navigator ?? null;
    let destroyed = false;
    const defaultCaption = initialCaption === undefined ? initialCaptions.find(function (caption) { return caption.default; }) ?? null : initialCaption;
    const configValues: VideoConfigValues = {
        videoId: videoId,
        playerContainer: playerContainer,
        autoplayEnabled: autoplayEnabled,
        autoplayMutedEnabled: autoplayMutedEnabled,
        thumbnails: thumbnails,
        thumbnailScale: thumbnailScale,
        captions: initialCaptions.map(function (caption) { return createCaptionSnapshot(caption); }),
        caption: defaultCaption ? createCaptionSnapshot(defaultCaption) : null,
        keyboardShortcutsEnabled: keyboardShortcutsEnabled,
        keyboardSeekStep: keyboardSeekStep,
        keyboardVolumeStep: keyboardVolumeStep,
        touchGesturesEnabled: touchGesturesEnabled,
        mediaSession: createMediaSessionSnapshot(mediaSession),
        watchProgressEnabled: watchProgressEnabled,
        watchProgressSaveInterval: watchProgressSaveInterval,
        persistSettingsEnabled: persistSettingsEnabled,
        onSingleClick: onSingleClick,
        onDoubleClick: onDoubleClick,
        onSingleTap: onSingleTap,
        onDoubleTap: onDoubleTap,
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
        } else {
            void loadPreviewThumbnails();
        }

        if (destroyed) return;

        video.volume = initialVolume;
        video.muted = initialMuted;
        video.playbackRate = initialPlaybackRate;
        video.loop = initialLoop;

        applyPersistedSettings();
        applyCaptions();
        applyMediaSession();

        if (initialPoster) video.poster = initialPoster;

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

    const playerCleanups: (() => void)[] = [];
    const captionCleanups: (() => void)[] = [];
    let playerRevision = 0;
    let captionRevision = 0;

    function registerEventListener<K extends keyof HTMLElementEventMap | "enterpictureinpicture" | "leavepictureinpicture" | "webkitfullscreenchange" | "webkitbeginfullscreen" | "webkitendfullscreen">(target: EventTarget, type: K, handler: (event: K extends keyof HTMLElementEventMap ? HTMLElementEventMap[K] : Event) => void) {
        function handleEvent(event: Event) {
            if (!destroyed) {
                (handler as EventListener)(event);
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

        // Poster Controls
        registerEventListener(
            video,
            "play",
            function () {
                clearPoster();
                notify();
            },
        );

        // AB Loop Controls / Watch Progress
        registerEventListener(
            video,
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
            video,
            "progress",
            function () {
                notify();
            },
        );
        registerEventListener(
            video,
            "durationchange",
            function () {
                notify();
            },
        );
        registerEventListener(
            video,
            "seeking",
            function () {
                notify();
            },
        );

        // Watch Progress / State
        registerEventListener(
            video,
            "seeked",
            function () {
                saveWatchProgress(true);
                notify();
            },
        );
        registerEventListener(
            video,
            "pause",
            function () {
                setBuffering(false);
                saveWatchProgress(true);
                notify();
            },
        );
        registerEventListener(
            video,
            "ended",
            function () {
                setBuffering(false);
                saveWatchProgress(true);
                notify();
            },
        );
        registerEventListener(
            video,
            "loadedmetadata",
            function () {
                notify();
            },
        );

        // State
        registerEventListener(
            video,
            "waiting",
            function () {
                setBuffering(true);
                notify();
            },
        );
        registerEventListener(
            video,
            "stalled",
            function () {
                setBuffering(true);
                notify();
            },
        );
        registerEventListener(
            video,
            "playing",
            function () {
                setBuffering(false);
                notify();
            },
        );
        registerEventListener(
            video,
            "canplay",
            function () {
                setBuffering(false);
                notify();
            },
        );

        // Persisted Settings — no saves here: persistence rides the setters, so engine/browser-caused
        // changes (a native load() rate reset, autoplay's forced mute) never masquerade as user preference.
        registerEventListener(
            video,
            "volumechange",
            function () {
                notify();
            },
        );
        registerEventListener(
            video,
            "ratechange",
            function () {
                notify();
            },
        );

        // Picture-in-Picture Controls
        registerEventListener(
            video,
            "enterpictureinpicture",
            function () {
                notify();
            },
        );
        registerEventListener(
            video,
            "leavepictureinpicture",
            function () {
                notify();
            },
        );

        // Fullscreen Controls
        registerEventListener(
            ownerDocument,
            "fullscreenchange",
            function () {
                notify();
            },
        );
        registerEventListener(
            ownerDocument,
            "webkitfullscreenchange",
            function () {
                notify();
            },
        );
        registerEventListener(
            video,
            "webkitbeginfullscreen",
            function () {
                notify();
            },
        );
        registerEventListener(
            video,
            "webkitendfullscreen",
            function () {
                notify();
            },
        );

        // Keyboard Shortcuts
        registerPlayerEventListeners();

        // Error Handling
        registerEventListener(
            video,
            "error",
            function () {
                reportMediaError();
            },
        );

        // Captions
        registerCaptionEventListeners();
    }

    function clearListenerGroup(group: (() => void)[]) {
        for (const cleanup of group) {
            cleanup();

            const index = cleanups.indexOf(cleanup);

            if (index !== -1) cleanups.splice(index, 1);
        }

        group.length = 0;
    }

    function registerPlayerEventListeners() {
        const revision = ++playerRevision;

        clearListenerGroup(playerCleanups);

        // Keyboard Shortcuts
        const removeKeyboard = registerEventListener(
            configValues.playerContainer,
            "keydown",
            function (event) {
                if (revision === playerRevision) {
                    handleKeyboardShortcut(event);
                }
            },
        );

        playerCleanups.push(removeKeyboard);

        // Pointer Events
        const removePointer = registerEventListener(
            configValues.playerContainer,
            "pointerup",
            function (event) {
                if (revision === playerRevision) {
                    handlePointerEvent(event);
                }
            },
        );

        playerCleanups.push(removePointer);
    }

    function registerCaptionEventListeners() {
        const revision = ++captionRevision;

        clearListenerGroup(captionCleanups);

        captionTrackElements.length = 0;

        for (const caption of configValues.captions) {
            const track = ownerDocument.createElement("track");

            track.kind = caption.kind ?? "subtitles";
            track.src = caption.src;
            track.srclang = caption.language;
            track.label = caption.label;
            track.default = caption.default ?? false;

            // Track readiness and load failures
            const removeLoad = registerEventListener(
                track,
                "load",
                function () {
                    if (revision !== captionRevision) {
                        return;
                    }

                    syncCaptionTracks();
                    notify();
                },
            );

            captionCleanups.push(removeLoad);

            // Captions
            const removeError = registerEventListener(
                track,
                "error",
                function () {
                    if (revision === captionRevision) {
                        reportError("caption-load-failed", `The ${caption.label} captions could not be loaded.`);
                    }
                },
            );

            captionCleanups.push(removeError);
            cleanups.push(removeCaptionTrack);
            captionCleanups.push(removeCaptionTrack);
            captionTrackElements.push(track);

            function removeCaptionTrack() {
                if (track.track) {
                    track.track.mode = "disabled";
                }

                if (track.parentNode === video) {
                    video.removeChild(track);
                }
            }
        }
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    let stateChanged = false; // engine-owned primitives mark changes at their mutation sites
    let hasNotified = false;
    let observedMedia: ReturnType<typeof getMediaObservation>;
    const subscriptions = new WeakMap<(state: VideoState) => void, (state: VideoState) => void>();
    const notifier = createNotifier(function () {
        const state = getState();

        syncMediaSessionState(state);

        return state;
    });

    // Subscription is silent. Stable wrappers preserve Set identity while each consumer owns its nested snapshots.
    function subscribe(listener: (state: VideoState) => void): () => void {
        if (typeof listener !== "function") {
            throw new TypeError(`createNotifier: 'listener' must be a function.`);
        }

        if (destroyed) return function unsubscribe() {};

        let wrapped = subscriptions.get(listener);

        if (!wrapped) {
            function callListener(state: VideoState) {
                listener({
                    config: state.config,
                    source: state.source,
                    videoWidth: state.videoWidth,
                    videoHeight: state.videoHeight,
                    aspectRatio: state.aspectRatio,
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
                    poster: state.poster,
                    fullscreen: state.fullscreen,
                    fullscreenSupported: state.fullscreenSupported,
                    pictureInPicture: state.pictureInPicture,
                    pictureInPictureSupported: state.pictureInPictureSupported,
                    keyboardShortcuts: state.keyboardShortcuts,
                    touchGestures: state.touchGestures,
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
                    captions: {
                        enabled: state.captions.enabled,
                        src: state.captions.src,
                        language: state.captions.language,
                        label: state.captions.label,
                        tracks: state.captions.tracks.map(function (track) {
                            return {
                                src: track.src,
                                language: track.language,
                                label: track.label,
                                kind: track.kind,
                                active: track.active,
                                readyState: track.readyState,
                            };
                        }),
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
        const changed = configChanged || stateChanged
            || next.source !== previous.source || next.paused !== previous.paused || next.ended !== previous.ended
            || next.seeking !== previous.seeking || next.live !== previous.live || next.currentTime !== previous.currentTime
            || next.duration !== previous.duration || next.volume !== previous.volume || next.muted !== previous.muted
            || next.playbackRate !== previous.playbackRate || next.loop !== previous.loop || next.savedTime !== previous.savedTime
            || next.videoWidth !== previous.videoWidth || next.videoHeight !== previous.videoHeight || next.poster !== previous.poster
            || next.fullscreen !== previous.fullscreen || next.fullscreenSupported !== previous.fullscreenSupported
            || next.pictureInPicture !== previous.pictureInPicture || next.pictureInPictureSupported !== previous.pictureInPictureSupported
            || next.sources.length !== previous.sources.length
            || next.sources.some(function (source, index) {
                return source.src !== previous.sources[index].src || source.type !== previous.sources[index].type;
            })
            || next.bufferedRanges.length !== previous.bufferedRanges.length
            || next.bufferedRanges.some(function (range, index) {
                return range.startPercent !== previous.bufferedRanges[index].startPercent
                    || range.endPercent !== previous.bufferedRanges[index].endPercent;
            })
            || next.tracks.length !== previous.tracks.length
            || next.tracks.some(function (track, index) {
                return track.kind !== previous.tracks[index].kind || track.readyState !== previous.tracks[index].readyState;
            });

        observedMedia = next;
        stateChanged = false;

        if (changed) {
            hasNotified = true;

            notifier.notify();
        }
    }

    // A snapshot of the media element's current playback state — consumers render from this.
    function getState(): VideoState {
        const source = getSource();
        const sources = getSources();
        const videoWidth = getVideoWidth();
        const videoHeight = getVideoHeight();
        const aspectRatio = getAspectRatio();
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
        const poster = getPoster();
        const captions = getCaptionsState();
        const fullscreen = isFullscreenActive();
        const fullscreenSupported = isFullscreenSupported();
        const pictureInPicture = isPictureInPictureActive();
        const pictureInPictureSupported = isPictureInPictureSupported();
        const keyboardShortcuts = isKeyboardShortcutsEnabled();
        const touchGestures = isTouchGesturesEnabled();
        const persistSettings = isPersistSettingsEnabled();
        const watchProgress = getWatchProgressState(currentTime, duration);

        return {
            config: configuration.getSnapshot(),
            source: source,
            sources: sources,
            videoWidth: videoWidth,
            videoHeight: videoHeight,
            aspectRatio: aspectRatio,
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
            poster: poster,
            captions: captions,
            fullscreen: fullscreen,
            fullscreenSupported: fullscreenSupported,
            pictureInPicture: pictureInPicture,
            pictureInPictureSupported: pictureInPictureSupported,
            keyboardShortcuts: keyboardShortcuts,
            touchGestures: touchGestures,
            persistSettings: persistSettings,
            watchProgress: watchProgress,
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<VideoConfigFields, VideoReactiveConfig>({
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

            poster: function () { return getPoster() || undefined; },
        },
        apply: {
            videoId: setVideoId,
            playerContainer: setPlayerContainer,
            sources: setSources,
            volume: setVolume,
            muted: setMuted,
            playbackRate: setPlaybackRate,

            autoplayEnabled: function (value) { void setAutoplay(value); },

            loopEnabled: setLoop,
            poster: setPoster,
            thumbnails: setThumbnails,
            captions: setCaptions,
            caption: setCaption,
            keyboardShortcutsEnabled: setKeyboardShortcuts,
            touchGesturesEnabled: setTouchGestures,
            mediaSession: setMediaSession,
            watchProgressEnabled: setWatchProgressEnabled,
            persistSettingsEnabled: setPersistSettingsEnabled,

            onChange: function (value) { configValues.onChange = value; },

            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter(value);
            },
        },
        blocked: {
            playerContainer: function () { return fullscreenPending > 0 || isFullscreenActive(); },
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (destroyed) return;

            reportError("config-update-failed", "A video setting could not be updated.", {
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
        const mediaError = video.error;

        if (mediaError) {
            if (mediaError.code === 1) {
                return reportError("loading-aborted", "Video loading was interrupted.");
            }

            if (mediaError.code === 2) {
                return reportError("network-error", "The video could not be loaded because of a network error.");
            }

            if (mediaError.code === 3) {
                return reportError("decode-error", "The video could not be decoded.");
            }

            if (mediaError.code === 4) {
                return reportError("unsupported-source", "This video source is not supported.");
            }

            return reportError("media-error", "The video could not be loaded.");
        }

        if (playbackError && (playbackError as { name?: unknown }).name === "NotAllowedError") {
            return reportError("playback-blocked", "Playback was blocked by the browser.");
        }

        if (playbackError) {
            return reportError("playback-failed", "Playback could not start.");
        }

        return reportError("media-error", "The video could not be loaded.");
    }

    // endregion

    // region --- State Readings ---------------------------------------------------------------------------------------
    // Observe published browser-owned primitives; state reads remain live and do not acknowledge changes.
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
            savedTime: getSavedWatchTime(),
            videoWidth: getVideoWidth(),
            videoHeight: getVideoHeight(),
            poster: getPoster(),
            fullscreen: isFullscreenActive(),
            fullscreenSupported: isFullscreenSupported(),
            pictureInPicture: isPictureInPictureActive(),
            pictureInPictureSupported: isPictureInPictureSupported(),
            tracks: configValues.captions.map(function (caption, index) {
                const track = captionTrackElements[index];

                return {
                    kind: track ? track.kind : (caption.kind || "subtitles"),
                    readyState: track ? track.readyState : 0,
                };
            }),
        };
    }

    function getSource() {
        return video.currentSrc || video.src || "";
    }

    function getSources() {
        const sources = [];

        if (video.src) {
            sources.push({
                src: video.src,
                type: "",
            });
        }

        video
            .querySelectorAll("source")
            .forEach(function (source) {
                sources.push({
                    src: source.src,
                    type: source.type || "",
                });
            });

        return sources;
    }

    function getVideoWidth() {
        return video.videoWidth || 0;
    }

    function getVideoHeight() {
        return video.videoHeight || 0;
    }

    function getAspectRatio() {
        if (!video.videoWidth || !video.videoHeight) {
            return 0;
        }

        return video.videoWidth / video.videoHeight;
    }

    function isPaused() {
        return video.paused;
    }

    function hasEnded() {
        return video.ended;
    }

    function isPlaying() {
        return !video.paused && !video.ended;
    }

    function isBuffering() {
        return buffering;
    }

    function getBufferedRanges(duration: number) {
        const ranges: { startPercent: number, endPercent: number }[] = [];

        if (!duration || !video.buffered) return ranges;

        for (let index = 0; index < video.buffered.length; index++) {
            const start = video.buffered.start(index);
            const end = video.buffered.end(index);

            ranges.push({
                startPercent: start / duration * 100,
                endPercent: end / duration * 100,
            });
        }

        return ranges;
    }

    function isSeeking() {
        return video.seeking;
    }

    function isLive() {
        return video.duration === Infinity; // a live stream reports an infinite duration
    }

    function getCurrentTime() {
        if (!Number.isFinite(video.currentTime)) return 0;

        return video.currentTime;
    }

    function getCurrentTimeFormatted() {
        return formatTime(getCurrentTime());
    }

    function getDuration() {
        if (!Number.isFinite(video.duration)) return 0;

        return video.duration;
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
        return video.volume;
    }

    function getVolumeFormatted() {
        return formatVolume(getVolume());
    }

    function isMuted() {
        return video.muted;
    }

    function getPlaybackRate() {
        return video.playbackRate;
    }

    function isLoopEnabled() {
        return video.loop;
    }

    function getAbLoopStart() {
        return abLoopStart;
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
        if (getAbLoopStart() > 0) return "pending";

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

    function getPoster() {
        return video.poster;
    }

    function getCaptionsState() {
        const tracks = configValues.captions.map(function (caption, index) {

            // Caption tracks follow config order, so index directly instead of matching on track.src — the DOM resolves that to an absolute URL, which won't match caption.src.
            const trackElement = captionTrackElements[index];

            return {
                src: caption.src,
                language: caption.language,
                label: caption.label,
                kind: trackElement ? trackElement.kind : (caption.kind || "subtitles"),
                active: configValues.caption !== null && caption.src === configValues.caption.src,
                readyState: trackElement ? trackElement.readyState : 0,
            };
        });

        return {
            enabled: Boolean(configValues.caption),
            src: configValues.caption ? configValues.caption.src : "",
            language: configValues.caption ? configValues.caption.language : "",
            label: configValues.caption ? configValues.caption.label : "",
            tracks: tracks,
        };
    }

    function isFullscreenActive() {
        return getFullscreenElement() === configValues.playerContainer || getFullscreenElement() === video || Boolean(video.webkitDisplayingFullscreen);
    }

    function isFullscreenSupported() {
        return Boolean(configValues.playerContainer.requestFullscreen || configValues.playerContainer.webkitRequestFullscreen || video.webkitEnterFullscreen);
    }

    function isPictureInPictureActive() {
        return ownerDocument.pictureInPictureElement === video;
    }

    function isPictureInPictureSupported() {
        return Boolean(ownerDocument.pictureInPictureEnabled && typeof video.requestPictureInPicture === "function" && typeof ownerDocument.exitPictureInPicture === "function" && !video.disablePictureInPicture);
    }

    function isKeyboardShortcutsEnabled() {
        return configValues.keyboardShortcutsEnabled;
    }

    function isTouchGesturesEnabled() {
        return configValues.touchGesturesEnabled;
    }

    function isPersistSettingsEnabled() {
        return configValues.persistSettingsEnabled;
    }

    function getSavedWatchTime() {
        const progress = getSavedWatchProgress();
        const savedTime = progress ? Number(progress.currentTime) : 0;

        return Number.isFinite(savedTime) && savedTime >= 0 ? savedTime : 0;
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
    function setVideoId(value: string | undefined) {
        if (configValues.videoId === value) return;

        saveWatchProgress(true);

        configValues.videoId = value;
        watchProgressRestored = false;
        lastWatchProgressSaveTime = 0;
        stateChanged = true;

        notify();
    }

    function setPlayerContainer(value: VideoContainer) {
        if (configValues.playerContainer === value) return;

        clearTouchTap();

        lastMouseClickTime = 0;
        const previous = configValues.playerContainer;

        configValues.playerContainer = value;

        try {
            registerPlayerEventListeners();
        } catch (error) {
            configValues.playerContainer = previous;

            registerPlayerEventListeners();

            throw error;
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

        // Clear transient media state
        setBuffering(false);

        stateChanged ||= abLoopStart !== 0 || abLoopEnd !== 0 || watchProgressRestored;
        abLoopStart = 0;
        abLoopEnd = 0;
        previewThumbnailItems = [];
        watchProgressRestored = false;
        lastWatchProgressSaveTime = 0;

        video.load();

        if (destroyed || revision !== sourceRevision) {
            return false;
        }

        void loadPreviewThumbnails();

        notify();

        return true;
    }

    function applySources(sources: VideoSource[], revision = ++sourceRevision) {
        video.pause();

        if (destroyed || revision !== sourceRevision) {
            return false;
        }

        video.removeAttribute("src");

        video
            .querySelectorAll("source")
            .forEach(function (source) {
                source.remove();
            });

        const firstTrack = video.querySelector("track");

        sources.forEach(function (source: VideoSource) {
            const sourceElement = ownerDocument.createElement("source");

            sourceElement.src = source.src;

            if (source.type) {
                sourceElement.type = source.type;
            }

            video.insertBefore(sourceElement, firstTrack);
        });

        return load(revision);
    }

    function setSources(nextSources: VideoSource[]): boolean {
        if (destroyed) return false;

        const revision = ++sourceRevision;
        const playbackRate = getPlaybackRate();
        const rateRevision = playbackRateRevision;
        const loaded = applySources(nextSources, revision);

        if (destroyed || revision !== sourceRevision) {
            return false;
        }

        if (rateRevision === playbackRateRevision && getPlaybackRate() !== playbackRate) {
            video.playbackRate = playbackRate;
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

        video.currentTime = nextTime;

        return true;
    }

    async function play(): Promise<boolean> {
        if (destroyed) return false;
        if (isPlaying()) return true;

        const revision = sourceRevision;

        try {
            await video.play();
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

        clearPoster();
        notify();

        return true;
    }

    function pause(): boolean {
        if (destroyed) return false;
        if (video.paused) return true;

        video.pause();
        notify();

        return true;
    }

    function stop(): boolean {
        if (destroyed) return false;

        const wasPlaying = isPlaying();
        const changed = setCurrentTime(0);

        if (wasPlaying) video.pause();
        if (wasPlaying || changed) notify();

        return true;
    }

    async function retry(): Promise<boolean> {
        if (destroyed) return false;

        video.load();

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
            throw new TypeError(`createVideo: seek time must be a non-negative number of seconds.`);
        }

        return time;
    }

    function parseSeekStep(seconds: number) {
        const offset = Number(seconds);

        if (!Number.isFinite(offset) || offset <= 0) {
            throw new TypeError(`createVideo: the seek offset must be a positive number of seconds.`);
        }

        return offset;
    }

    function parseSeekPercent(value: number) {
        const percent = Number(value);

        if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
            throw new TypeError(`createVideo: the seek percent must be a number from 0 to 100.`);
        }

        return percent;
    }

    function getSeekTimeAtPercent(value: number): number {
        const percent = parseSeekPercent(value);

        if (isLive()) return getCurrentTime(); // live has no fixed length, so percent maps to no move

        return getDuration() * percent / 100;
    }

    function getSeekPreviewAtPercent(value: number): VideoSeekPreview {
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
            thumbnail: getPreviewThumbnail(time),
        };
    }

    function getSeekPreviewAtPosition(position: number, width: number): VideoSeekPreview {
        const seekPosition = Number(position);
        const seekWidth = Number(width);

        if (!Number.isFinite(seekPosition)) {
            throw new TypeError(`createVideo: the seek preview position must be a finite number.`);
        }

        if (!Number.isFinite(seekWidth) || seekWidth <= 0) {
            throw new TypeError(`createVideo: the seek preview width must be a positive number.`);
        }

        return getSeekPreviewAtPercent(Math.max(0, Math.min(seekPosition / seekWidth * 100, 100)));
    }

    function clampSeekTime(time: number) {
        const duration = getDuration();

        if (!duration) return Math.max(0, time); // duration unknown — only the lower bound is knowable

        return Math.max(0, Math.min(time, duration)); // relative seeks can overshoot either end; hold the target inside [0, duration]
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
            throw new TypeError(`createVideo: playback rate must be a number from ${minimumPlaybackRate} to ${maximumPlaybackRate}.`);
        }

        playbackRateRevision++; // a reentrant explicit choice owns the rate, even if native load already reset it there
        if (getPlaybackRate() === rate) return false;

        video.playbackRate = rate;

        savePersistedSettings();
        notify();

        return true;
    }

    function increasePlaybackRate(step: number = 0.05): boolean {
        if (destroyed) return false;

        const amount = Number(step);

        if (!Number.isFinite(amount) || amount <= 0) {
            throw new TypeError(`createVideo: playback rate step must be a positive number.`);
        }

        return setPlaybackRate(Math.min(getPlaybackRate() + amount, maximumPlaybackRate));
    }

    function decreasePlaybackRate(step: number = 0.05): boolean {
        if (destroyed) return false;

        const amount = Number(step);

        if (!Number.isFinite(amount) || amount <= 0) {
            throw new TypeError(`createVideo: playback rate step must be a positive number.`);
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
            throw new TypeError(`createVideo: loop must be a boolean.`);
        }

        if (isLoopEnabled() === enabled) return true;

        video.loop = enabled;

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
    let abLoopStart = 0;
    let abLoopEnd = 0;

    function setAbLoopStart(value: number = getCurrentTime()): boolean {
        if (destroyed) return false;

        const time = parseAbLoopTime(value);

        if (getAbLoopStart() === time) return true;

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

        if (!getAbLoopStart() && !getAbLoopEnd()) {
            return true;
        }

        abLoopStart = 0;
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
            throw new TypeError(`createVideo: AB loop time must be a non-negative number of seconds.`);
        }

        return clampSeekTime(time);
    }

    // endregion

    // region --- Volume Controls --------------------------------------------------------------------------------------
    function setVolume(value: number): boolean {
        if (destroyed) return false;

        const volume = parseVolume(value);
        let changed = video.volume !== volume;

        if (changed) video.volume = volume;

        // Raising the volume above zero implies intent to hear audio, so clear any mute to match.
        if (volume > 0 && isMuted()) {
            video.muted = false;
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
            throw new TypeError(`createVideo: playback.muted must be a boolean.`);
        }

        if (isMuted() === enabled) return true;

        video.muted = enabled;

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
            throw new TypeError(`createVideo: playback.volume must be a number from 0 to 1.`);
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
            throw new TypeError(`createVideo: autoplay must be a boolean.`);
        }

        if (!enabled) {
            autoplayAttempt++; // stale completions cannot re-block disabled autoplay

            if (!isAutoplayEnabled() && !isAutoplayBlocked()) {
                return true;
            }

            configValues.autoplayEnabled = false;
            autoplayBlocked = false;
            stateChanged = true;

            savePersistedSettings();
            notify();

            return true;
        }

        if (!configValues.autoplayEnabled) {
            stateChanged = true;
        }

        configValues.autoplayEnabled = true;

        savePersistedSettings();

        return startAutoplay();
    }

    async function startAutoplay() {
        if (destroyed) return false;

        const attempt = ++autoplayAttempt;

        stateChanged ||= !autoplayAttempted || autoplayBlocked;
        autoplayAttempted = true;
        autoplayBlocked = false;

        if (configValues.autoplayMutedEnabled) {
            video.muted = true;
        }

        video.playsInline = true; // mobile browsers usually require inline muted playback before autoplay is allowed

        notify();

        if (destroyed || attempt !== autoplayAttempt) {
            return false;
        }

        try {
            await video.play();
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

        notify();

        return true;
    }

    // endregion

    // region --- Poster Controls --------------------------------------------------------------------------------------
    function setPoster(value: string | undefined) {
        if (getPoster() === (value ?? "")) return;

        if (value) {
            video.poster = value;
        } else {
            video.removeAttribute("poster");
        }

        notify();
    }

    function clearPoster() {
        if (!getPoster()) return false;

        video.removeAttribute("poster");

        return true;
    }

    // endregion

    // region --- Captions ---------------------------------------------------------------------------------------------
    const captionTrackElements: HTMLTrackElement[] = [];

    function setCaption(caption: VideoCaption | VideoCaptionTrackState | null): boolean {
        if (destroyed) return false;

        const currentSrc = configValues.caption ? configValues.caption.src : null;
        const nextSrc = caption ? caption.src : null;

        if (currentSrc === nextSrc && configValues.caption?.language === caption?.language && configValues.caption?.label === caption?.label) {
            return true;
        }

        configValues.caption = caption ? createCaptionSnapshot(caption) : null;
        stateChanged = true;

        syncCaptionTracks();
        savePersistedSettings();
        notify();

        return true;
    }

    function setCaptions(value: VideoCaption[]) {
        const previous = configValues.captions;
        const selection = configValues.caption;

        configValues.captions = value;
        const selected = selection ? value.find(function (caption) { return caption.src === selection.src; }) : null;

        if (selected) {
            configValues.caption = createCaptionSnapshot(selected);
        } else {
            configValues.caption = selection ? value.find(function (caption) { return caption.default; }) ?? null : null;
        }

        try {
            registerCaptionEventListeners();
            applyCaptions();
        } catch (error) {
            configValues.captions = previous;
            configValues.caption = selection;

            registerCaptionEventListeners();
            applyCaptions();

            throw error;
        }

        stateChanged = true;

        notify();
    }

    function applyCaptions() {
        for (const track of captionTrackElements) {
            if (track.parentNode !== video) {
                video.appendChild(track);
            }
        }

        syncCaptionTracks();
    }

    function syncCaptionTracks() {
        captionTrackElements.forEach(function (track, index) {
            if (!track.track) return;

            // Compare against captions' own src, not track.src — the DOM resolves that to an
            // absolute URL, which would never match the consumer's original (often relative) string.
            track.track.mode = configValues.caption !== null && configValues.captions[index].src === configValues.caption.src
                ? "showing"
                : "disabled";
        });
    }

    // endregion

    // region --- Preview Thumbnails -----------------------------------------------------------------------------------
    let previewThumbnailItems: ReturnType<typeof parsePreviewThumbnailVtt> = [];
    let previewThumbnailRequest = 0;
    let previewThumbnailController: AbortController | null = null;

    function setThumbnails(value: string | undefined) {
        if (configValues.thumbnails === value) return;

        configValues.thumbnails = value;
        previewThumbnailItems = [];
        void loadPreviewThumbnails();
    }

    async function loadPreviewThumbnails() {
        const request = ++previewThumbnailRequest;

        previewThumbnailController?.abort();

        previewThumbnailController = null;
        const source = configValues.thumbnails;

        if (!source || destroyed) return false;

        const controller = new AbortController();

        previewThumbnailController = controller;

        try {
            const response = await ownerDocument.defaultView!.fetch(source, {
                signal: controller.signal,
            });

            if (destroyed || request !== previewThumbnailRequest) {
                return false;
            }

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}.`);
            }

            const text = await response.text();

            if (destroyed || request !== previewThumbnailRequest) {
                return false;
            }

            previewThumbnailItems = parsePreviewThumbnailVtt(text, source);

            notify();

            return true;
        } catch {
            if (destroyed || request !== previewThumbnailRequest) {
                return false;
            }

            reportError("preview-thumbnails-load-failed", "Preview thumbnails could not be loaded.");

            return false;
        } finally {
            if (request === previewThumbnailRequest) {
                previewThumbnailController = null;
            }
        }
    }

    function getPreviewThumbnail(time: number) {
        if (destroyed || !previewThumbnailItems.length) {
            return null;
        }

        const thumbnail = previewThumbnailItems.find(function (item) {
            return time >= item.start && time < item.end;
        }) || previewThumbnailItems[previewThumbnailItems.length - 1];

        const scale = configValues.thumbnailScale;

        return {
            src: thumbnail.src,
            x: thumbnail.x,
            y: thumbnail.y,
            width: thumbnail.width,
            height: thumbnail.height,
            style: {
                backgroundImage: `url(${thumbnail.src})`,
                backgroundPosition: `${-thumbnail.x * scale}px ${-thumbnail.y * scale}px`,
                backgroundSize: `${thumbnail.width * 10 * scale}px ${thumbnail.height * 10 * scale}px`,
                width: `${thumbnail.width * scale}px`,
                height: `${thumbnail.height * scale}px`,
            },
        };
    }

    function parsePreviewThumbnailVtt(text: string, source: string) {
        const lines = text.split(/\r?\n/);
        const thumbnails = [];

        for (let index = 0; index < lines.length; index++) {
            const line = lines[index].trim();

            if (!line.includes("-->")) continue;

            const [startText, endText] = line
                .split("-->")
                .map(function (part: string) {
                    return part.trim();
                });
            const thumbnailText = findNextVttPayloadLine(lines, index + 1);

            if (!thumbnailText) continue;

            const parsedThumbnail = parsePreviewThumbnailPayload(thumbnailText, source);

            if (!parsedThumbnail) continue;

            thumbnails.push({
                start: parseVttTime(startText),
                end: parseVttTime(endText),
                src: parsedThumbnail.src,
                x: parsedThumbnail.x,
                y: parsedThumbnail.y,
                width: parsedThumbnail.width,
                height: parsedThumbnail.height,
            });
        }

        return thumbnails;
    }

    function findNextVttPayloadLine(lines: string[], index: number) {
        const line = index < lines.length ? lines[index].trim() : "";

        if (!line || line.includes("-->")) return ""; // blank or a new cue: this cue has no payload

        return line;
    }

    function parsePreviewThumbnailPayload(value: string, source: string) {
        const match = value.match(/^(.+)#xywh=(\d+),(\d+),(\d+),(\d+)$/);

        if (!match) return null;

        return {
            src: resolvePreviewThumbnailUrl(match[1], source),
            x: Number(match[2]),
            y: Number(match[3]),
            width: Number(match[4]),
            height: Number(match[5]),
        };
    }

    function resolvePreviewThumbnailUrl(value: string, source: string) {
        try {
            return new URL(value, new URL(source, ownerDocument.baseURI)).toString();
        } catch {
            return value;
        }
    }

    function parseVttTime(value: string) {
        const parts = value.split(":");
        const seconds = Number(parts.pop());
        const minutes = Number(parts.pop() || 0);
        const hours = Number(parts.pop() || 0);

        return hours * 3600 + minutes * 60 + seconds;
    }

    // endregion

    // region --- Fullscreen Controls ----------------------------------------------------------------------------------
    let fullscreenPending = 0;

    async function enterFullscreen(): Promise<boolean> {
        if (destroyed) return false;
        if (!isFullscreenSupported()) return false;
        if (isFullscreenActive()) return true;

        fullscreenPending++;

        try {
            if (configValues.playerContainer.requestFullscreen) {
                await configValues.playerContainer.requestFullscreen();
            } else if (configValues.playerContainer.webkitRequestFullscreen) {
                await configValues.playerContainer.webkitRequestFullscreen();
            } else if (video.webkitEnterFullscreen) {
                video.webkitEnterFullscreen();
            } else {
                return false;
            }
        } catch {
            return false;
        } finally {
            fullscreenPending--;

            notify();
        }

        return !destroyed;
    }

    async function exitFullscreen(): Promise<boolean> {
        if (destroyed) return false;
        if (!isFullscreenActive()) return true;

        fullscreenPending++;

        try {
            if (ownerDocument.exitFullscreen) {
                await ownerDocument.exitFullscreen();
            } else if (ownerDocument.webkitExitFullscreen) {
                await ownerDocument.webkitExitFullscreen();
            } else if (video.webkitExitFullscreen) {
                video.webkitExitFullscreen();
            } else {
                return false;
            }
        } catch {
            return false;
        } finally {
            fullscreenPending--;

            notify();
        }

        return !destroyed;
    }

    function getFullscreenElement() {
        return ownerDocument.fullscreenElement || ownerDocument.webkitFullscreenElement || null;
    }

    // endregion

    // region --- Picture-in-Picture Controls --------------------------------------------------------------------------
    async function enterPictureInPicture(): Promise<boolean> {
        if (destroyed) return false;
        if (!isPictureInPictureSupported()) return false;
        if (isPictureInPictureActive()) return true;

        try {
            await video.requestPictureInPicture();
        } catch {
            return false;
        }

        if (destroyed) return false;

        notify();

        return true;
    }

    async function exitPictureInPicture(): Promise<boolean> {
        if (destroyed) return false;
        if (!isPictureInPictureActive()) return true; // this video isn't the one in PiP — leave any other element's PiP alone

        try {
            await ownerDocument.exitPictureInPicture();
        } catch {
            return false;
        }

        if (destroyed) return false;

        notify();

        return true;
    }

    // endregion

    // region --- Keyboard Shortcuts -----------------------------------------------------------------------------------
    function setKeyboardShortcuts(enabled: boolean): boolean {
        if (destroyed) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createVideo: keyboard shortcuts must be a boolean.`);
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
                id: "toggle-fullscreen",
                keys: ["F"],
                message: "Enter or exit fullscreen",
            },
            {
                id: "seek-to-start",
                keys: ["0", "Home"],
                message: "Jump to the start",
            },
            {
                id: "seek-to-percent",
                keys: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
                message: "Jump to 10%–90% of the video",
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
            setMuted(!isMuted());
            event.preventDefault();

            return;
        }

        if (event.key.toLowerCase() === "f") {
            toggleFullscreen();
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

        if (!target || target === configValues.playerContainer || target === video) {
            return false;
        }

        if (target.isContentEditable) return true;

        return ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName);
    }

    // endregion

    // region --- Pointer Events ---------------------------------------------------------------------------------------
    const doubleTapDelay = 300;
    let lastTouchTap: { time: number } | null = null;
    let lastMouseClickTime = 0;
    let touchTapTimer: ReturnType<typeof setTimeout> | null = null;

    function setTouchGestures(enabled: boolean): boolean {
        if (destroyed) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createVideo: touch gestures must be a boolean.`);
        }

        if (isTouchGesturesEnabled() === enabled) {
            return true;
        }

        configValues.touchGesturesEnabled = enabled;
        stateChanged = true;

        if (!enabled) clearTouchTap();

        notify();

        return true;
    }

    function handlePointerEvent(event: PointerEvent) {
        if (destroyed) return;
        if (shouldIgnorePointerEvent(event)) return;

        const tap = getPointerTap(event);

        if (!tap) return;

        // Mouse clicks are always-on baseline behavior; the touchGestures flag gates only the finger idioms.
        if (event.pointerType === "mouse") {
            handleMouseClick(tap);

            return;
        }

        if (!isTouchGesturesEnabled()) return;

        handleTouchTap(tap);
    }

    function handleMouseClick(tap: VideoTap) {
        if (lastMouseClickTime && tap.time - lastMouseClickTime <= doubleTapDelay) {
            lastMouseClickTime = 0;

            if (configValues.onDoubleClick) {
                return callConsumer(configValues.onDoubleClick, tap);
            }

            togglePlayback(); // undo the first click's toggle so a double-click leaves playback as it started

            if (destroyed) return;

            toggleFullscreen();

            return;
        }

        lastMouseClickTime = tap.time;

        if (configValues.onSingleClick) {
            return callConsumer(configValues.onSingleClick, tap);
        }

        togglePlayback(); // instant — a desktop click shouldn't wait out the double-click window
    }

    function clearTouchTap() {
        if (touchTapTimer !== null) {
            clearTimeout(touchTapTimer);
        }

        touchTapTimer = null;
        lastTouchTap = null;
    }

    function handleTouchTap(tap: VideoTap) {
        if (lastTouchTap && tap.time - lastTouchTap.time <= doubleTapDelay) {
            clearTouchTap();

            if (configValues.onDoubleTap) {
                return callConsumer(configValues.onDoubleTap, tap);
            }

            // Double tap: the outer thirds seek, the center third toggles fullscreen.
            if (tap.zone === "left") {
                return void seekBackward();
            }

            if (tap.zone === "right") {
                return void seekForward();
            }

            toggleFullscreen();

            return;
        }

        clearTouchTap();

        lastTouchTap = tap;

        touchTapTimer = setTimeout(
            function () {
                if (!lastTouchTap || lastTouchTap !== tap || destroyed || !isTouchGesturesEnabled()) {
                    return;
                }

                touchTapTimer = null;
                lastTouchTap = null;

                if (configValues.onSingleTap) {
                    return callConsumer(configValues.onSingleTap, tap);
                }

                togglePlayback(); // single tap toggles playback once the double-tap window expires
            },
            doubleTapDelay,
        );
    }

    function togglePlayback(): void {
        if (isPlaying()) {
            pause();
        } else {
            void play();
        }
    }

    function toggleFullscreen() {
        if (isFullscreenActive()) {
            void exitFullscreen();
        } else {
            void enterFullscreen();
        }
    }

    function getPointerTap(event: Pick<MouseEvent, "clientX">) {
        const rect = configValues.playerContainer.getBoundingClientRect ? configValues.playerContainer.getBoundingClientRect() : null;

        if (!rect) return null;

        const x = event.clientX - rect.left;

        let zone: "left" | "right" | "center" = "center";

        if (x < rect.width / 3) {
            zone = "left";
        } else if (x > rect.width * 2 / 3) {
            zone = "right";
        }

        return {
            x: x,
            width: rect.width,
            zone: zone, // thirds, the universal double-tap seek zones
            time: Date.now(),
        };
    }

    function shouldIgnorePointerEvent(event: PointerEvent) {
        if (event.defaultPrevented || (event.pointerType === "mouse" && event.button !== 0)) {
            return true;
        }

        const target = event.target as HTMLElement | null;

        if (!target || target === configValues.playerContainer || target === video) {
            return false;
        }

        if (target.isContentEditable) return true;

        // A tap can land on an icon or label nested inside a control, not the control itself —
        // closest() catches those, unlike a direct tagName check.
        return Boolean(
            target.closest
            && target.closest("input, textarea, select, button, a, [role='slider'], [data-slot='slider'], [data-slot='sheet-content'], [data-slot='sheet-overlay'], [data-video-controls-bar]"),
        );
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

    function setMediaSession(nextMediaSession: VideoMediaSession): boolean {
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
                if (destroyed || !details || !Number.isFinite(Number(details.seekTime))) {
                    return;
                }

                if (details.fastSeek && typeof video.fastSeek === "function") {
                    video.fastSeek(Number(details.seekTime));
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

    function syncMediaSessionState(state: VideoState) {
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
    const persistSettingsKey = "settings";

    function getPersistedSettings() {
        if (!isPersistSettingsEnabled()) return null;

        const storage = getLocalStorage(video);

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

        const storage = getLocalStorage(video);

        if (!storage) return false;

        try {
            storage.setItem(persistSettingsKey, JSON.stringify({
                volume: getVolume(),
                muted: isMuted(),
                playbackRate: getPlaybackRate(),
                autoplay: isAutoplayEnabled(),
                loop: isLoopEnabled(),
                selectedCaption: configValues.caption,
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

        if (Number.isFinite(volume) && volume >= 0 && volume <= 1 && video.volume !== volume) {
            video.volume = volume;
        }

        // Apply persisted muted state.
        if (typeof settings.muted === "boolean" && isMuted() !== settings.muted) {
            video.muted = settings.muted;
        }

        // Apply persisted playback rate.
        const playbackRate = Number(settings.playbackRate);

        if (Number.isFinite(playbackRate) && playbackRate >= minimumPlaybackRate && playbackRate <= maximumPlaybackRate && getPlaybackRate() !== playbackRate) {
            video.playbackRate = playbackRate;
        }

        // Apply persisted autoplay.
        if (typeof settings.autoplay === "boolean") {
            configValues.autoplayEnabled = settings.autoplay;
        }

        // Apply persisted loop.
        if (typeof settings.loop === "boolean") {
            video.loop = settings.loop;
        }

        // Resolve saved selection against the configured tracks; storage cannot supply current metadata.
        if (settings.selectedCaption === null) {
            configValues.caption = null;
        } else if (settings.selectedCaption && typeof settings.selectedCaption === "object"
            && !Array.isArray(settings.selectedCaption) && typeof settings.selectedCaption.src === "string") {
            configValues.caption = configValues.captions.find(function (caption) { return caption.src === settings.selectedCaption.src; }) || null;
        }

        return true;
    }

    function clearPersistedSettings(): boolean {
        if (destroyed) return false;
        if (!isPersistSettingsEnabled()) return false;

        const storage = getLocalStorage(video);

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
        return `video-watch-progress:${configValues.videoId}`;
    }

    function getSavedWatchProgress() {
        if (!configValues.watchProgressEnabled) return null;

        const storage = getLocalStorage(video);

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

        const storage = getLocalStorage(video);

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
                ended: video.ended,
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

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true; // external cleanup cannot re-enter a live engine

        notifier.destroy();
        clearTouchTap();

        previewThumbnailItems = [];
        previewThumbnailRequest++;

        previewThumbnailController?.abort();

        previewThumbnailController = null;

        saveWatchProgress(true);

        clearMediaSessionState();
        clearPoster();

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
        setAbLoopStart: setAbLoopStart,
        setAbLoopEnd: setAbLoopEnd,
        clearAbLoop: clearAbLoop,
        retry: retry,
        clearPersistedSettings: clearPersistedSettings,
        increasePlaybackRate: increasePlaybackRate,
        decreasePlaybackRate: decreasePlaybackRate,
        resetPlaybackRate: resetPlaybackRate,
        enterPictureInPicture: enterPictureInPicture,
        exitPictureInPicture: exitPictureInPicture,
        enterFullscreen: enterFullscreen,
        exitFullscreen: exitFullscreen,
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

function getLocalStorage(element: HTMLVideoElement) {
    try {
        return element.ownerDocument.defaultView!.localStorage;
    } catch {
        return null;
    }
}

function validateSources(value: VideoSource[]) {
    if (!Array.isArray(value)) {
        throw new TypeError(`createVideo: sources must be an array.`);
    }

    for (const source of value) {
        if (!source || typeof source !== "object") {
            throw new TypeError(`createVideo: each source must be an object.`);
        }

        if (typeof source.src !== "string" || !source.src) {
            throw new TypeError(`createVideo: each source must include a non-empty src.`);
        }

        if (source.type !== undefined && typeof source.type !== "string") {
            throw new TypeError(`createVideo: each source's type must be a string when provided.`);
        }
    }
}

function validateMediaSession(value: VideoMediaSession | undefined) {
    if (value === undefined || value === null) return;

    if (typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError(`createVideo: mediaSession must be a metadata object.`);
    }

    (["title", "artist", "album"] as const).forEach(function (key) {
        if (value[key] !== undefined && typeof value[key] !== "string") {
            throw new TypeError(`createVideo: mediaSession.${key} must be a string when provided.`);
        }
    });

    if (value.artwork !== undefined && !Array.isArray(value.artwork)) {
        throw new TypeError(`createVideo: mediaSession.artwork must be an array when provided.`);
    }

    for (const item of value.artwork || []) {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
            throw new TypeError(`createVideo: mediaSession artwork items must be objects.`);
        }

        if (typeof item.src !== "string" || !item.src) {
            throw new TypeError(`createVideo: mediaSession artwork items must include a non-empty src.`);
        }

        if (item.sizes !== undefined && typeof item.sizes !== "string") {
            throw new TypeError(`createVideo: mediaSession artwork sizes must be a string when provided.`);
        }

        if (item.type !== undefined && typeof item.type !== "string") {
            throw new TypeError(`createVideo: mediaSession artwork type must be a string when provided.`);
        }
    }
}

function validateCaptions(captions: VideoCaption[]) {
    if (!Array.isArray(captions)) {
        throw new TypeError(`captions must be an array.`);
    }

    const captionSources = new Set();

    for (const caption of captions) {
        if (!caption || typeof caption !== "object") {
            throw new TypeError(`createVideo: each caption must be an object.`);
        }

        if (typeof caption.src !== "string" || !caption.src) {
            throw new TypeError(`createVideo: each caption must include a non-empty src.`);
        }

        if (typeof caption.language !== "string" || !caption.language) {
            throw new TypeError(`createVideo: each caption must include a non-empty language.`);
        }

        if (typeof caption.label !== "string" || !caption.label) {
            throw new TypeError(`createVideo: each caption must include a non-empty label.`);
        }

        if (caption.kind !== undefined && !["subtitles", "captions"].includes(caption.kind)) {
            throw new TypeError(`createVideo: caption kind must be 'subtitles' or 'captions'.`);
        }

        if (caption.default !== undefined && typeof caption.default !== "boolean") {
            throw new TypeError(`createVideo: each caption's default must be a boolean when provided.`);
        }

        if (captionSources.has(caption.src)) {
            throw new TypeError(`createVideo: duplicate caption src '${caption.src}' is not allowed.`);
        }

        captionSources.add(caption.src);
    }

}

const configurationLayout = {
    videoId: {
        path: ["videoId"],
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
    autoplayMutedEnabled: {
        path: ["playback", "autoplay", "muted"],
    },
    loopEnabled: {
        path: ["playback", "loop", "enabled"],
    },
    poster: {
        path: ["poster"],
        optional: true,
    },
    thumbnails: {
        path: ["thumbnails", "src"],
        optional: true,
    },
    thumbnailScale: {
        path: ["thumbnails", "scale"],
    },
    captions: {
        path: ["captions"],
    },
    caption: {
        path: ["caption"],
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
    touchGesturesEnabled: {
        path: ["touchGestures", "enabled"],
    },
    mediaSession: {
        path: ["mediaSession"],
        keys: ["title", "artist", "album", "artwork"],
        optionalKeys: ["title", "artist", "album", "artwork"],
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
    onSingleClick: {
        path: ["events", "onSingleClick"],
        optional: true,
    },
    onDoubleClick: {
        path: ["events", "onDoubleClick"],
        optional: true,
    },
    onSingleTap: {
        path: ["events", "onSingleTap"],
        optional: true,
    },
    onDoubleTap: {
        path: ["events", "onDoubleTap"],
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

function createCaptionSnapshot(caption: VideoCaption): VideoCaption;
function createCaptionSnapshot(caption: VideoCaption | VideoCaptionTrackState): VideoCaption | VideoCaptionTrackState;
function createCaptionSnapshot(caption: VideoCaption | VideoCaptionTrackState): VideoCaption | VideoCaptionTrackState {
    if ("active" in caption) {
        return {
            src: caption.src,
            language: caption.language,
            label: caption.label,
            kind: caption.kind,
            active: caption.active,
            readyState: caption.readyState,
        };
    }

    const copy: VideoCaption = {
        src: caption.src,
        language: caption.language,
        label: caption.label,
    };

    if (Object.hasOwn(caption, "kind")) {
        copy.kind = caption.kind;
    }

    if (Object.hasOwn(caption, "default")) {
        copy.default = caption.default;
    }

    return copy;
}
