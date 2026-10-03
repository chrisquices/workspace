export type IndexItem = {
	uid: string;
	title: string;
	url: string;
	isFavorite: boolean;
	createdAt: string;
	thumbUrl: string;
	metadata: Record<string, any>;
};

export type IndexSettings = {
    bannedKeywords: string | string[];
    favoriteKeywords: string | string[];
};
