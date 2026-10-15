import { createContext } from 'reka-ui';
import type { PreviewContext } from './types';

export const [usePreview, providePreviewContext] = createContext<PreviewContext>('Preview');
