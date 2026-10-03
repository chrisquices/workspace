export interface MusicItem {
    uid: string;
    title: string;
    artist: string | null;
    duration: string | null;
    durationFormatted: string | null;
    thumbUrl: string | null;
    metadata: {
        title?: string;
        artist?: string;
        duration?: number;
        album?: string;
        year?: number;
        trackNumber?: number;
        genre?: string;
        comment?: string;
    } | null;
}

export type MusicSettings = {
	defaultVolume: number;
	defaultRepeat: 'all' | 'one' | 'off';
	defaultShuffle: boolean;
	defaultSpeed: number;
	lastPlayingSongUid: string | null;
};
