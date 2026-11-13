export type UploadConfig = {
  extensions: string[];
  maxSize: number;
  maxFiles: number;
};

export type LibraryUploadTarget = {
  clientId: string;
  parentUid: string | null;
};
