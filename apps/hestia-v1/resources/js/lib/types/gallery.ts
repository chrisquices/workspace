export type GalleryItem = {
	uid: string;
	name: string;
	mimeType: string | null;
	thumbUrl: string;
	isFolder: boolean;
}

export type Breadcrumb = {
	uid: string | null;
	name: string;
}
