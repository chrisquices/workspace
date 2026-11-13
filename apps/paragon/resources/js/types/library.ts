import type {VirtualizerItem} from 'workspace-packages/ui-engines/virtualize';
import type {UploadFile} from '@/components/Upload';

export type LibraryUploadItem = UploadFile & {
  file: globalThis.File | null;
  parentUid: string | null;
  folderPath: string[];
};

export type LibraryGridItem = Pick<VirtualizerItem, 'index' | 'style'> & {
  item: LibraryItem;
};

export type LibraryFolder = Pick<LibraryItem, 'uid' | 'name'> & {
  children: LibraryFolder[];
};

export type LibraryFolderNode = {
  id: string;
  label: string;
  icon: unknown;
  children: LibraryFolderNode[];
  selectionDisabled?: boolean;
};

export type LibraryResolution = {
  value: '1k' | '2k' | '3k' | '4k';
  width: number;
  height: number;
};

export type DownloadFormat = 'original' | `${LibraryResolution['value']}-${'source' | 'png' | 'jpg'}`;

export type LibraryFileTypeGroup = {
  type: string;
  label: string;
  formats: {
    key: string;
    label: string;
  }[];
};

export type LibraryFilterPage = {
  config: {
    fileTypeGroups: LibraryFileTypeGroup[];
  };
};

export type LibraryItem = {
  uid: string;
  name: string;
  extension: string;
  mimeType: string;
  type: 'image' | 'video' | 'audio' | 'file' | 'folder';
  thumbnailUrl: string | null;
  thumbnailAnimatedUrl: string | null;
  thumbnailPending: boolean;
  size: number;
  sizeFormatted: string;
  createdAt: string;
  createdAtFormatted: string;
  metadata: Record<string, string | number>;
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
