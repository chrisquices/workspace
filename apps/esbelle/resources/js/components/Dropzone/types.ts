import type { DropzoneConfig } from '@workspace/ui-interactions/dropzone';

export type DropzoneProviderProps = Omit<DropzoneConfig, 'onChange' | 'onError'> & {
  initialFiles?: File[];
};

export interface DropzoneProps {
  title?: string;
  description?: string;
}
