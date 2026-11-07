import type { DropzoneConfig } from 'workspace-packages/ui-engines/dropzone';

export type DropzoneProviderProps = Omit<DropzoneConfig, 'onChange' | 'onError' | 'onFoldersAdded'> & {
  initialFiles?: File[];
  preserveFolders?: boolean;
};

export interface DropzoneProps {
  title?: string;
  description?: string;
}
