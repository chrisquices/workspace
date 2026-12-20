import { createContext } from 'reka-ui';
import type { PreviewContext } from '@/components/blocks/media-preview/types';

export const [usePreview, providePreviewContext] = createContext<PreviewContext>('Preview');
