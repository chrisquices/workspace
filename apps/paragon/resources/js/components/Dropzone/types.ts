import type { DropzoneConfig } from 'workspace-packages/ui-engines/dropzone';

export type DropzoneProviderProps = Omit<DropzoneConfig, 'onChange' | 'onError'> & {
  initialFiles?: File[];
};

export interface DropzoneProps {
  title?: string;
  description?: string;
}
