export type UploadValidationResponse = {
  message?: string;
};

export type UploadConfig = {
  extensions: string[];
  maxSize: number;
  maxFiles: number;
};

export type LibraryUploadTarget = {
  clientId: string;
  libraryUid: string;
  parentUid: string | null;
};
