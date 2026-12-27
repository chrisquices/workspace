import { siteSettingKey } from "@/config/site-settings.js";

const messagesVisibilityKey = siteSettingKey("instagram", "showMessagesFloatingButton");

// This storage address is still present in profiles that saved the old switch.
const previousMessagesVisibilityKey = "instagram.hideMessagesFloatingButton";

export async function readStoredSettings(keys) {
    const readMessagesVisibility = keys.includes(messagesVisibilityKey);
    const resources = readMessagesVisibility ? [...keys, previousMessagesVisibilityKey] : keys;
    let stored;

    if (globalThis.chrome?.storage?.local) {
        stored = await chrome.storage.local.get(resources);
    } else {
        stored = Object.fromEntries(resources.map(function (key) {
            const value = localStorage.getItem(`blackbox.${key}`);

            return [key, value === null ? undefined : JSON.parse(value)];
        }));
    }

    if (readMessagesVisibility && typeof stored[messagesVisibilityKey] !== "boolean") {
        const previousValue = stored[previousMessagesVisibilityKey];

        if (typeof previousValue === "boolean") {
            stored[messagesVisibilityKey] = !previousValue;
        }
    }

    return stored;
}

export function createRepository(source) {
    return {
        get(...parameters) {
            return source.get(...parameters);
        },

        async getItems(...parameters) {
            try {
                const items = await source.get(...parameters);

                return Array.isArray(items) ? items : [];
            } catch {
                return [];
            }
        },

        store(...parameters) {
            return source.store(...parameters);
        },

        update(...parameters) {
            return source.update(...parameters);
        },

        delete(...parameters) {
            return source.delete(...parameters);
        },
    };
}

const chromeStorageSource = {
    async get(resource) {
        const storedResources = await readStoredSettings([resource]);

        return storedResources[resource];
    },

    async store(resource, data) {
        if (globalThis.chrome?.storage?.local) {
            return chrome.storage.local.set({
                [resource]: data,
            });
        }

        localStorage.setItem(`blackbox.${resource}`, JSON.stringify(data));
    },

    update(resource, data) {
        return chromeStorageSource.store(resource, data);
    },

    async delete(resource) {
        if (globalThis.chrome?.storage?.local) {
            return chrome.storage.local.remove(resource);
        }

        localStorage.removeItem(`blackbox.${resource}`);
    },
};

export const settingsRepository = createRepository(chromeStorageSource);
