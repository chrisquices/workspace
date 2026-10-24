export type LibraryResolution = {
  value: '1k' | '2k' | '3k' | '4k';
  width: number;
  height: number;
};

export type LibraryExportFormat = 'source' | `${LibraryResolution['value']}`;

export type LibraryItem = {
  uid: string;
  name: string;
  extension: string;
  mimeType: string;
  type: 'image' | 'video' | 'audio' | 'file';
  thumbnailUrl: string | null;
  thumbnailAnimatedUrl: string | null;
  thumbnailPending: boolean;
  size: number;
  sizeFormatted: string;
  createdAt: string;
  createdAtFormatted: string;
  source: string;
  width: number | null;
  height: number | null;
  dimensions: string | null;
  resolutions: LibraryResolution[];
  duration: number | null;
  durationFormatted: string | null;
  album?: string[];
  tags?: string[];
};
