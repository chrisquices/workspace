export type DriveItem = {
    uid: string;
    name: string;
    type: string;
    extension: string;
    extensionFormatted: string;
    size: number;
    sizeFormatted: string;
    thumbUrl: string;
    isFolder: boolean;
    metadata: Record<string, any> | null;
    updatedAt: string;
    updatedAtFormatted: string;
};
