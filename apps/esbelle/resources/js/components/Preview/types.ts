import type { MaybeRefOrGetter } from 'vue';

export interface PreviewFile {
  uid: string;
  source: string;
  name: string;
  type?: 'image' | 'video' | 'audio' | 'file';
  thumbnailUrl?: string | null;
}

export interface MediaPreviewFile extends Omit<PreviewFile, 'type'> {
  type?: PreviewFile['type'] | 'folder';
}

export interface PreviewProps<TFile extends PreviewFile = PreviewFile> {
  files: readonly TFile[];
}

export type PreviewSource = MaybeRefOrGetter<readonly MediaPreviewFile[]>;

export interface PreviewContext {
  readonly isOpen: boolean;
  readonly files: readonly PreviewFile[];
  readonly currentUid: string | null;
  readonly index: number;
  open: (source: PreviewSource, uid: string) => void;
  close: () => void;
}
