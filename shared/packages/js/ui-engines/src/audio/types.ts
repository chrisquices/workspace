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

export type AudioConfig = {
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
    watchProgressEnabled?: boolean;
    watchProgressSaveInterval?: number;
    persistSettingsEnabled?: boolean;
    onChange?: (state: AudioState) => void;
    onError?: (error: AudioError) => void;
};

export interface AudioReactiveConfig extends Required<Omit<AudioConfig, 'audioId' | 'onChange' | 'onError'>> {
    audioId: AudioConfig['audioId'];
    onChange: AudioConfig['onChange'];
    onError: AudioConfig['onError'];
}

export type AudioConfigValues = Omit<AudioReactiveConfig, 'sources' | 'volume' | 'muted' | 'playbackRate' | 'loopEnabled' | 'pitchSemitones'>;

export type AudioOptions = {
    element: HTMLAudioElement;
    config: AudioConfig;
};

export type AudioEngine = {
    readonly config: AudioReactiveConfig;
    getState: () => AudioState;
    subscribe: (listener: (state: AudioState) => void) => () => void;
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
