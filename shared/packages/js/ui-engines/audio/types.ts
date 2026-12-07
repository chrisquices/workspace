export type AudioSource = {
    src: string;
    type?: string;
};

export type AudioArtwork = {
    src: string;
    sizes?: string;
    type?: string;
};

export type AudioMediaSession = {
    title?: string;
    artist?: string;
    album?: string;
    artwork?: AudioArtwork[];
} | null;

export type AudioError = {
    id: string;
    message: string;
    metadata: unknown | null;
};

export type AudioState = {
    config: AudioConfigSnapshot;
    source: string;
    sources: AudioSource[];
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
    keyboardShortcuts: boolean;
    persistSettings: boolean;
    pitchShift: {
        supported: boolean;
        enabled: boolean;
        active: boolean;
        semitones: number;
    };
    watchProgress: {
        enabled: boolean;
        restored: boolean;
        savedTime: number;
        savedTimeFormatted: string;
        watchedPercent: number;
    };
};

export type AudioConfigInputFields = {
    audioId?: string;
    playerContainer?: HTMLElement;
    sources?: AudioSource[];
    volume?: number;
    muted?: boolean;
    playbackRate?: number;
    autoplayEnabled?: boolean;
    loopEnabled?: boolean;
    keyboardShortcutsEnabled?: boolean;
    keyboardSeekStep?: number;
    keyboardVolumeStep?: number;
    mediaSession?: AudioMediaSession;
    pitchShiftEnabled?: boolean;
    pitchSemitones?: number;
    waveformEnabled?: boolean;
    watchProgressEnabled?: boolean;
    watchProgressSaveInterval?: number;
    persistSettingsEnabled?: boolean;
    onChange?: (state: AudioState) => void;
    onError?: (error: AudioError) => void;
};

export interface AudioConfigFields extends Required<Omit<AudioConfigInputFields, 'audioId' | 'onChange' | 'onError'>> {
    audioId: AudioConfigInputFields['audioId'];
    onChange: AudioConfigInputFields['onChange'];
    onError: AudioConfigInputFields['onError'];
}

export type AudioConfigValues = Omit<AudioConfigFields, 'sources' | 'volume' | 'muted' | 'playbackRate' | 'loopEnabled' | 'pitchSemitones'>;

export type AudioOptions = {
    element: HTMLAudioElement;
    config: AudioConfig;
};

export type AudioEngine = {
    readonly config: AudioReactiveConfig;
    getState: () => AudioState;
    subscribe: (listener: (state: AudioState) => void) => () => void;
    /** Copies up to AUDIO_WAVEFORM_SIZE signed time-domain samples into a reusable buffer. Unavailable frames clear it and return false. */
    readWaveform: (samples: Float32Array<ArrayBuffer>) => boolean;
    /** Returns linear RMS in the 35–160 Hz band, clamped to 0–1. Levels below −60 dBFS and unavailable frames return zero. */
    readBassLevel: () => number;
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
    getSeekPreviewAtPercent: (percent: number) => {
        percent: number;
        time: number;
        timeFormatted: string;
        remainingTime: number;
        remainingTimeFormatted: string;
    };
    getSeekPreviewAtPosition: (position: number, width: number) => {
        percent: number;
        time: number;
        timeFormatted: string;
        remainingTime: number;
        remainingTimeFormatted: string;
    };
    increaseVolume: (step?: number) => boolean;
    decreaseVolume: (step?: number) => boolean;
    toggleMuted: () => boolean;
    toggleLoop: () => boolean;
    /** Marks A, marks a later B, then clears the loop on successive calls. */
    cycleAbLoop: () => boolean;
    setAbLoopStart: (time?: number) => boolean;
    setAbLoopEnd: (time?: number) => boolean;
    clearAbLoop: () => boolean;
    retry: () => Promise<boolean>;
    clearPersistedSettings: () => boolean;
    increasePlaybackRate: (step?: number) => boolean;
    decreasePlaybackRate: (step?: number) => boolean;
    resetPlaybackRate: () => boolean;
    listKeyboardShortcuts: () => Array<{id: string; keys: string[]; message: string}>;
    resumeWatchProgress: () => boolean;
    destroy: () => void;
};

export interface StretchNode extends AudioWorkletNode {
    schedule(options: {semitones: number; active?: boolean}): Promise<unknown>;
}

export type SignalsmithStretchFactory = (context: AudioContext, options?: AudioWorkletNodeOptions) => Promise<StretchNode>;

export type AudioWindow = (Window & typeof globalThis & {webkitAudioContext?: typeof AudioContext}) | null;

export type AudioConfig = {
    audioId?: AudioConfigInputFields['audioId'];
    playerContainer?: AudioConfigInputFields['playerContainer'];
    sources?: AudioConfigInputFields['sources'];
    playback?: {
        volume?: AudioConfigInputFields['volume'];
        muted?: AudioConfigInputFields['muted'];
        rate?: AudioConfigInputFields['playbackRate'];
        autoplay?: {
            enabled?: AudioConfigInputFields['autoplayEnabled'];
        };
        loop?: {
            enabled?: AudioConfigInputFields['loopEnabled'];
        };
    };
    shortcuts?: {
        enabled?: AudioConfigInputFields['keyboardShortcutsEnabled'];
        seekStep?: AudioConfigInputFields['keyboardSeekStep'];
        volumeStep?: AudioConfigInputFields['keyboardVolumeStep'];
    };
    mediaSession?: AudioConfigInputFields['mediaSession'];
    pitch?: {
        enabled?: AudioConfigInputFields['pitchShiftEnabled'];
        semitones?: AudioConfigInputFields['pitchSemitones'];
    };
    waveform?: {
        /** Analysis requires same-origin or CORS-authorized audio. Use a fresh media element for opaque sources after routing through Web Audio. */
        enabled?: AudioConfigInputFields['waveformEnabled'];
    };
    watchProgress?: {
        enabled?: AudioConfigInputFields['watchProgressEnabled'];
        saveInterval?: AudioConfigInputFields['watchProgressSaveInterval'];
    };
    persistSettings?: {
        enabled?: AudioConfigInputFields['persistSettingsEnabled'];
    };
    events?: {
        onChange?: AudioConfigInputFields['onChange'];
        onError?: AudioConfigInputFields['onError'];
    };
};

export interface AudioReactiveConfigPlaybackAutoplay {
    enabled: AudioConfigFields['autoplayEnabled'];
}

export interface AudioReactiveConfigPlaybackLoop {
    enabled: AudioConfigFields['loopEnabled'];
}

export interface AudioReactiveConfigPlayback {
    volume: AudioConfigFields['volume'];
    muted: AudioConfigFields['muted'];
    rate: AudioConfigFields['playbackRate'];
    get autoplay(): AudioReactiveConfigPlaybackAutoplay;
    set autoplay(value: {
        enabled?: AudioConfigInputFields['autoplayEnabled'];
    });
    get loop(): AudioReactiveConfigPlaybackLoop;
    set loop(value: {
        enabled?: AudioConfigInputFields['loopEnabled'];
    });
}

export interface AudioReactiveConfigShortcuts {
    enabled: AudioConfigFields['keyboardShortcutsEnabled'];
    seekStep: AudioConfigFields['keyboardSeekStep'];
    volumeStep: AudioConfigFields['keyboardVolumeStep'];
}

export interface AudioReactiveConfigPitch {
    enabled: AudioConfigFields['pitchShiftEnabled'];
    semitones: AudioConfigFields['pitchSemitones'];
}

export interface AudioReactiveConfigWaveform {
    enabled: AudioConfigFields['waveformEnabled'];
}

export interface AudioReactiveConfigWatchProgress {
    enabled: AudioConfigFields['watchProgressEnabled'];
    saveInterval: AudioConfigFields['watchProgressSaveInterval'];
}

export interface AudioReactiveConfigPersistSettings {
    enabled: AudioConfigFields['persistSettingsEnabled'];
}

export interface AudioReactiveConfigEvents {
    onChange?: AudioConfigFields['onChange'];
    onError?: AudioConfigFields['onError'];
}

export interface AudioReactiveConfig {
    audioId?: AudioConfigFields['audioId'];
    playerContainer: AudioConfigFields['playerContainer'];
    sources: AudioConfigFields['sources'];
    get playback(): AudioReactiveConfigPlayback;
    set playback(value: {
        volume?: AudioConfigInputFields['volume'];
        muted?: AudioConfigInputFields['muted'];
        rate?: AudioConfigInputFields['playbackRate'];
        autoplay?: {
            enabled?: AudioConfigInputFields['autoplayEnabled'];
        };
        loop?: {
            enabled?: AudioConfigInputFields['loopEnabled'];
        };
    });
    get shortcuts(): AudioReactiveConfigShortcuts;
    set shortcuts(value: {
        enabled?: AudioConfigInputFields['keyboardShortcutsEnabled'];
        seekStep?: AudioConfigInputFields['keyboardSeekStep'];
        volumeStep?: AudioConfigInputFields['keyboardVolumeStep'];
    });
    mediaSession: AudioConfigFields['mediaSession'];
    get pitch(): AudioReactiveConfigPitch;
    set pitch(value: {
        enabled?: AudioConfigInputFields['pitchShiftEnabled'];
        semitones?: AudioConfigInputFields['pitchSemitones'];
    });
    get waveform(): AudioReactiveConfigWaveform;
    set waveform(value: {
        enabled?: AudioConfigInputFields['waveformEnabled'];
    });
    get watchProgress(): AudioReactiveConfigWatchProgress;
    set watchProgress(value: {
        enabled?: AudioConfigInputFields['watchProgressEnabled'];
        saveInterval?: AudioConfigInputFields['watchProgressSaveInterval'];
    });
    get persistSettings(): AudioReactiveConfigPersistSettings;
    set persistSettings(value: {
        enabled?: AudioConfigInputFields['persistSettingsEnabled'];
    });
    get events(): AudioReactiveConfigEvents;
    set events(value: {
        onChange?: AudioConfigInputFields['onChange'];
        onError?: AudioConfigInputFields['onError'];
    });
}

export type AudioConfigSnapshot = Readonly<Omit<AudioReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
