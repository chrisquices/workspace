export interface MusicItem {
	uid: string;
	name: string;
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

export type MusicPreferences = {
	musicDefaultVolume: number;
	musicDefaultRepeat: 'all' | 'one' | 'off';
	musicDefaultShuffle: boolean;
	musicDefaultSpeed: number;
	musicLastPlayingSongUid: string | null;
};
