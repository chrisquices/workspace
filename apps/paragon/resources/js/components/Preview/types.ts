import type { MaybeRefOrGetter } from 'vue';
import type { ViewerFile } from "@/components/Viewer/types";

export type PreviewFile = ViewerFile;

export interface MediaPreviewFile extends Omit<PreviewFile, 'type'> {
  type?: PreviewFile['type'] | 'folder';
}

export interface PreviewProps<TFile extends PreviewFile = PreviewFile> {
  files: readonly TFile[];
}

export type PreviewSource = MaybeRefOrGetter<readonly MediaPreviewFile[]>;

export interface PreviewActions {
  isTrash: boolean;
  rename: (uid: string) => void;
  download: (uid: string) => void;
  deleteFile: (uid: string) => void;
}

export interface PreviewContext {
  readonly isOpen: boolean;
  readonly files: readonly PreviewFile[];
  readonly currentUid: string | null;
  readonly index: number;
  open: (source: PreviewSource, uid: string) => void;
  close: () => void;
}
