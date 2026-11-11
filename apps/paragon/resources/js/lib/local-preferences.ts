import {useStorage} from '@vueuse/core';

interface LocalPreferences {
    'library.view-mode': 'grid' | 'table'
    'library.grid-size': number[]
    'library.table-size': number[]
    'library.details-sidebar-open': boolean
    'library.expanded-folder-uids': string[]
}

interface PreferenceDefinition<T> {
    defaultValue: T
    validate(value: unknown): value is T
}

const preferences: {[Key in keyof LocalPreferences]: PreferenceDefinition<LocalPreferences[Key]>} = {
    'library.view-mode': {
        defaultValue: 'grid',

        validate(value: unknown): value is 'grid' | 'table' {
            return value === 'grid' || value === 'table';
        },
    },
    'library.grid-size': {
        defaultValue: [10],

        validate(value: unknown): value is number[] {
            return Array.isArray(value) && value.length === 1 && Number.isInteger(value[0]) && value[0] >= 8 && value[0] <= 20;
        },
    },
    'library.table-size': {
        defaultValue: [3],

        validate(value: unknown): value is number[] {
            return Array.isArray(value) && value.length === 1 && Number.isInteger(value[0]) && value[0] >= 0 && value[0] <= 6;
        },
    },
    'library.details-sidebar-open': {
        defaultValue: false,

        validate(value: unknown): value is boolean {
            return typeof value === 'boolean';
        },
    },
    'library.expanded-folder-uids': {
        defaultValue: [],

        validate(value: unknown): value is string[] {
            return Array.isArray(value) && value.every(function (uid) {
                return typeof uid === 'string';
            });
        },
    },
};

export function useLocalPreference<Key extends keyof LocalPreferences>(key: Key, initialValue?: LocalPreferences[Key]) {
    const preference = preferences[key];
    const defaultValue = initialValue ?? preference.defaultValue;

    function fallback(): LocalPreferences[Key] {
        return structuredClone(defaultValue);
    }

    return useStorage<LocalPreferences[Key]>(`paragon.${key}`, fallback(), undefined, {
        serializer: {
            read(raw: string): LocalPreferences[Key] {
                try {
                    const value: unknown = typeof defaultValue === 'string' ? raw : JSON.parse(raw);

                    return preference.validate(value) ? value : fallback();
                } catch {
                    return fallback();
                }
            },
            write(value: LocalPreferences[Key]): string {
                const validValue = preference.validate(value) ? value : fallback();

                return typeof validValue === 'string' ? validValue : JSON.stringify(validValue);
            },
        },
    });
}
