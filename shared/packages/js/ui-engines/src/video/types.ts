export interface VideoElement extends HTMLVideoElement {
    webkitRequestFullscreen?: () => Promise<void> | void;
    webkitDisplayingFullscreen?: boolean;
    webkitEnterFullscreen?: () => void;
    webkitExitFullscreen?: () => void;
}

export interface VideoContainer extends HTMLElement {
    webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface VideoDocument extends Document {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
}

export type VideoTap = {x: number; width: number; zone: string; time: number};

export type VideoSource = {
    src: string;
    type?: string;
};

export type VideoCaption = {
    src: string;
    language: string;
    label: string;
    kind?: "subtitles" | "captions";
    default?: boolean;
};

export type VideoArtwork = {
    src: string;
    sizes?: string;
    type?: string;
};

export type VideoMediaSession = {
    title?: string;
    artist?: string;
    album?: string;
    artwork?: VideoArtwork[];
} | null;

export type VideoError = {
    id: string;
    message: string;
    metadata: unknown | null;
};

export type VideoCaptionTrackState = {
    src: string;
    language: string;
    label: string;
    kind: string;
    active: boolean;
    readyState: number;
};

export type VideoState = {
    config: VideoConfigSnapshot;
    source: string;
    sources: VideoSource[];
    videoWidth: number;
    videoHeight: number;
    aspectRatio: number;
    paused: boolean;
    ended: boolean;
    playing: boolean;
    buffering: boolean;
    seeking: boolean;
    live: boolean;
    currentTime: number;
    currentTimeFormatted: string;
    duration: number;
    durationFormatted: string;
    bufferedRanges: Array<{startPercent: number; endPercent: number}>;
    remainingTime: number;
    remainingTimeFormatted: string;
    volume: number;
    volumeFormatted: string;
    muted: boolean;
    playbackRate: number;
    loop: boolean;
    abLoopStart: number;
    abLoopEnd: number;
    abLoopStartFormatted: string;
    abLoopEndFormatted: string;
    abLoopReady: boolean;
    abLoopPhase: "idle" | "pending" | "looping";
    autoplay: boolean;
    autoplayAttempted: boolean;
    autoplayBlocked: boolean;
    poster: string;
    captions: {
        enabled: boolean;
        src: string;
        language: string;
        label: string;
        tracks: VideoCaptionTrackState[];
    };
    fullscreen: boolean;
    fullscreenSupported: boolean;
    pictureInPicture: boolean;
    pictureInPictureSupported: boolean;
    keyboardShortcuts: boolean;
    touchGestures: boolean;
    persistSettings: boolean;
    watchProgress: {
        enabled: boolean;
        restored: boolean;
        savedTime: number;
        savedTimeFormatted: string;
        watchedPercent: number;
    };
};

export type VideoConfigInputFields = {
    videoId?: string;
    playerContainer?: VideoContainer;
    sources?: VideoSource[];
    volume?: number;
    muted?: boolean;
    playbackRate?: number;
    autoplayEnabled?: boolean;
    autoplayMutedEnabled?: boolean;
    loopEnabled?: boolean;
    poster?: string;
    thumbnails?: string;
    thumbnailScale?: number;
    captions?: VideoCaption[];
    caption?: VideoCaption | VideoCaptionTrackState | null;
    keyboardShortcutsEnabled?: boolean;
    keyboardSeekStep?: number;
    keyboardVolumeStep?: number;
    touchGesturesEnabled?: boolean;
    mediaSession?: VideoMediaSession;
    watchProgressEnabled?: boolean;
    watchProgressSaveInterval?: number;
    persistSettingsEnabled?: boolean;
    onSingleClick?: (tap: VideoTap) => void;
    onDoubleClick?: (tap: VideoTap) => void;
    onSingleTap?: (tap: VideoTap) => void;
    onDoubleTap?: (tap: VideoTap) => void;
    onChange?: (state: VideoState) => void;
    onError?: (error: VideoError) => void;
};

export interface VideoConfigFields extends Required<Omit<VideoConfigInputFields, 'videoId' | 'poster' | 'thumbnails' | 'onSingleClick' | 'onDoubleClick' | 'onSingleTap' | 'onDoubleTap' | 'onChange' | 'onError'>> {
    videoId: VideoConfigInputFields['videoId'];
    poster: VideoConfigInputFields['poster'];
    thumbnails: VideoConfigInputFields['thumbnails'];
    onSingleClick: VideoConfigInputFields['onSingleClick'];
    onDoubleClick: VideoConfigInputFields['onDoubleClick'];
    onSingleTap: VideoConfigInputFields['onSingleTap'];
    onDoubleTap: VideoConfigInputFields['onDoubleTap'];
    onChange: VideoConfigInputFields['onChange'];
    onError: VideoConfigInputFields['onError'];
}

export type VideoConfigValues = Omit<VideoConfigFields, 'sources' | 'volume' | 'muted' | 'playbackRate' | 'loopEnabled' | 'poster'>;

export type VideoOptions = {
    element: VideoElement;
    config: VideoConfig;
};

export type VideoEngine = {
    readonly config: VideoReactiveConfig;
    getState: () => VideoState;
    subscribe: (listener: (state: VideoState) => void) => () => void;
    load: () => boolean;
    play: () => Promise<boolean>;
    togglePlayback: () => void;
    pause: () => boolean;
    stop: () => boolean;
    seek: (time: number) => boolean;
    seekForward: (seconds?: number) => boolean;
    seekBackward: (seconds?: number) => boolean;
    seekToPercent: (percent: number) => boolean;
    getSeekTimeAtPercent: (percent: number) => number;
    getSeekPreviewAtPercent: (percent: number) => VideoSeekPreview;
    getSeekPreviewAtPosition: (position: number, width: number) => VideoSeekPreview;
    increaseVolume: (step?: number) => boolean;
    decreaseVolume: (step?: number) => boolean;
    toggleMuted: () => boolean;
    toggleLoop: () => boolean;
    setAbLoopStart: (time?: number) => boolean;
    setAbLoopEnd: (time?: number) => boolean;
    clearAbLoop: () => boolean;
    retry: () => Promise<boolean>;
    clearPersistedSettings: () => boolean;
    increasePlaybackRate: (step?: number) => boolean;
    decreasePlaybackRate: (step?: number) => boolean;
    resetPlaybackRate: () => boolean;
    enterPictureInPicture: () => Promise<boolean>;
    exitPictureInPicture: () => Promise<boolean>;
    enterFullscreen: () => Promise<boolean>;
    exitFullscreen: () => Promise<boolean>;
    listKeyboardShortcuts: () => Array<{id: string; keys: string[]; message: string}>;
    resumeWatchProgress: () => boolean;
    destroy: () => void;
};

export type VideoSeekPreview = {
    percent: number;
    time: number;
    timeFormatted: string;
    remainingTime: number;
    remainingTimeFormatted: string;
    thumbnail: unknown;
};

export type VideoConfig = {
    videoId?: VideoConfigInputFields['videoId'];
    playerContainer?: VideoConfigInputFields['playerContainer'];
    sources?: VideoConfigInputFields['sources'];
    playback?: {
        volume?: VideoConfigInputFields['volume'];
        muted?: VideoConfigInputFields['muted'];
        rate?: VideoConfigInputFields['playbackRate'];
        autoplay?: {
            enabled?: VideoConfigInputFields['autoplayEnabled'];
            muted?: VideoConfigInputFields['autoplayMutedEnabled'];
        };
        loop?: {
            enabled?: VideoConfigInputFields['loopEnabled'];
        };
    };
    poster?: VideoConfigInputFields['poster'];
    thumbnails?: {
        src?: VideoConfigInputFields['thumbnails'];
        scale?: VideoConfigInputFields['thumbnailScale'];
    };
    captions?: VideoConfigInputFields['captions'];
    caption?: VideoConfigInputFields['caption'];
    shortcuts?: {
        enabled?: VideoConfigInputFields['keyboardShortcutsEnabled'];
        seekStep?: VideoConfigInputFields['keyboardSeekStep'];
        volumeStep?: VideoConfigInputFields['keyboardVolumeStep'];
    };
    touchGestures?: {
        enabled?: VideoConfigInputFields['touchGesturesEnabled'];
    };
    mediaSession?: VideoConfigInputFields['mediaSession'];
    watchProgress?: {
        enabled?: VideoConfigInputFields['watchProgressEnabled'];
        saveInterval?: VideoConfigInputFields['watchProgressSaveInterval'];
    };
    persistSettings?: {
        enabled?: VideoConfigInputFields['persistSettingsEnabled'];
    };
    events?: {
        onSingleClick?: VideoConfigInputFields['onSingleClick'];
        onDoubleClick?: VideoConfigInputFields['onDoubleClick'];
        onSingleTap?: VideoConfigInputFields['onSingleTap'];
        onDoubleTap?: VideoConfigInputFields['onDoubleTap'];
        onChange?: VideoConfigInputFields['onChange'];
        onError?: VideoConfigInputFields['onError'];
    };
};

export interface VideoReactiveConfigPlaybackAutoplay {
    enabled: VideoConfigFields['autoplayEnabled'];
    muted: VideoConfigFields['autoplayMutedEnabled'];
}

export interface VideoReactiveConfigPlaybackLoop {
    enabled: VideoConfigFields['loopEnabled'];
}

export interface VideoReactiveConfigPlayback {
    volume: VideoConfigFields['volume'];
    muted: VideoConfigFields['muted'];
    rate: VideoConfigFields['playbackRate'];
    get autoplay(): VideoReactiveConfigPlaybackAutoplay;
    set autoplay(value: {
        enabled?: VideoConfigInputFields['autoplayEnabled'];
        muted?: VideoConfigInputFields['autoplayMutedEnabled'];
    });
    get loop(): VideoReactiveConfigPlaybackLoop;
    set loop(value: {
        enabled?: VideoConfigInputFields['loopEnabled'];
    });
}

export interface VideoReactiveConfigThumbnails {
    src?: VideoConfigFields['thumbnails'];
    scale: VideoConfigFields['thumbnailScale'];
}

export interface VideoReactiveConfigShortcuts {
    enabled: VideoConfigFields['keyboardShortcutsEnabled'];
    seekStep: VideoConfigFields['keyboardSeekStep'];
    volumeStep: VideoConfigFields['keyboardVolumeStep'];
}

export interface VideoReactiveConfigTouchGestures {
    enabled: VideoConfigFields['touchGesturesEnabled'];
}

export interface VideoReactiveConfigWatchProgress {
    enabled: VideoConfigFields['watchProgressEnabled'];
    saveInterval: VideoConfigFields['watchProgressSaveInterval'];
}

export interface VideoReactiveConfigPersistSettings {
    enabled: VideoConfigFields['persistSettingsEnabled'];
}

export interface VideoReactiveConfigEvents {
    onSingleClick?: VideoConfigFields['onSingleClick'];
    onDoubleClick?: VideoConfigFields['onDoubleClick'];
    onSingleTap?: VideoConfigFields['onSingleTap'];
    onDoubleTap?: VideoConfigFields['onDoubleTap'];
    onChange?: VideoConfigFields['onChange'];
    onError?: VideoConfigFields['onError'];
}

export interface VideoReactiveConfig {
    videoId?: VideoConfigFields['videoId'];
    playerContainer: VideoConfigFields['playerContainer'];
    sources: VideoConfigFields['sources'];
    get playback(): VideoReactiveConfigPlayback;
    set playback(value: {
        volume?: VideoConfigInputFields['volume'];
        muted?: VideoConfigInputFields['muted'];
        rate?: VideoConfigInputFields['playbackRate'];
        autoplay?: {
            enabled?: VideoConfigInputFields['autoplayEnabled'];
            muted?: VideoConfigInputFields['autoplayMutedEnabled'];
        };
        loop?: {
            enabled?: VideoConfigInputFields['loopEnabled'];
        };
    });
    poster?: VideoConfigFields['poster'];
    get thumbnails(): VideoReactiveConfigThumbnails;
    set thumbnails(value: {
        src?: VideoConfigInputFields['thumbnails'];
        scale?: VideoConfigInputFields['thumbnailScale'];
    });
    captions: VideoConfigFields['captions'];
    caption: VideoConfigFields['caption'];
    get shortcuts(): VideoReactiveConfigShortcuts;
    set shortcuts(value: {
        enabled?: VideoConfigInputFields['keyboardShortcutsEnabled'];
        seekStep?: VideoConfigInputFields['keyboardSeekStep'];
        volumeStep?: VideoConfigInputFields['keyboardVolumeStep'];
    });
    get touchGestures(): VideoReactiveConfigTouchGestures;
    set touchGestures(value: {
        enabled?: VideoConfigInputFields['touchGesturesEnabled'];
    });
    mediaSession: VideoConfigFields['mediaSession'];
    get watchProgress(): VideoReactiveConfigWatchProgress;
    set watchProgress(value: {
        enabled?: VideoConfigInputFields['watchProgressEnabled'];
        saveInterval?: VideoConfigInputFields['watchProgressSaveInterval'];
    });
    get persistSettings(): VideoReactiveConfigPersistSettings;
    set persistSettings(value: {
        enabled?: VideoConfigInputFields['persistSettingsEnabled'];
    });
    get events(): VideoReactiveConfigEvents;
    set events(value: {
        onSingleClick?: VideoConfigInputFields['onSingleClick'];
        onDoubleClick?: VideoConfigInputFields['onDoubleClick'];
        onSingleTap?: VideoConfigInputFields['onSingleTap'];
        onDoubleTap?: VideoConfigInputFields['onDoubleTap'];
        onChange?: VideoConfigInputFields['onChange'];
        onError?: VideoConfigInputFields['onError'];
    });
}

export type VideoConfigSnapshot = Readonly<Omit<VideoReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
