export type DriveItem = {
	uid: string;
	name: string;
	extension: string | null;
	extensionFormatted: string | null;
	mimeType: string | null;
	size: number | null;
	sizeFormatted: string | null;
	thumbUrl: string | null;
	isFolder: boolean;
	updatedAt: string;
	updatedAtFormatted: string;
};

export type Breadcrumb = {
	uid: string;
	name: string;
}
