import { createContext } from 'reka-ui';
import type { ComputedRef } from 'vue';

export type StatCardVariant = 'default' | 'highlight';

export const [useStatCardContext, provideStatCardContext] = createContext<{
    variant: ComputedRef<StatCardVariant>;
}>('StatCard');
