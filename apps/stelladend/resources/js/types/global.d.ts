import '@inertiajs/core';
import type { Currency } from '@/types/currency';
import type { User } from '@/types/user';

// Extend ImportMeta interface for Vite...
declare module 'vite/client' {
    interface ImportMetaEnv {
        readonly VITE_APP_NAME: string;

        [key: string]: string | boolean | undefined;
    }

    interface ImportMeta {
        readonly env: ImportMetaEnv;
        readonly glob: <T>(pattern: string) => Record<string, () => Promise<T>>;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            primaryCurrency: Currency;
            flash: {
                success?: string;
                error?: string;
            };
            auth: {
                user: User | null;
            };
            [key: string]: unknown;
        };
    }
}
