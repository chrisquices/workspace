import type { DropzoneConfig } from 'workspace-packages/ui-engines/dropzone';

export type DropzoneProviderProps = Omit<DropzoneConfig, 'events'> & {
  initialFiles?: File[];
};

export interface DropzoneProps {
  title?: string;
  description?: string;
}
