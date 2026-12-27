
/*
BOOLEAN SETTING COMPOSABLE CONTRACT

Purpose

Create one reactive Boolean setting backed by the settings repository.

1. Configuration order

    1. key
    2. defaultValue
    3. errorMessage

2. Generated member order

    1. value
    2. get()
    3. set(value)

3. Behavior

get() loads the stored value. A missing, invalid, or unreadable value restores defaultValue.

set(value) ignores non-Boolean values, updates value optimistically, and persists it. A persistence failure restores
the previous value and reports errorMessage.
*/

import { reactive } from "vue";
import { toast } from "vue-sonner";
import { settingsRepository } from "@repositories/settings-repository";

import type { BooleanSetting, BooleanSettingOptions } from "@js/types/settings";

// region --- Boolean Setting Composable -------------------------------------------------------------------------------

export function useBooleanSetting({
    key,
    defaultValue,
    errorMessage,
}: BooleanSettingOptions): BooleanSetting {
    if (typeof defaultValue !== "boolean") {
        throw new TypeError("Boolean settings require a boolean default value.");
    }

    const setting: BooleanSetting = reactive({
        value: defaultValue,

        async get() {
            try {
                const storedValue = await settingsRepository.get(key);

                setting.value = typeof storedValue === "boolean" ? storedValue : defaultValue;
            } catch {
                setting.value = defaultValue;
            }
        },

        async set(value: unknown) {
            if (typeof value !== "boolean") return;

            const previousValue = setting.value;

            setting.value = value;

            try {
                await settingsRepository.update(key, value);
            } catch {
                setting.value = previousValue;

                toast.error(errorMessage);
            }
        },
    });

    return setting;
}

// endregion

