export type UploadedItem = {
    file: File;
    filename: string;
    filepath: string;
    isPartOfFolder: boolean;
    folderName?: string;
    status: 'queued' | 'processing' | 'completed' | 'failed';
    downloadUrl?: string;
    outputFilename?: string;
    encryptedFilename?: string;
    decryptedFilename?: string;
    originalSize?: number;
    outputSize?: number;
    error?: string;
};

export type FolderEntry = {
    folderName: string;
    items: UploadedItem[];
    processedCount: number;
    totalCount: number;
    status: 'queued' | 'processing' | 'completed' | 'failed';
};
