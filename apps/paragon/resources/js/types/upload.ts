export type UploadValidationResponse = {
  message?: string;
};

export type UploadConfig = {
  extensions: string[];
  maxSize: number;
  maxFiles: number;
};

export type SpaceUploadTarget = {
  clientId: string;
  spaceUid: string;
  collectionUid: string;
  parentUid: string | null;
};
