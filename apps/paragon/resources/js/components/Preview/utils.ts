import { createContext } from 'reka-ui';
import type { PreviewContext } from '@/components/Preview/types';

export const [usePreview, providePreviewContext] = createContext<PreviewContext>('Preview');
