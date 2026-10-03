export type TheaterItem = {
	categoryId: number;
	uid: string;
	name: string;
	slug: string;
	extension: string | null;
    extensionFormatted: string | null;
	path: string;
	mimeType: string | null;
	size: number | null;
    sizeFormatted: string | null;
	thumbUrl: string | null;
	metadata: Record<string, unknown> | null;
	isFolder: boolean;
	updatedAt: string;
}

export type Breadcrumb = {
	uid: string | null;
	name: string;
}
