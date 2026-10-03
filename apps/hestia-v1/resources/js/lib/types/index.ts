export type IndexSection = {
	uid: string;
	name: string;
	urls: string[];
};

export type IndexSectionItem = {
	uid: string;
	title: string;
	url: string;
	isFavorite: boolean;
	createdAt: string;
	thumbUrl: string | null;
	metadata: Record<string, any>;
};

export type TwitchChannel = {
    url: string,
    name: string,
    isLive: boolean;
    streamTitle?: string | null;
    thumbUrl?: string | null;
    profilePicture?: string;
};
