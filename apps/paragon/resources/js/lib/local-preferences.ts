import { useStorage } from "@vueuse/core";

interface LocalPreferences {
    "space.view-mode": "grid" | "table"
    "space.grid-size": number[]
    "space.table-size": number[]
    "spaces.sidebar-details.is-open": boolean
    "file-viewer.sidebar-details.is-open": boolean
    "spaces.sidebar-details.collapsed-sections": string[]
    "file-viewer.sidebar-details.collapsed-sections": string[]
    "space.expanded-folder-uids": string[]
}

interface PreferenceDefinition<T> {
    defaultValue: T
    validate(value: unknown): value is T
}

const sidebarDetailsPreference: PreferenceDefinition<boolean> = {
    defaultValue: false,

    validate(value: unknown): value is boolean {
        return typeof value === "boolean";
    },
};

const collapsedSectionsPreference: PreferenceDefinition<string[]> = {
    defaultValue: [],

    validate(value: unknown): value is string[] {
        return Array.isArray(value) && value.every(function (section) {
            return typeof section === "string";
        });
    },
};

const preferences: { [Key in keyof LocalPreferences]: PreferenceDefinition<LocalPreferences[Key]> } = {
    "space.view-mode": {
        defaultValue: "grid",

        validate(value: unknown): value is "grid" | "table" {
            return value === "grid" || value === "table";
        },
    },
    "space.grid-size": {
        defaultValue: [10],

        validate(value: unknown): value is number[] {
            return Array.isArray(value) && value.length === 1 && Number.isInteger(value[0]) && value[0] >= 8 && value[0] <= 20;
        },
    },
    "space.table-size": {
        defaultValue: [3],

        validate(value: unknown): value is number[] {
            return Array.isArray(value) && value.length === 1 && Number.isInteger(value[0]) && value[0] >= 0 && value[0] <= 6;
        },
    },
    "spaces.sidebar-details.is-open": sidebarDetailsPreference,
    "file-viewer.sidebar-details.is-open": sidebarDetailsPreference,
    "spaces.sidebar-details.collapsed-sections": collapsedSectionsPreference,
    "file-viewer.sidebar-details.collapsed-sections": collapsedSectionsPreference,
    "space.expanded-folder-uids": {
        defaultValue: [],

        validate(value: unknown): value is string[] {
            return Array.isArray(value) && value.every(function (uid) {
                return typeof uid === "string";
            });
        },
    },
};

export function useLocalPreference<Key extends keyof LocalPreferences>(key: Key, initialValue?: LocalPreferences[Key]) {
    const storageKey = `paragon.${key}`;

    if (key === "spaces.sidebar-details.is-open" && typeof window !== "undefined") {
        try {
            const storage = window.localStorage;
            const previousKey = "paragon.space.details-sidebar-open";
            const previousValue = storage.getItem(previousKey);

            if (previousValue !== null) {
                if (storage.getItem(storageKey) === null && (previousValue === "true" || previousValue === "false")) {
                    storage.setItem(storageKey, previousValue);
                }

                storage.removeItem(previousKey);
            }
        } catch {

            // VueUse can still provide the default when browser storage is unavailable.
        }
    }

    const preference = preferences[key];
    const defaultValue = initialValue ?? preference.defaultValue;

    function fallback(): LocalPreferences[Key] {
        return structuredClone(defaultValue);
    }

    return useStorage<LocalPreferences[Key]>(storageKey, fallback(), undefined, {
        serializer: {
            read(raw: string): LocalPreferences[Key] {
                try {
                    const value: unknown = typeof defaultValue === "string" ? raw : JSON.parse(raw);

                    return preference.validate(value) ? value : fallback();
                } catch {
                    return fallback();
                }
            },

            write(value: LocalPreferences[Key]): string {
                const validValue = preference.validate(value) ? value : fallback();

                return typeof validValue === "string" ? validValue : JSON.stringify(validValue);
            },
        },
    });
}
